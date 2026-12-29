import 'dotenv/config'
import { z } from 'zod'

const schema = z.object({
  PORT: z.coerce.number().default(5000),

  NODE_ENV: z.enum([
    'development',
    'test',
    'production',
  ]).default('development'),

  TRUST_PROXY_HOPS: z.coerce.number()
    .int()
    .min(0)
    .max(5)
    .default(0),

  DATABASE_URL: z.string().min(1),

  JWT_SECRET: z.string().min(32),

  FRONTEND_URL: z.string().url(),
})

export const env = schema.parse(process.env)
