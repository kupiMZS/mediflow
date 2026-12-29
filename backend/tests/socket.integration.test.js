import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from 'vitest'

import { createServer } from 'node:http'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { io as createClient } from 'socket.io-client'

import app from '../src/app.js'
import prisma from '../src/config/prisma.js'
import { env } from '../src/config/env.js'

import {
  initializeSocketServer,
} from '../src/sockets/socket.server.js'

let httpServer
let socketServer
let baseURL
let patientUser

const tokens = {}
const clients = new Set()

const accounts = {
  patient: [
    'patient@mediflow.demo',
    'DemoPatient123!',
  ],

  reception: [
    'reception@mediflow.demo',
    'DemoReception123!',
  ],

  doctor: [
    'doctor@mediflow.demo',
    'DemoDoctor123!',
  ],

  admin: [
    'admin@mediflow.demo',
    'DemoAdmin123!',
  ],
}

function signToken(
  userId,
  overrides = {}
) {
  return jwt.sign(
    {},
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      subject: userId,
      issuer: 'mediflow',
      audience: 'mediflow-api',
      expiresIn: '5m',
      ...overrides,
    }
  )
}

function connectSocket(
  auth = {},
  options = {}
) {
  return new Promise((resolve, reject) => {
    const socket = createClient(baseURL, {
      auth,
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      timeout: 3000,
      ...options,
    })

    clients.add(socket)

    const timer = setTimeout(() => {
      socket.disconnect()

      reject(
        new Error('Socket test timed out')
      )
    }, 5000)

    socket.once(
      'connection:ready',
      (data) => {
        clearTimeout(timer)

        resolve({
          socket,
          data,
        })
      }
    )

    socket.once(
      'connect_error',
      (error) => {
        clearTimeout(timer)
        socket.disconnect()
        reject(error)
      }
    )

    socket.connect()
  })
}

beforeAll(async () => {
  const url = new URL(
    process.env.DATABASE_URL
  )

  if (
    process.env.NODE_ENV !== 'test' ||
    url.pathname !== '/mediflow_test' ||
    !['localhost', '127.0.0.1']
      .includes(url.hostname)
  ) {
    throw new Error(
      'Unsafe socket test database'
    )
  }

  await prisma.$connect()

  for (const [role, account] of
    Object.entries(accounts)) {

    const [email, password] = account

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email,
        password,
      })

    expect(response.status).toBe(200)

    tokens[role] = response.body.token
  }

  patientUser = await prisma.user.findUnique({
    where: {
      email: 'patient@mediflow.demo',
    },
  })

  expect(patientUser).not.toBeNull()

  httpServer = createServer(app)

  socketServer =
    initializeSocketServer(httpServer)

  await new Promise((resolve, reject) => {
    httpServer.once('error', reject)

    httpServer.listen(
      0,
      '127.0.0.1',
      resolve
    )
  })

  const address = httpServer.address()

  baseURL =
    `http://127.0.0.1:${address.port}`

  console.log(
    '[SQA] Isolated Socket.IO server:',
    baseURL
  )
})

afterAll(async () => {
  for (const socket of clients) {
    socket.disconnect()
  }

  try {
    if (socketServer) {
      await new Promise(resolve => {
        socketServer.close(resolve)
      })
    } else if (httpServer?.listening) {
      await new Promise(resolve => {
        httpServer.close(resolve)
      })
    }
  } finally {
    await prisma.$disconnect()
  }

  console.log(
    '[SQA] Socket connections and test server closed'
  )
})

