import express from 'express'
import cors from 'cors'
import helmet from 'helmet'

import { env } from './config/env.js'
import prisma from './config/prisma.js'
import authRoutes from './modules/auth/auth.routes.js'

import {
  authenticate,
  authorize,
} from './middleware/auth.js'

const app = express()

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

app.use('/api/auth', authRoutes)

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

  console.error('Request failed:', error.name)

  const status =
    error.status >= 400 && error.status < 500
      ? error.status
      : 500

  res.status(status).json({
    message: status === 500
      ? 'Internal server error'
      : 'Invalid request',
  })
})

export default app
