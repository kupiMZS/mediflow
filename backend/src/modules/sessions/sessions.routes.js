import { Router } from 'express'

import {
  authenticate,
  authorize,
} from '../../middleware/auth.js'

import { validate } from '../../middleware/validate.js'

import {
  createSessionSchema,
  listSessionsSchema,
} from './sessions.schemas.js'

import {
  createSession,
  listSessions,
} from './sessions.service.js'

const router = Router()

router.use(authenticate)

router.get(
  '/',
  validate(listSessionsSchema, 'query'),
  async (req, res) => {
    const sessions = await listSessions(
      req.validated,
      req.user
    )

    res.json({ sessions })
  }
)

router.post(
  '/',
  authorize('ADMIN'),
  validate(createSessionSchema),
  async (req, res) => {
    const session = await createSession(
      req.validated,
      req.user
    )

    res.status(201).json({
      message: 'Session created successfully',
      session,
    })
  }
)

export default router
