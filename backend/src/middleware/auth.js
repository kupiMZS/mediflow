import jwt from 'jsonwebtoken'
import prisma from '../config/prisma.js'
import { env } from '../config/env.js'

export async function authenticate(req, res, next) {
  const header = req.headers.authorization

  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authentication required',
    })
  }

  const token = header.slice(7)

  let decoded

  try {
    decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'mediflow',
      audience: 'mediflow-api',
    })
  } catch {
    return res.status(401).json({
      message: 'Invalid or expired token',
    })
  }

  if (typeof decoded.sub !== 'string') {
    return res.status(401).json({
      message: 'Invalid token',
    })
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
      },
    })

    if (!user || !user.isActive) {
      return res.status(401).json({
        message: 'Account unavailable',
      })
    }

    req.user = user
    next()
  } catch (error) {
    next(error)
  }
}

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: 'Authentication required',
      })
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Access denied',
      })
    }

    next()
  }
}
