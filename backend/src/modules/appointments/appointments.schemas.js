import { z } from 'zod'

export const createAppointmentSchema = z.object({
  sessionId: z.string()
    .trim()
    .min(1)
    .max(100),

  patientId: z.string()
    .trim()
    .min(1)
    .max(100)
    .optional(),
}).strict()

export const listAppointmentsSchema = z.object({
  sessionId: z.string().min(1).max(100).optional(),

  status: z.enum([
    'BOOKED',
    'CHECKED_IN',
    'IN_CONSULTATION',
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW',
  ]).optional(),
})

export const appointmentIdSchema = z.object({
  id: z.string().uuid(),
})
