import dotenv from 'dotenv'
import { spawnSync } from 'node:child_process'

const { parsed } = dotenv.config()

const testUrl = parsed?.TEST_DATABASE_URL

if (!testUrl) {
  throw new Error('TEST_DATABASE_URL is required')
}

const url = new URL(testUrl)

if (
  url.pathname !== '/mediflow_test' ||
  !['localhost', '127.0.0.1'].includes(url.hostname)
) {
  throw new Error('Unsafe test database target')
}

const commands = {
  migrate: ['npx', ['prisma', 'migrate', 'deploy']],
  seed: ['npm', ['run', 'seed']],
}

const command = commands[process.argv[2]]

if (!command) {
  throw new Error('Expected migrate or seed')
}

console.log('Database: mediflow_test')
console.log('Operation:', process.argv[2])

const result = spawnSync(command[0], command[1], {
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: testUrl,
    NODE_ENV: 'test',
  },
})

process.exit(result.status ?? 1)
