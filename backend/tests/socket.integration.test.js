import { cleanupAppointmentActivity } from './helpers/activity-cleanup.js'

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

function socketRequest(socket, event, payload) {
  return new Promise((resolve, reject) => {
    socket.timeout(3000).emit(
      event,
      payload,
      (error, response) => {
        if (error) return reject(error)
        resolve(response)
      }
    )
  })
}

function subscribe(socket, sessionId) {
  return socketRequest(
    socket,
    'queue:subscribe',
    { sessionId }
  )
}

function waitForUpdate(socket) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('queue:updated', handler)
      reject(new Error('Queue update not received'))
    }, 3000)

    function handler(event) {
      clearTimeout(timer)
      resolve(event)
    }

    socket.once('queue:updated', handler)
  })
}

async function observeUpdates(socket, action) {
  const events = []

  const handler = event => events.push(event)

  socket.on('queue:updated', handler)

  try {
    await action()

    await new Promise(resolve => {
      setTimeout(resolve, 200)
    })

    return events
  } finally {
    socket.off('queue:updated', handler)
  }
}

describe('Authorized real-time queue rooms', () => {
  let sessionA
  let sessionB
  let appointmentA
  let receptionUser

  const fixtureSessionIds = []

  beforeAll(async () => {
    const dhaka = await prisma.branch.findUnique({
      where: { name: 'Dhaka Branch' },
    })

    const mymensingh =
      await prisma.branch.findUnique({
        where: { name: 'Mymensingh Branch' },
      })

    const doctorA = await prisma.doctor.findFirst({
      where: {
        user: {
          email: 'doctor@mediflow.demo',
        },
      },
    })

    const doctorB = await prisma.doctor.findFirst({
      where: {
        user: {
          email: 'doctor2@mediflow.demo',
        },
      },
    })

    const patient = await prisma.patient.findUnique({
      where: { userId: patientUser.id },
    })

    receptionUser = await prisma.user.findUnique({
      where: {
        email: 'reception@mediflow.demo',
      },
    })

    expect(dhaka).not.toBeNull()
    expect(mymensingh).not.toBeNull()
    expect(doctorA).not.toBeNull()
    expect(doctorB).not.toBeNull()
    expect(patient).not.toBeNull()

    const now = Date.now()

    sessionA = await prisma.session.create({
      data: {
        doctorId: doctorA.id,
        branchId: dhaka.id,
        startsAt: new Date(now - 3600000),
        endsAt: new Date(now + 7200000),
        capacity: 10,
        nextSerial: 2,
        status: 'OPEN',
      },
    })

    fixtureSessionIds.push(sessionA.id)

    sessionB = await prisma.session.create({
      data: {
        doctorId: doctorB.id,
        branchId: mymensingh.id,
        startsAt: new Date(now - 3600000),
        endsAt: new Date(now + 7200000),
        capacity: 10,
        nextSerial: 1,
        status: 'OPEN',
      },
    })

    fixtureSessionIds.push(sessionB.id)

    appointmentA = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        sessionId: sessionA.id,
        serial: 1,
        status: 'BOOKED',
      },
    })
  })

  afterAll(async () => {
    await prisma.$transaction(async tx => {
      await cleanupAppointmentActivity(
        tx,
        fixtureSessionIds
      )

      await tx.appointment.deleteMany({
        where: {
          sessionId: {
            in: fixtureSessionIds,
          },
        },
      })

      await tx.session.deleteMany({
        where: {
          id: {
            in: fixtureSessionIds,
          },
        },
      })
    })

    console.log(
      '[SQA] Real-time room fixtures cleaned up'
    )
  })

  it.each([
    'patient',
    'reception',
    'doctor',
    'admin',
  ])(
    'SOC-13: Allows authorized %s room access',
    async role => {
      const { socket } = await connectSocket({
        token: tokens[role],
      })

      try {
        const result = await subscribe(
          socket,
          sessionA.id
        )

        expect(result.ok).toBe(true)
        expect(result.sessionId).toBe(sessionA.id)
      } finally {
        socket.disconnect()
      }
    }
  )

  it.each([
    'patient',
    'reception',
    'doctor',
  ])(
    'SOC-14: Denies unauthorized %s room access',
    async role => {
      const { socket } = await connectSocket({
        token: tokens[role],
      })

      try {
        const result = await subscribe(
          socket,
          sessionB.id
        )

        expect(result.ok).toBe(false)

        expect(result.code).toBe(
          'ROOM_ACCESS_DENIED'
        )
      } finally {
        socket.disconnect()
      }
    }
  )

  it('SOC-15: Allows admin access across branches', async () => {
    const { socket } = await connectSocket({
      token: tokens.admin,
    })

    try {
      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)

      expect(
        (await subscribe(socket, sessionB.id)).ok
      ).toBe(true)
    } finally {
      socket.disconnect()
    }
  })

  it('SOC-16: Rejects nonexistent sessions', async () => {
    const { socket } = await connectSocket({
      token: tokens.admin,
    })

    try {
      const result = await subscribe(
        socket,
        'nonexistent-session'
      )

      expect(result.ok).toBe(false)

      expect(result.code).toBe(
        'ROOM_ACCESS_DENIED'
      )
    } finally {
      socket.disconnect()
    }
  })

  it.each([
    {},
    { sessionId: '' },
    { sessionId: 123 },
    { sessionId: 'x'.repeat(101) },
    { sessionId: 'valid', role: 'ADMIN' },
  ])(
    'SOC-17: Rejects malformed subscription payload %j',
    async payload => {
      const { socket } = await connectSocket({
        token: tokens.patient,
      })

      try {
        const result = await socketRequest(
          socket,
          'queue:subscribe',
          payload
        )

        expect(result.ok).toBe(false)

        expect(result.code).toBe(
          'VALIDATION_ERROR'
        )
      } finally {
        socket.disconnect()
      }
    }
  )

  it('SOC-18: Supports idempotent subscription', async () => {
    const { socket } = await connectSocket({
      token: tokens.patient,
    })

    try {
      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)

      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)
    } finally {
      socket.disconnect()
    }
  })

  it('SOC-19: Broadcasts a privacy-safe update', async () => {
    const { publishQueueUpdate } =
      await import(
        '../src/sockets/socket.events.js'
      )

    const { socket } = await connectSocket({
      token: tokens.patient,
    })

    try {
      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)

      const update = waitForUpdate(socket)

      await publishQueueUpdate(sessionA.id)

      const event = await update

      expect(event.sessionId).toBe(sessionA.id)

      expect(
        Object.keys(event).sort()
      ).toEqual([
        'sessionId',
        'updatedAt',
      ])

      expect(
        Number.isNaN(Date.parse(event.updatedAt))
      ).toBe(false)
    } finally {
      socket.disconnect()
    }
  })

  it('SOC-20: Isolates updates between rooms', async () => {
    const { publishQueueUpdate } =
      await import(
        '../src/sockets/socket.events.js'
      )

    const { socket } = await connectSocket({
      token: tokens.admin,
    })

    try {
      expect(
        (await subscribe(socket, sessionB.id)).ok
      ).toBe(true)

      const events = await observeUpdates(
        socket,
        () => publishQueueUpdate(sessionA.id)
      )

      expect(events).toHaveLength(0)
    } finally {
      socket.disconnect()
    }
  })

  it('SOC-21: Stops updates after unsubscription', async () => {
    const { publishQueueUpdate } =
      await import(
        '../src/sockets/socket.events.js'
      )

    const { socket } = await connectSocket({
      token: tokens.patient,
    })

    try {
      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)

      const result = await socketRequest(
        socket,
        'queue:unsubscribe',
        { sessionId: sessionA.id }
      )

      expect(result.ok).toBe(true)

      const events = await observeUpdates(
        socket,
        () => publishQueueUpdate(sessionA.id)
      )

      expect(events).toHaveLength(0)
    } finally {
      socket.disconnect()
    }
  })

  it('SOC-22: Revokes access when an account is disabled', async () => {
    const { publishQueueUpdate } =
      await import(
        '../src/sockets/socket.events.js'
      )

    const { socket } = await connectSocket({
      token: tokens.patient,
    })

    try {
      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)

      await prisma.user.update({
        where: { id: patientUser.id },
        data: { isActive: false },
      })

      const events = await observeUpdates(
        socket,
        () => publishQueueUpdate(sessionA.id)
      )

      expect(events).toHaveLength(0)

      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(false)
    } finally {
      await prisma.user.update({
        where: { id: patientUser.id },
        data: {
          isActive: patientUser.isActive,
        },
      })

      socket.disconnect()
    }
  })

  it('SOC-23: Revokes receptionist access after branch removal', async () => {
    const { publishQueueUpdate } =
      await import(
        '../src/sockets/socket.events.js'
      )

    const { socket } = await connectSocket({
      token: tokens.reception,
    })

    const assignment = {
      userId: receptionUser.id,
      branchId: sessionA.branchId,
    }

    try {
      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)

      await prisma.staffBranch.delete({
        where: {
          userId_branchId: assignment,
        },
      })

      const events = await observeUpdates(
        socket,
        () => publishQueueUpdate(sessionA.id)
      )

      expect(events).toHaveLength(0)

      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(false)
    } finally {
      await prisma.staffBranch.upsert({
        where: {
          userId_branchId: assignment,
        },
        create: assignment,
        update: {},
      })

      socket.disconnect()
    }
  })

  it('SOC-24: Broadcasts after successful patient check-in', async () => {
    const { socket } = await connectSocket({
      token: tokens.patient,
    })

    try {
      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)

      const update = waitForUpdate(socket)

      const response = await request(app)
        .patch(
          `/api/queue/appointments/${appointmentA.id}/check-in`
        )
        .set(
          'Authorization',
          `Bearer ${tokens.reception}`
        )

      const event = await update

      expect(response.status).toBe(200)
      expect(event.sessionId).toBe(sessionA.id)

      const stored =
        await prisma.appointment.findUnique({
          where: { id: appointmentA.id },
        })

      expect(stored.status).toBe('CHECKED_IN')

      console.log(
        '[SQA] Committed check-in triggered live queue update'
      )
    } finally {
      socket.disconnect()
    }
  })

  it('SOC-25: Does not broadcast rejected operations', async () => {
    const { socket } = await connectSocket({
      token: tokens.patient,
    })

    try {
      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)

      const events = await observeUpdates(
        socket,
        async () => {
          const response = await request(app)
            .patch(
              `/api/queue/appointments/${appointmentA.id}/check-in`
            )
            .set(
              'Authorization',
              `Bearer ${tokens.patient}`
            )

          expect(response.status).toBe(403)
        }
      )

      expect(events).toHaveLength(0)
    } finally {
      socket.disconnect()
    }
  })

  it('SOC-26: Broadcasts after Call Next and completion', async () => {
    const { socket } = await connectSocket({
      token: tokens.patient,
    })

    try {
      expect(
        (await subscribe(socket, sessionA.id)).ok
      ).toBe(true)

      // Make this test independent of SOC-24.
      await prisma.appointment.update({
        where: { id: appointmentA.id },
        data: {
          status: 'CHECKED_IN',
          checkedInAt: new Date(),
          calledAt: null,
          completedAt: null,
        },
      })

      const calledUpdate = waitForUpdate(socket)

      const called = await request(app)
        .post(
          `/api/queue/sessions/${sessionA.id}/call-next`
        )
        .set(
          'Authorization',
          `Bearer ${tokens.doctor}`
        )

      expect(
        (await calledUpdate).sessionId
      ).toBe(sessionA.id)

      expect(called.status).toBe(200)

      const completedUpdate = waitForUpdate(socket)

      const completed = await request(app)
        .patch(
          `/api/queue/appointments/${appointmentA.id}/complete`
        )
        .set(
          'Authorization',
          `Bearer ${tokens.doctor}`
        )

      expect(
        (await completedUpdate).sessionId
      ).toBe(sessionA.id)

      expect(completed.status).toBe(200)

      console.log(
        '[SQA] Call Next and completion broadcasts verified'
      )
    } finally {
      socket.disconnect()
    }
  })
})
