import {
  canAccessSession,
} from './socket.access.js'

import {
  queueRoom,
} from './socket.rooms.js'

let socketServer = null

export function setSocketServer(io) {
  socketServer = io
}

export async function publishQueueUpdate(sessionId) {
  const io = socketServer

  if (!io) return

  try {
    const room = queueRoom(sessionId)

    const subscribers =
      await io.in(room).fetchSockets()

    const event = {
      sessionId,
      updatedAt: new Date().toISOString(),
    }

    await Promise.all(
      subscribers.map(async socket => {
        try {
          if (
            Date.now() >= socket.data.expiresAt
          ) {
            return socket.disconnect(true)
          }

          const authorized =
            await canAccessSession(
              socket.data.user.id,
              sessionId
            )

          if (!authorized) {
            await socket.leave(room)
            return
          }

          if (
            socket.rooms.has(room) &&
            Date.now() < socket.data.expiresAt
          ) {
            socket.emit('queue:updated', event)
          }
        } catch {
          // Fail closed: never deliver an event
          // when authorization cannot be verified.
          await socket.leave(room)
        }
      })
    )
  } catch {
    // A notification failure must not invalidate
    // an already committed database operation.
    console.error(
      '[Socket.IO] Queue update delivery failed'
    )
  }
}
