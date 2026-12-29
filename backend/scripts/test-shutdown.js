import 'dotenv/config'

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { createServer } from 'node:net'
import { io } from 'socket.io-client'

const testURL = process.env.TEST_DATABASE_URL

if (!testURL) {
  throw new Error('TEST_DATABASE_URL is missing')
}

const database = new URL(testURL)

assert.equal(database.pathname, '/mediflow_test')

assert.ok(
  ['localhost', '127.0.0.1'].includes(
    database.hostname
  )
)

assert.notEqual(
  testURL,
  process.env.DATABASE_URL
)

const probe = createServer()

await new Promise((resolve, reject) => {
  probe.once('error', reject)
  probe.listen(0, '127.0.0.1', resolve)
})

const port = probe.address().port

await new Promise(resolve => probe.close(resolve))

const baseURL = `http://127.0.0.1:${port}`

const child = spawn(
  process.execPath,
  ['src/server.js'],
  {
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: testURL,
      PORT: String(port),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  }
)

let socket
let output = ''

child.stdout.on('data', chunk => {
  output += chunk.toString()
  process.stdout.write(chunk)
})

child.stderr.on('data', chunk => {
  output += chunk.toString()
  process.stderr.write(chunk)
})

const exited = new Promise(resolve => {
  child.once('exit', (code, signal) => {
    resolve({ code, signal })
  })

  child.once('error', error => {
    resolve({ error })
  })
})

const watchdog = setTimeout(() => {
  child.kill('SIGKILL')
}, 30000)

try {
  let ready = false

  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      const response = await fetch(
        `${baseURL}/api/health`,
        {
          signal: AbortSignal.timeout(1000),
        }
      )

      if (response.ok) {
        ready = true
        break
      }
    } catch {
      // Wait for server startup.
    }

    await delay(200)
  }

  assert.ok(ready, 'Test server failed to start')

  const login = await fetch(
    `${baseURL}/api/auth/login`,
    {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',
      },

      body: JSON.stringify({
        email: 'patient@mediflow.demo',
        password: 'DemoPatient123!',
      }),

      signal: AbortSignal.timeout(5000),
    }
  )

  assert.equal(login.status, 200)

  const { token } = await login.json()

  socket = io(baseURL, {
    auth: { token },
    transports: ['websocket'],
    reconnection: false,
    autoConnect: false,
    timeout: 3000,
  })

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Socket connection timed out'))
    }, 5000)

    socket.once('connection:ready', () => {
      clearTimeout(timer)
      resolve()
    })

    socket.once('connect_error', error => {
      clearTimeout(timer)
      reject(error)
    })

    socket.connect()
  })

  assert.equal(socket.connected, true)

  console.log(
    '[SQA] Active authenticated socket established'
  )

  const disconnected = new Promise(resolve => {
    socket.once('disconnect', resolve)
  })

  const startedAt = Date.now()

  child.kill('SIGTERM')

  const result = await exited

  assert.equal(result.code, 0)

  await Promise.race([
    disconnected,
    delay(2000).then(() => {
      throw new Error('Socket did not disconnect')
    }),
  ])

  assert.equal(socket.connected, false)

  assert.ok(
    output.includes(
      '[Shutdown] Completed successfully'
    )
  )

  console.log(
    `[SQA] Shutdown duration: ${Date.now() - startedAt}ms`
  )

  console.log(
    'SUCCESS: Graceful shutdown test passed'
  )
} finally {
  clearTimeout(watchdog)

  socket?.disconnect()

  if (
    child.exitCode === null &&
    child.signalCode === null
  ) {
    child.kill('SIGKILL')
  }

  await exited
}
