import { createServer } from 'node:http'

import app from './app.js'
import prisma from './config/prisma.js'
import { env } from './config/env.js'

import {
  initializeSocketServer,
} from './sockets/socket.server.js'

const server = createServer(app)

const io = initializeSocketServer(server)

let shuttingDown = false

async function start() {
  await prisma.$connect()

  server.listen(env.PORT, () => {
    console.log('================================')
    console.log('MediFlow API')
    console.log(`Port: ${env.PORT}`)
    console.log('Database: Connected')
    console.log('Socket.IO: Ready')
    console.log('================================')
  })
}

async function shutdown(signal) {
  if (shuttingDown) {
    return
  }

  shuttingDown = true

  console.log(`[Shutdown] Received ${signal}`)

  const forceExitTimer = setTimeout(() => {
    console.error('[Shutdown] Timeout exceeded')
    process.exit(1)
  }, 10000)

  forceExitTimer.unref()

  try {
    console.log('[Shutdown] Closing Socket.IO and HTTP server')

    await new Promise((resolve, reject) => {
      io.close((error) => {
        if (
          error &&
          error.code !== 'ERR_SERVER_NOT_RUNNING'
        ) {
          reject(error)
          return
        }

        resolve()
      })
    })

    console.log('[Shutdown] Disconnecting database')

    await prisma.$disconnect()

    clearTimeout(forceExitTimer)

    console.log('[Shutdown] Completed successfully')

    process.exit(0)
  } catch (error) {
    clearTimeout(forceExitTimer)

    console.error(
      '[Shutdown] Failed:',
      error.message
    )

    process.exit(1)
  }
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

start().catch((error) => {
  console.error('Server startup failed:', error.name)
  process.exit(1)
})