describe('Authenticated Socket.IO connections', () => {
  it.each([
    ['patient', 'PATIENT'],
    ['reception', 'RECEPTIONIST'],
    ['doctor', 'DOCTOR'],
    ['admin', 'ADMIN'],
  ])(
    'SOC-01: Authenticates %s as %s',
    async (role, expectedRole) => {
      const { socket, data } =
        await connectSocket({
          token: tokens[role],
        })

      expect(socket.connected).toBe(true)

      expect(data.role).toBe(expectedRole)

      expect(typeof data.userId).toBe(
        'string'
      )

      socket.disconnect()
    }
  )

  it('SOC-02: Rejects missing authentication', async () => {
    await expect(
      connectSocket()
    ).rejects.toThrow(
      'Authentication required'
    )
  })

  it('SOC-03: Rejects malformed tokens', async () => {
    await expect(
      connectSocket({
        token: 'invalid-token',
      })
    ).rejects.toThrow(
      'Invalid or expired authentication token'
    )
  })

  it('SOC-04: Rejects expired JWT tokens', async () => {
    const token = signToken(
      patientUser.id,
      {
        expiresIn: -60,
      }
    )

    await expect(
      connectSocket({ token })
    ).rejects.toThrow(
      'Invalid or expired authentication token'
    )
  })

  it('SOC-05: Rejects incorrect JWT issuer', async () => {
    const token = signToken(
      patientUser.id,
      {
        issuer: 'incorrect-issuer',
      }
    )

    await expect(
      connectSocket({ token })
    ).rejects.toThrow(
      'Invalid or expired authentication token'
    )
  })

  it('SOC-06: Rejects incorrect JWT audience', async () => {
    const token = signToken(
      patientUser.id,
      {
        audience: 'incorrect-audience',
      }
    )

    await expect(
      connectSocket({ token })
    ).rejects.toThrow(
      'Invalid or expired authentication token'
    )
  })

  it('SOC-07: Rejects tokens signed with another secret', async () => {
    const token = jwt.sign(
      {},
      'incorrect-test-secret',
      {
        algorithm: 'HS256',
        subject: patientUser.id,
        issuer: 'mediflow',
        audience: 'mediflow-api',
        expiresIn: '5m',
      }
    )

    await expect(
      connectSocket({ token })
    ).rejects.toThrow(
      'Invalid or expired authentication token'
    )
  })

  it('SOC-08: Rejects nonexistent users', async () => {
    const token = signToken(
      '00000000-0000-4000-8000-000000000000'
    )

    await expect(
      connectSocket({ token })
    ).rejects.toThrow(
      'Account unavailable'
    )
  })

  it('SOC-09: Rejects disabled accounts', async () => {
    await prisma.user.update({
      where: {
        id: patientUser.id,
      },

      data: {
        isActive: false,
      },
    })

    try {
      await expect(
        connectSocket({
          token: tokens.patient,
        })
      ).rejects.toThrow(
        'Account unavailable'
      )
    } finally {
      await prisma.user.update({
        where: {
          id: patientUser.id,
        },

        data: {
          isActive: patientUser.isActive,
        },
      })
    }
  })

  it('SOC-10: Ignores client-supplied role and identity', async () => {
    const { socket, data } =
      await connectSocket({
        token: tokens.patient,
        role: 'ADMIN',
        userId: 'fake-admin-id',
      })

    expect(data.role).toBe('PATIENT')

    expect(data.userId).toBe(
      patientUser.id
    )

    socket.disconnect()
  })

  it('SOC-11: Rejects unauthorized browser origins', async () => {
    await expect(
      connectSocket(
        {
          token: tokens.patient,
        },
        {
          extraHeaders: {
            Origin: 'https://unauthorized.example',
          },
        }
      )
    ).rejects.toThrow()
  })

  it('SOC-12: Disconnects sockets when their token expires', async () => {
    const token = signToken(
      patientUser.id,
      {
        expiresIn: 3,
      }
    )

    const { socket } =
      await connectSocket({ token })

    expect(socket.connected).toBe(true)

    const disconnected = new Promise(resolve => {
      socket.once('disconnect', resolve)
    })

    const reason = await disconnected

    expect(socket.connected).toBe(false)

    expect(reason).toBe(
      'io server disconnect'
    )

    console.log(
      '[SQA] Expired socket disconnected'
    )
  })
})
