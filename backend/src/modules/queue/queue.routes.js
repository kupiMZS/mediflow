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
} from './queue.schemas.js'

import {
  checkInAppointment,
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

    res.json({
      message: 'Patient checked in successfully',
      appointment,
    })
  }
)

export default router
