import { z } from 'zod'

export const createPatientSchema = z.object({
  name: z.string()
    .trim()
    .min(2)
    .max(100),

  phone: z.string()
    .trim()
    .regex(
      /^\+?[0-9]{7,15}$/,
      'Enter a valid phone number'
    ),

  dateOfBirth: z.string()
    .regex(
      /^\d{4}-\d{2}-\d{2}$/,
      'Use YYYY-MM-DD format'
    )
    .refine(value => {
      const date = new Date(value)

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value &&
        date <= new Date() &&
        date >= new Date('1900-01-01')
      )
    }, 'Enter a valid date of birth'),
}).strict()

export const searchPatientSchema = z.object({
  q: z.string()
    .trim()
    .min(2)
    .max(100),
})
