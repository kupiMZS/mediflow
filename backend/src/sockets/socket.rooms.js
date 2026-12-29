import { z } from 'zod'

import {
  canAccessSession,
} from './socket.access.js'

const subscriptionSchema = z.object({
  sessionId: z.string().trim().min(1).max(100),
}).strict()

const MAX_SUBSCRIPTIONS = 10

export function queueRoom(sessionId) {
  return `queue:session:${sessionId}`
}

export function registerQueueHandlers(socket) {
  let pending = Promise.resolve()

  function enqueue(handler) {
    return (payload, acknowledge) => {
      pending = pending.then(async () => {
        if (!socket.connected) return

        const reply =
          typeof acknowledge === 'function'
            ? acknowledge
            : () => {}

        try {
          await handler(payload, reply)
        } catch {
          reply({
            ok: false,
            code: 'SUBSCRIPTION_FAILED',
            message: 'Unable to process subscription',
          })
        }
      }).catch(() => {})
    }
  }

  socket.on(
    'queue:subscribe',

    enqueue(async (payload, reply) => {
      const parsed =
        subscriptionSchema.safeParse(payload)

      if (!parsed.success) {
        return reply({
          ok: false,
          code: 'VALIDATION_ERROR',
          message: 'Invalid session identifier',
        })
      }

      if (
        Date.now() >= socket.data.expiresAt
      ) {
        return socket.disconnect(true)
      }

      const { sessionId } = parsed.data
      const room = queueRoom(sessionId)

      const authorized = await canAccessSession(
        socket.data.user.id,
        sessionId
      )

      if (!authorized) {
        await socket.leave(room)

        return reply({
          ok: false,
          code: 'ROOM_ACCESS_DENIED',
          message: 'Session access denied',
        })
      }

      if (
        !socket.connected ||
        Date.now() >= socket.data.expiresAt
      ) {
        return socket.disconnect(true)
      }

      const subscriptions = [...socket.rooms]
        .filter(name =>
          name.startsWith('queue:session:')
        )

      if (
        !socket.rooms.has(room) &&
        subscriptions.length >= MAX_SUBSCRIPTIONS
      ) {
        return reply({
          ok: false,
          code: 'SUBSCRIPTION_LIMIT',
          message: 'Too many active subscriptions',
        })
      }

      await socket.join(room)

      reply({
        ok: true,
        sessionId,
      })
    })
  )

  socket.on(
    'queue:unsubscribe',

    enqueue(async (payload, reply) => {
      const parsed =
        subscriptionSchema.safeParse(payload)

      if (!parsed.success) {
        return reply({
          ok: false,
          code: 'VALIDATION_ERROR',
          message: 'Invalid session identifier',
        })
      }

      const { sessionId } = parsed.data

      await socket.leave(queueRoom(sessionId))

      reply({
        ok: true,
        sessionId,
      })
    })
  )
}
