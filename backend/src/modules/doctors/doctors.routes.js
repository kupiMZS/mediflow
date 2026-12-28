import { Router } from 'express'
import { z } from 'zod'

import prisma from '../../config/prisma.js'
import { authenticate } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { assertBranchAccess } from '../../utils/access.js'

const router = Router()

const querySchema = z.object({
  branchId: z.string().min(1).max(100).optional(),
})

router.get(
  '/',
  authenticate,
  validate(querySchema, 'query'),
  async (req, res) => {
    const { branchId } = req.validated

    const sessionFilter = {
      status: 'OPEN',
      endsAt: {
        gt: new Date(),
      },
    }

    if (branchId) {
      sessionFilter.branchId = branchId
    }

    if (req.user.role === 'RECEPTIONIST') {
      if (branchId) {
        await assertBranchAccess(req.user, branchId)
      }

      sessionFilter.branch = {
        staff: {
          some: {
            userId: req.user.id,
          },
        },
      }
    }

    const where = {
      user: {
        isActive: true,
      },
    }

    if (branchId || req.user.role === 'RECEPTIONIST') {
      where.sessions = {
        some: sessionFilter,
      }
    }

    const doctors = await prisma.doctor.findMany({
      where,
      select: {
        id: true,
        specialization: true,
        user: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        user: {
          name: 'asc',
        },
      },
    })

    res.json({
      doctors: doctors.map(doctor => ({
        id: doctor.id,
        name: doctor.user.name,
        specialization: doctor.specialization,
      })),
    })
  }
)

export default router
