import dotenv from 'dotenv'

const environment = process.env.NODE_ENV ?? 'development'
dotenv.config({ path: [`.env.${environment}`, '.env'] })

type NodeEnvironment = 'development' | 'test' | 'production'

function getNodeEnvironment(value: string | undefined): NodeEnvironment {
  const nodeEnvironment = value ?? 'development'
  if (
    nodeEnvironment === 'development'
    || nodeEnvironment === 'test'
    || nodeEnvironment === 'production'
  ) {
    return nodeEnvironment
  }
  throw new Error('NODE_ENV must be development, test, or production')
}

function getPort(value: string | undefined) {
  if (value === undefined) return 5000

  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid port number')
  }
  return port
}

function getClientUrl(value: string | undefined) {
  const clientUrl = value ?? 'http://localhost:5173'
  try {
    new URL(clientUrl)
  } catch {
    throw new Error('CLIENT_URL must be a valid URL')
  }
  return clientUrl
}

const jwtSecret = process.env.JWT_SECRET ?? 'development-secret-change-me'
if (jwtSecret.length < 16) {
  throw new Error('JWT_SECRET must be at least 16 characters')
}

const seedPassword = process.env.SEED_PASSWORD
if (seedPassword !== undefined && seedPassword.length < 12) {
  throw new Error('SEED_PASSWORD must be at least 12 characters')
}

export const env = {
  PORT: getPort(process.env.PORT),
  NODE_ENV: getNodeEnvironment(process.env.NODE_ENV),
  MONGODB_URI: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/rockfort',
  JWT_SECRET: jwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? '7d',
  CLIENT_URL: getClientUrl(process.env.CLIENT_URL),
  UPLOAD_DIRECTORY: process.env.UPLOAD_DIRECTORY ?? 'uploads',
  SEED_PASSWORD: seedPassword,
}
