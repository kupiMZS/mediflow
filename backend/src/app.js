import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import ApiError from './utils/ApiError.js'

import { env } from './config/env.js'
import prisma from './config/prisma.js'
import authRoutes from './modules/auth/auth.routes.js'

import {
  authenticate,
  authorize,
} from './middleware/auth.js'

import branchRoutes from './modules/branches/branches.routes.js'

import doctorRoutes from './modules/doctors/doctors.routes.js'

import patientRoutes from './modules/patients/patients.routes.js'

import sessionRoutes from './modules/sessions/sessions.routes.js'

import appointmentRoutes from './modules/appointments/appointments.routes.js'

import queueRoutes from './modules/queue/queue.routes.js'

import notificationRoutes from './modules/notifications/notifications.routes.js'

import auditRoutes from './modules/audit/audit.routes.js'

import swaggerUi from 'swagger-ui-express'
import swaggerSpec from './config/swagger.js'


const app = express()

// Trust only the configured number of reverse proxy hops.
// Local development and CI default to zero trusted hops.
app.set('trust proxy', env.TRUST_PROXY_HOPS)

app.disable('x-powered-by')

app.use(helmet())

app.use(cors({
  origin: env.FRONTEND_URL,
}))

app.use(express.json({
  limit: '100kb',
}))

app.get('/', (req, res) => {
  res.json({
    name: 'MediFlow API',
    version: '1.0.0',
  })
})

app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`

    res.json({
      status: 'ok',
      database: 'connected',
    })
  } catch {
    res.status(503).json({
      status: 'unavailable',
      database: 'disconnected',
    })
  }
})

// Interactive API documentation
app.get('/api/docs.json', (req, res) => {
  res.json(swaggerSpec)
})

app.use(
  '/api/docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    explorer: true,
    customSiteTitle: 'MediFlow API Documentation',
  })
)

app.use('/api/auth', authRoutes)
app.use('/api/queue', queueRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/audit-logs', auditRoutes)
app.use('/api/appointments', appointmentRoutes)
app.use('/api/sessions', sessionRoutes)
app.use('/api/patients', patientRoutes)
app.use('/api/doctors', doctorRoutes)
app.use('/api/branches', branchRoutes)

app.get(
  '/api/admin/check',
  authenticate,
  authorize('ADMIN'),
  (req, res) => {
    res.json({
      message: 'Admin access granted',
    })
  }
)

app.get(
  '/api/doctor/check',
  authenticate,
  authorize('DOCTOR'),
  (req, res) => {
    res.json({
      message: 'Doctor access granted',
    })
  }
)

app.get(
  '/api/reception/check',
  authenticate,
  authorize('RECEPTIONIST'),
  (req, res) => {
    res.json({
      message: 'Reception access granted',
    })
  }
)

app.get(
  '/api/patient/check',
  authenticate,
  authorize('PATIENT'),
  (req, res) => {
    res.json({
      message: 'Patient access granted',
    })
  }
)

app.use((req, res) => {
  res.status(404).json({
    message: 'Route not found',
  })
})

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error)
  }

  if (error instanceof ApiError) {
    return res.status(error.status).json({
      message: error.message,
      code: error.code,
    })
  }

  if (error.code === 'P2002') {
    return res.status(409).json({
      message: 'A conflicting record already exists',
      code: 'DUPLICATE_RECORD',
    })
  }

  if (error.code === 'P2025') {
    return res.status(404).json({
      message: 'Record not found',
      code: 'NOT_FOUND',
    })
  }

  const status =
    error.status >= 400 && error.status < 500
      ? error.status
      : 500

  if (status === 500) {
    console.error('Request failed:', error.name)
  }

  return res.status(status).json({
    message: status === 500
      ? 'Internal server error'
      : 'Invalid request',
  })
})

export default app
