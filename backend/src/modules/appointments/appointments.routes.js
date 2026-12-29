import {
  publishAppointmentNotificationUpdate,
} from '../../sockets/socket.notifications.js'

import { publishQueueUpdate } from '../../sockets/socket.events.js'
import { Router } from 'express'

import {
  authenticate,
  authorize,
} from '../../middleware/auth.js'

import { validate } from '../../middleware/validate.js'

import {
  createAppointmentSchema,
  listAppointmentsSchema,
  appointmentIdSchema,
} from './appointments.schemas.js'

import {
  createAppointment,
  listAppointments,
  cancelAppointment,
} from './appointments.service.js'

const router = Router()

router.use(authenticate)

router.get(
  '/',
  validate(listAppointmentsSchema, 'query'),
  async (req, res) => {
    const appointments = await listAppointments(
      req.validated,
      req.user
    )

    res.json({ appointments })
  }
)

router.post(
  '/',
  authorize('PATIENT', 'RECEPTIONIST', 'ADMIN'),
  validate(createAppointmentSchema),
  async (req, res) => {
    const appointment = await createAppointment(
      req.validated,
      req.user
    )

    await Promise.all([
      publishQueueUpdate(appointment.sessionId),

      publishAppointmentNotificationUpdate(
        appointment.id
      ),
    ])

    res.status(201).json({
      message: 'Appointment booked successfully',
      appointment,
    })
  }
)

router.patch(
  '/:id/cancel',
  authorize('PATIENT', 'RECEPTIONIST', 'ADMIN'),
  validate(appointmentIdSchema, 'params'),
  async (req, res) => {
    const appointment = await cancelAppointment(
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
      message: 'Appointment cancelled successfully',
      appointment,
    })
  }
)

export default router
