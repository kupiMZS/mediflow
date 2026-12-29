import prisma from '../config/prisma.js'

let socketServer = null

export function setNotificationSocketServer(io) {
  socketServer = io
}

export function notificationRoom(userId) {
  return `notifications:user:${userId}`
}

export async function publishNotificationUpdate(
  userId
) {
  const io = socketServer

  if (!io || !userId) return

  try {
    const room = notificationRoom(userId)

    const subscribers =
      await io.in(room).fetchSockets()

    if (subscribers.length === 0) {
      return
    }

    const user = await prisma.user.findUnique({
      where: {
        id: userId,
      },

      select: {
        id: true,
        isActive: true,
      },
    })

    const event = {
      updatedAt: new Date().toISOString(),
    }

    await Promise.all(
      subscribers.map(async socket => {
        if (
          Date.now() >= socket.data.expiresAt
        ) {
          socket.disconnect(true)
          return
        }

        if (
          !user?.isActive ||
          socket.data.user?.id !== userId
        ) {
          await socket.leave(room)
          return
        }

        if (
          socket.rooms.has(room) &&
          Date.now() < socket.data.expiresAt
        ) {
          socket.emit(
            'notification:updated',
            event
          )
        }
      })
    )
  } catch {
    // Real-time delivery failure must not
    // invalidate an already committed operation.
    console.error(
      '[Socket.IO] Notification update delivery failed'
    )
  }
}

export async function publishAppointmentNotificationUpdate(
  appointmentId
) {
  try {
    const appointment =
      await prisma.appointment.findUnique({
        where: {
          id: appointmentId,
        },

        select: {
          patient: {
            select: {
              userId: true,
            },
          },
        },
      })

    const userId =
      appointment?.patient?.userId

    if (userId) {
      await publishNotificationUpdate(userId)
    }
  } catch {
    console.error(
      '[Socket.IO] Appointment notification update failed'
    )
  }
}
