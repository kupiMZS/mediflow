import { z } from 'zod'

export const createSessionSchema = z.object({
  doctorId: z.string().min(1).max(100),

  branchId: z.string().min(1).max(100),

  startsAt: z.string().datetime({ offset: true }),

  endsAt: z.string().datetime({ offset: true }),

  capacity: z.number().int().min(1).max(200),
}).strict().superRefine((data, ctx) => {
  const start = new Date(data.startsAt)
  const end = new Date(data.endsAt)

  if (start <= new Date()) {
    ctx.addIssue({
      code: 'custom',
      path: ['startsAt'],
      message: 'Session must start in the future',
    })
  }

  if (end <= start) {
    ctx.addIssue({
      code: 'custom',
      path: ['endsAt'],
      message: 'End time must be after start time',
    })
  }
})

export const listSessionsSchema = z.object({
  branchId: z.string().min(1).max(100).optional(),

  doctorId: z.string().min(1).max(100).optional(),

  status: z.enum([
    'OPEN',
    'CLOSED',
    'CANCELLED',
  ]).optional(),
})
