import { Router } from 'express'
import prisma from '../../config/prisma.js'
import { authenticate } from '../../middleware/auth.js'

const router = Router()

router.get('/', authenticate, async (req, res) => {
  const where =
    req.user.role === 'RECEPTIONIST'
      ? {
          staff: {
            some: {
              userId: req.user.id,
            },
          },
        }
      : {}

  const branches = await prisma.branch.findMany({
    where,
    select: {
      id: true,
      name: true,
      address: true,
    },
    orderBy: {
      name: 'asc',
    },
  })

  res.json({ branches })
})

export default router
