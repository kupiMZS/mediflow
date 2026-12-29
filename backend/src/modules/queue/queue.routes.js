import {
  publishAppointmentNotificationUpdate,
} from '../../sockets/socket.notifications.js'

import { publishQueueUpdate } from '../../sockets/socket.events.js'
import { Router } from 'express'

import {
  authenticate,
  authorize,
} from '../../middleware/auth.js'

import {
  validate,
} from '../../middleware/validate.js'

import {
  appointmentIdSchema,
  sessionIdSchema,
} from './queue.schemas.js'

import {
  checkInAppointment,
  callNextPatient,
  completeConsultation,
  markNoShow,
  getQueuePosition,
} from './queue.service.js'

const router = Router()

router.use(authenticate)

router.patch(
  '/appointments/:id/check-in',

  authorize('RECEPTIONIST'),

  validate(
    appointmentIdSchema,
    'params'
  ),

  async (req, res) => {
    const appointment =
      await checkInAppointment(
        req.validated.id,
        req.user
      )

    await Promise.all([
      publishQueueUpdate(appointment.sessionId),

      publishAppointmentNotificationUpdate(
        appointment.id
      ),
    ])

    res.json({
      message: 'Patient checked in successfully',
      appointment,
    })
  }
)


router.post(
  '/sessions/:sessionId/call-next',

  authorize('DOCTOR'),

  validate(
    sessionIdSchema,
    'params'
  ),

  async (req, res) => {
    const appointment =
      await callNextPatient(
        req.validated.sessionId,
        req.user
      )

    await Promise.all([
      publishQueueUpdate(appointment.sessionId),

      publishAppointmentNotificationUpdate(
        appointment.id
      ),
    ])

    res.json({
      message: 'Next patient called successfully',
      appointment,
    })
  }
)


router.patch(
  '/appointments/:id/complete',

  authorize('DOCTOR'),

  validate(
    appointmentIdSchema,
    'params'
  ),

  async (req, res) => {
    const appointment =
      await completeConsultation(
        req.validated.id,
        req.user
      )

    await Promise.all([
      publishQueueUpdate(appointment.sessionId),

      publishAppointmentNotificationUpdate(
        appointment.id
      ),
    ])

    res.json({
      message: 'Consultation completed successfully',
      appointment,
    })
  }
)

router.patch(
  '/appointments/:id/no-show',

  authorize('DOCTOR', 'RECEPTIONIST'),

  validate(
    appointmentIdSchema,
    'params'
  ),

  async (req, res) => {
    const appointment =
      await markNoShow(
        req.validated.id,
        req.user
      )

    await Promise.all([
      publishQueueUpdate(appointment.sessionId),

      publishAppointmentNotificationUpdate(
        appointment.id
      ),
    ])

    res.json({
      message: 'Patient marked as no-show',
      appointment,
    })
  }
)


router.get(
  '/appointments/:id/position',

  authorize('PATIENT'),

  validate(
    appointmentIdSchema,
    'params'
  ),

  async (req, res) => {
    const queue = await getQueuePosition(
      req.validated.id,
      req.user
    )

    res.json({
      queue,
    })
  }
)

export default router
