import { z } from 'zod'

function positiveInteger(defaultValue, maximum) {
  return z.string()
    .regex(/^[1-9]\d*$/)
    .optional()
    .transform(value =>
      value === undefined
        ? defaultValue
        : Number(value)
    )
    .pipe(
      z.number()
        .int()
        .min(1)
        .max(maximum)
    )
}

const dateTime = z.string()
  .datetime({ offset: true })
  .transform(value => new Date(value))

export const auditQuerySchema = z.object({
  page: positiveInteger(1, 10000),

  limit: positiveInteger(20, 100),

  action: z.string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[A-Z][A-Z0-9_]*$/)
    .optional(),

  actorId: z.string()
    .uuid()
    .optional(),

  entity: z.string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[A-Za-z][A-Za-z0-9_]*$/)
    .optional(),

  search: z.string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  from: dateTime.optional(),

  to: dateTime.optional(),

}).strict().refine(
  query =>
    !query.from ||
    !query.to ||
    query.from < query.to,
  {
    path: ['to'],
    message: 'End time must be after start time',
  }
)

export const auditStatsQuerySchema =
  z.object({}).strict()
