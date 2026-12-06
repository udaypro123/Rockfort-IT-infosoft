import dotenv from 'dotenv'
import { z } from 'zod'

const environment = process.env.NODE_ENV ?? 'development'
dotenv.config({ path: [`.env.${environment}`, '.env'] })

type NodeEnvironment = 'development' | 'test' | 'production'

const baseSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/rockfort'),
  JWT_SECRET: z.string().min(32).default('development-only-secret-change-me-123456'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  UPLOAD_DIRECTORY: z.string().min(1).default('uploads'),
  SEED_PASSWORD: z.string().min(12).optional(),
})

const parsed = baseSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV,
  PORT: process.env.PORT,
  MONGODB_URI: process.env.MONGODB_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
  CLIENT_URL: process.env.CLIENT_URL,
  UPLOAD_DIRECTORY: process.env.UPLOAD_DIRECTORY,
  SEED_PASSWORD: process.env.SEED_PASSWORD,
})

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`)
}

if (parsed.data.NODE_ENV === 'production') {
  if (
    !process.env.JWT_SECRET
    || process.env.JWT_SECRET === 'development-only-secret-change-me-123456'
  ) {
    throw new Error('JWT_SECRET must be explicitly configured in production')
  }
  if (
    !process.env.MONGODB_URI
    || process.env.MONGODB_URI.includes('localhost')
  ) {
    throw new Error('MONGODB_URI must be explicitly configured in production')
  }
}

export const env = {
  PORT: parsed.data.PORT,
  NODE_ENV: parsed.data.NODE_ENV as NodeEnvironment,
  MONGODB_URI: parsed.data.MONGODB_URI,
  JWT_SECRET: parsed.data.JWT_SECRET,
  JWT_EXPIRES_IN: parsed.data.JWT_EXPIRES_IN,
  CLIENT_URL: parsed.data.CLIENT_URL,
  UPLOAD_DIRECTORY: parsed.data.UPLOAD_DIRECTORY,
  SEED_PASSWORD: parsed.data.SEED_PASSWORD,
}
