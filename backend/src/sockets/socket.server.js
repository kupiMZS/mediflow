import {
  setNotificationSocketServer,
  notificationRoom,
} from './socket.notifications.js'

import { registerQueueHandlers } from './socket.rooms.js'
import { setSocketServer } from './socket.events.js'
import { Server } from 'socket.io'

import { env } from '../config/env.js'

import {
  authenticateSocket,
} from './socket.auth.js'

export function initializeSocketServer(
  httpServer
) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.FRONTEND_URL,
      methods: ['GET', 'POST'],
    },

    allowRequest: (req, callback) => {
      const origin = req.headers.origin

      callback(
        null,
        !origin || origin === env.FRONTEND_URL
      )
    },

    maxHttpBufferSize: 100000,
    pingInterval: 25000,
    pingTimeout: 20000,
  })

  setSocketServer(io)

  setNotificationSocketServer(io)

  io.use(authenticateSocket)

  io.on('connection', async (socket) => {
    const user = socket.data.user

    const remainingTime =
      socket.data.expiresAt - Date.now()

    if (remainingTime <= 0) {
      socket.disconnect(true)
      return
    }

    const expiryTimer = setTimeout(() => {
      socket.emit('auth:expired', {
        message: 'Your session has expired',
      })

      socket.disconnect(true)
    }, remainingTime)

    expiryTimer.unref?.()

    socket.on('disconnect', () => {
      clearTimeout(expiryTimer)
    })

    registerQueueHandlers(socket)

    try {
      await socket.join(
        notificationRoom(user.id)
      )
    } catch {
      socket.disconnect(true)
      return
    }

    socket.emit('connection:ready', {
      userId: user.id,
      role: user.role,
      connectedAt: new Date().toISOString(),
    })
  })

  return io
}
