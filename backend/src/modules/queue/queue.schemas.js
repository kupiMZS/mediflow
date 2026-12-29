import { z } from 'zod'

export const appointmentIdSchema = z.object({
  id: z.string().uuid(),
})

export const sessionIdSchema = z.object({
  sessionId: z.string().trim().min(1).max(100),
})
