import { Router } from 'express'

import {
  authenticate,
  authorize,
} from '../../middleware/auth.js'

import { validate } from '../../middleware/validate.js'

import {
  createPatientSchema,
  searchPatientSchema,
} from './patients.schemas.js'

import {
  createPatient,
  searchPatients,
  getOwnPatientProfile,
} from './patients.service.js'

const router = Router()

router.use(authenticate)

router.get(
  '/me',
  authorize('PATIENT'),
  async (req, res) => {
    const patient = await getOwnPatientProfile(
      req.user.id
    )

    res.json({ patient })
  }
)

router.get(
  '/',
  authorize('ADMIN', 'RECEPTIONIST'),
  validate(searchPatientSchema, 'query'),
  async (req, res) => {
    const patients = await searchPatients(
      req.validated.q,
      req.user
    )

    res.json({ patients })
  }
)

router.post(
  '/',
  authorize('ADMIN', 'RECEPTIONIST'),
  validate(createPatientSchema),
  async (req, res) => {
    const patient = await createPatient(
      req.validated,
      req.user
    )

    res.status(201).json({
      message: 'Patient registered successfully',
      patient,
    })
  }
)

export default router
