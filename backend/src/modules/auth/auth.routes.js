import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'

import prisma from '../../config/prisma.js'
import { env } from '../../config/env.js'
import { authenticate } from '../../middleware/auth.js'

const router = Router()

const isE2ETest =
  process.env.NODE_ENV === 'test' &&
  process.env.E2E_TEST_MODE === 'true' &&
  process.env.DATABASE_URL === process.env.TEST_DATABASE_URL &&
  new URL(process.env.DATABASE_URL).pathname.endsWith('_test')

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isE2ETest ? 1000 : 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    message: 'Too many login attempts. Try again later.',
  },
})

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).refine(
    value => !bcrypt.truncates(value)
  ),
}).strict()

router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    module: 'authentication',
  })
})

router.post('/login', loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Invalid login data',
    })
  }

  const { email, password } = parsed.data

  const user = await prisma.user.findUnique({
    where: { email },
  })

  if (!user || !user.isActive) {
    return res.status(401).json({
      message: 'Invalid email or password',
    })
  }

  const validPassword = await bcrypt.compare(
    password,
    user.passwordHash
  )

  if (!validPassword) {
    return res.status(401).json({
      message: 'Invalid email or password',
    })
  }

  const token = jwt.sign(
    {},
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      subject: user.id,
      issuer: 'mediflow',
      audience: 'mediflow-api',
      expiresIn: '1d',
    }
  )

  return res.json({
    message: 'Login successful',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  })
})

router.get('/me', authenticate, (req, res) => {
  res.json({
    user: req.user,
  })
})

export default router
