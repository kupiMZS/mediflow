import prisma from '../../config/prisma.js'

import ApiError from '../../utils/ApiError.js'

const notificationSelect = {
  id: true,
  title: true,
  message: true,
  readAt: true,
  createdAt: true,
}

export async function listNotifications(
  filters,
  user
) {
  const {
    page,
    limit,
    status,
  } = filters

  // Ownership always comes from the
  // authenticated user, never query parameters.
  const where = {
    userId: user.id,
  }

  if (status === 'unread') {
    where.readAt = null
  }

  if (status === 'read') {
    where.readAt = {
      not: null,
    }
  }

  const [
    notifications,
    total,
    unreadCount,
  ] = await prisma.$transaction([
    prisma.notification.findMany({
      where,

      select: notificationSelect,

      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' },
      ],

      skip: (page - 1) * limit,
      take: limit,
    }),

    prisma.notification.count({
      where,
    }),

    prisma.notification.count({
      where: {
        userId: user.id,
        readAt: null,
      },
    }),
  ], {
    isolationLevel: 'RepeatableRead',
  })

  return {
    notifications,

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },

    unreadCount,
  }
}

export async function getUnreadCount(user) {
  const unreadCount =
    await prisma.notification.count({
      where: {
        userId: user.id,
        readAt: null,
      },
    })

  return {
    unreadCount,
  }
}

export async function markNotificationRead(
  id,
  user
) {
  return prisma.$transaction(async tx => {

    // The conditional update preserves readAt
    // when the operation is repeated.
    await tx.notification.updateMany({
      where: {
        id,
        userId: user.id,
        readAt: null,
      },

      data: {
        readAt: new Date(),
      },
    })

    const notification =
      await tx.notification.findFirst({
        where: {
          id,
          userId: user.id,
        },

        select: notificationSelect,
      })

    if (!notification) {
      throw new ApiError(
        404,
        'Notification not found',
        'NOTIFICATION_NOT_FOUND'
      )
    }

    return notification
  })
}

export async function markAllNotificationsRead(
  user
) {
  const result =
    await prisma.notification.updateMany({
      where: {
        userId: user.id,
        readAt: null,
      },

      data: {
        readAt: new Date(),
      },
    })

  return {
    updatedCount: result.count,
  }
}
