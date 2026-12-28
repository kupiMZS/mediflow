import { createServer } from 'node:http'

import app from './app.js'
import prisma from './config/prisma.js'
import { env } from './config/env.js'

const server = createServer(app)

async function start() {
  await prisma.$connect()

  server.listen(env.PORT, () => {
    console.log('================================')
    console.log('MediFlow API')
    console.log(`Port: ${env.PORT}`)
    console.log('Database: Connected')
    console.log('================================')
  })
}

function shutdown() {
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

start().catch((error) => {
  console.error('Server startup failed:', error.name)
  process.exit(1)
})
