import { z } from 'zod'

function positiveInteger(
  defaultValue,
  maximum
) {
  return z.string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(
      z.number()
        .int()
        .min(1)
        .max(maximum)
    )
    .default(defaultValue)
}

export const listNotificationsSchema = z.object({
  page: positiveInteger(1, 10000),

  limit: positiveInteger(20, 100),

  status: z.enum([
    'all',
    'read',
    'unread',
  ]).default('all'),
}).strict()

export const notificationIdSchema = z.object({
  id: z.string().uuid(),
}).strict()
