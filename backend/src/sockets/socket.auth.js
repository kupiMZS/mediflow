import jwt from 'jsonwebtoken'

import prisma from '../config/prisma.js'
import { env } from '../config/env.js'

export async function authenticateSocket(
  socket,
  next
) {
  try {
    const token = socket.handshake.auth?.token

    if (
      typeof token !== 'string' ||
      !token.trim()
    ) {
      return next(
        new Error('Authentication required')
      )
    }

    const payload = jwt.verify(
      token,
      env.JWT_SECRET,
      {
        algorithms: ['HS256'],
        issuer: 'mediflow',
        audience: 'mediflow-api',
      }
    )

    if (
      typeof payload.sub !== 'string' ||
      !Number.isFinite(payload.exp)
    ) {
      return next(
        new Error('Invalid authentication token')
      )
    }

    const user = await prisma.user.findUnique({
      where: {
        id: payload.sub,
      },

      select: {
        id: true,
        name: true,
        role: true,
        isActive: true,
      },
    })

    if (!user || !user.isActive) {
      return next(
        new Error('Account unavailable')
      )
    }

    socket.data.user = {
      id: user.id,
      name: user.name,
      role: user.role,
    }

    socket.data.expiresAt =
      payload.exp * 1000

    return next()
  } catch {
    return next(
      new Error('Invalid or expired authentication token')
    )
  }
}
