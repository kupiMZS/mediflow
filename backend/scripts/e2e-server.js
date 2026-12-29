import 'dotenv/config'

const testDatabaseUrl = process.env.TEST_DATABASE_URL
const developmentDatabaseUrl = process.env.DATABASE_URL

if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL is missing')
}

const testDatabase = new URL(testDatabaseUrl)
const databaseName = decodeURIComponent(
  testDatabase.pathname.slice(1)
)

if (
  !databaseName.endsWith('_test') ||
  testDatabaseUrl === developmentDatabaseUrl
) {
  throw new Error(
    'Unsafe database configuration. E2E tests require an isolated test database.'
  )
}

process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = testDatabaseUrl
process.env.PORT = '5001'
process.env.FRONTEND_URL = 'http://localhost:5174'
process.env.E2E_TEST_MODE = 'true'

console.log('[E2E] Database:', databaseName)
console.log('[E2E] Backend port: 5001')
console.log('[E2E] Frontend port: 5174')

await import('../src/server.js')
