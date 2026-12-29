import { Router } from 'express'

import {
  authenticate,
  authorize,
} from '../../middleware/auth.js'

import {
  validate,
} from '../../middleware/validate.js'

import {
  auditQuerySchema,
  auditStatsQuerySchema,
} from './audit.schemas.js'

import {
  listAuditLogs,
  getAuditStats,
} from './audit.service.js'

const router = Router()

// Administrative audit information must not
// be cached by the browser or shared proxies.
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

router.use(
  authenticate,
  authorize('ADMIN')
)

router.get(
  '/stats',

  validate(
    auditStatsQuerySchema,
    'query'
  ),

  async (req, res) => {
    const result = await getAuditStats()

    res.json(result)
  }
)

router.get(
  '/',

  validate(
    auditQuerySchema,
    'query'
  ),

  async (req, res) => {
    const result = await listAuditLogs(
      req.validated
    )

    res.json(result)
  }
)

export default router
