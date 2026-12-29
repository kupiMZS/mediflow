import 'dotenv/config'

const testDatabase = process.env.TEST_DATABASE_URL

if (!testDatabase) {
  throw new Error('TEST_DATABASE_URL is required')
}

const url = new URL(testDatabase)

if (
  !['postgresql:', 'postgres:'].includes(url.protocol) ||
  url.pathname !== '/mediflow_test' ||
  !['localhost', '127.0.0.1'].includes(url.hostname)
) {
  throw new Error('Unsafe test database target')
}

process.env.DATABASE_URL = testDatabase
process.env.NODE_ENV = 'test'

console.log('[SQA] Using isolated mediflow_test database')
