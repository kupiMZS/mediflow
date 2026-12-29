import {
  publishNotificationUpdate,
} from '../../sockets/socket.notifications.js'

import { Router } from 'express'

import {
  authenticate,
} from '../../middleware/auth.js'

import {
  validate,
} from '../../middleware/validate.js'

import {
  listNotificationsSchema,
  notificationIdSchema,
} from './notifications.schemas.js'

import {
  listNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from './notifications.service.js'

const router = Router()

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

router.use(authenticate)

router.get(
  '/',

  validate(
    listNotificationsSchema,
    'query'
  ),

  async (req, res) => {
    const result =
      await listNotifications(
        req.validated,
        req.user
      )

    res.json(result)
  }
)

router.get(
  '/unread-count',

  async (req, res) => {
    const result =
      await getUnreadCount(req.user)

    res.json(result)
  }
)

router.patch(
  '/read-all',

  async (req, res) => {
    const result =
      await markAllNotificationsRead(
        req.user
      )

    if (result.updatedCount > 0) {
      await publishNotificationUpdate(
        req.user.id
      )
    }

    res.json({
      message: 'Notifications marked as read',
      ...result,
    })
  }
)

router.patch(
  '/:id/read',

  validate(
    notificationIdSchema,
    'params'
  ),

  async (req, res) => {
    const notification =
      await markNotificationRead(
        req.validated.id,
        req.user
      )

    await publishNotificationUpdate(
      req.user.id
    )

    res.json({
      message: 'Notification marked as read',
      notification,
    })
  }
)

export default router
