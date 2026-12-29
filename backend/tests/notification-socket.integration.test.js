import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  vi,
} from 'vitest'

import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'

import bcrypt from 'bcryptjs'
import request from 'supertest'
import { io as connectSocket } from 'socket.io-client'

import app from '../src/app.js'
import prisma from '../src/config/prisma.js'

import {
  initializeSocketServer,
} from '../src/sockets/socket.server.js'

import {
  publishNotificationUpdate,
} from '../src/sockets/socket.notifications.js'

import {
  cleanupAppointmentActivity,
} from './helpers/activity-cleanup.js'

const users = {}
const tokens = {}
const sockets = new Set()

const userIds = []
const sessionIds = []
const patientIds = []

let server
let io
let serverUrl
let ownerSocket
let otherSocket

const password = 'SqaSocketNotification123!'

function delay(ms) {
  return new Promise(
    resolve => setTimeout(resolve, ms)
  )
}

async function createAccount(role) {
  const passwordHash =
    await bcrypt.hash(password, 12)

  const user = await prisma.user.create({
    data: {
      name: `SQA Notification Socket ${role}`,

      email:
        `sqa-notification-socket-${randomUUID()}@mediflow.demo`,

      passwordHash,
      role: 'PATIENT',
      isActive: true,
    },
  })

  userIds.push(user.id)

  const response = await request(app)
    .post('/api/auth/login')
    .send({
      email: user.email,
      password,
    })

  expect(response.status).toBe(200)

  users[role] = user
  tokens[role] = response.body.token
}

async function connect(role) {
  const socket =
    connectSocket(serverUrl, {
      auth: {
        token: tokens[role],
      },

      transports: ['websocket'],

      autoConnect: false,
      reconnection: false,
      timeout: 5000,
    })

  sockets.add(socket)

  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(
        new Error('Socket ready timeout')
      ),
      5000
    )

    socket.once(
      'connection:ready',
      data => {
        clearTimeout(timer)
        resolve(data)
      }
    )

    socket.once(
      'connect_error',
      error => {
        clearTimeout(timer)
        reject(error)
      }
    )

    socket.connect()
  })

  return socket
}

async function observe(
  targets,
  operation,
  expectedCounts
) {
  const events = targets.map(() => [])

  const listeners = targets.map(
    (socket, index) => {
      const listener =
        data => events[index].push(data)

      socket.on(
        'notification:updated',
        listener
      )

      return listener
    }
  )

  try {
    await operation()

    for (let i = 0; i < targets.length; i++) {
      if (expectedCounts[i] > 0) {
        await vi.waitFor(() => {
          expect(events[i]).toHaveLength(
            expectedCounts[i]
          )
        }, {
          timeout: 3000,
          interval: 20,
        })
      }
    }

    // Observation window for unexpected events.
    await delay(200)

    for (let i = 0; i < targets.length; i++) {
      expect(events[i]).toHaveLength(
        expectedCounts[i]
      )

      for (const event of events[i]) {
        expect(Object.keys(event))
          .toEqual(['updatedAt'])

        expect(
          Number.isNaN(Date.parse(event.updatedAt))
        ).toBe(false)
      }
    }

    return events
  } finally {
    targets.forEach((socket, index) => {
      socket.off(
        'notification:updated',
        listeners[index]
      )
    })
  }
}

async function createNotification(userId) {
  return prisma.notification.create({
    data: {
      userId,
      title: 'SQA Notification',
      message: 'Fictional test message',
    },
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
      'Unsafe notification socket test database'
    )
  }

  await prisma.$connect()

  await createAccount('owner')
  await createAccount('other')

  server = createServer(app)

  io = initializeSocketServer(server)

  await new Promise(resolve => {
    server.listen(0, '127.0.0.1', resolve)
  })

  serverUrl =
    `http://127.0.0.1:${server.address().port}`

  ownerSocket = await connect('owner')
  otherSocket = await connect('other')
})

afterAll(async () => {
  try {
    for (const socket of sockets) {
      socket.disconnect()
    }

    if (io) {
      await new Promise(
        resolve => io.close(resolve)
      )
    }

    await prisma.$transaction(async tx => {
      await cleanupAppointmentActivity(
        tx,
        sessionIds
      )

      await tx.appointment.deleteMany({
        where: {
          sessionId: { in: sessionIds },
        },
      })

      await tx.session.deleteMany({
        where: {
          id: { in: sessionIds },
        },
      })

      await tx.notification.deleteMany({
        where: {
          userId: { in: userIds },
        },
      })

      await tx.patient.deleteMany({
        where: {
          id: { in: patientIds },
        },
      })

      await tx.user.deleteMany({
        where: {
          id: { in: userIds },
        },
      })
    })

    console.log(
      '[SQA] Private socket fixtures cleaned up'
    )
  } finally {
    await prisma.$disconnect()
  }
})

describe('Private real-time notification events', () => {

  it(
    'NSOC-01: Delivers private update only to its owner',
    async () => {
      await observe(
        [ownerSocket, otherSocket],

        () => publishNotificationUpdate(
          users.owner.id
        ),

        [1, 0]
      )
    }
  )

  it(
    'NSOC-02: Synchronizes multiple sockets of the same account',
    async () => {
      const secondSocket =
        await connect('owner')

      try {
        await observe(
          [
            ownerSocket,
            secondSocket,
            otherSocket,
          ],

          () => publishNotificationUpdate(
            users.owner.id
          ),

          [1, 1, 0]
        )
      } finally {
        secondSocket.disconnect()
      }
    }
  )

  it(
    'NSOC-03: Client cannot subscribe to another users notifications',
    async () => {
      otherSocket.emit(
        'notification:subscribe',
        {
          userId: users.owner.id,
        }
      )

      await observe(
        [ownerSocket, otherSocket],

        () => publishNotificationUpdate(
          users.owner.id
        ),

        [1, 0]
      )
    }
  )

  it(
    'NSOC-04: Disabled accounts receive no notification signal',
    async () => {
      const disabledSocket =
        await connect('other')

      try {
        await prisma.user.update({
          where: {
            id: users.other.id,
          },

          data: {
            isActive: false,
          },
        })

        await observe(
          [disabledSocket],

          () => publishNotificationUpdate(
            users.other.id
          ),

          [0]
        )

        expect(
          await io.in(
            `notifications:user:${users.other.id}`
          ).fetchSockets()
        ).toHaveLength(0)

        console.log(
          '[SQA] Disabled account notification access revoked'
        )
      } finally {
        disabledSocket.disconnect()

        await prisma.user.update({
          where: {
            id: users.other.id,
          },

          data: {
            isActive: true,
          },
        })

        otherSocket.disconnect()

        otherSocket = await connect('other')
      }
    }
  )

  it(
    'NSOC-05: Mark-read broadcasts a private update',
    async () => {
      const notification =
        await createNotification(
          users.owner.id
        )

      await observe(
        [ownerSocket, otherSocket],

        async () => {
          const response =
            await request(app)
              .patch(
                `/api/notifications/${notification.id}/read`
              )
              .set(
                'Authorization',
                `Bearer ${tokens.owner}`
              )

          expect(response.status).toBe(200)
        },

        [1, 0]
      )
    }
  )

  it(
    'NSOC-06: Mark-all-read broadcasts a private update',
    async () => {
      await createNotification(
        users.owner.id
      )

      await observe(
        [ownerSocket, otherSocket],

        async () => {
          const response =
            await request(app)
              .patch(
                '/api/notifications/read-all'
              )
              .set(
                'Authorization',
                `Bearer ${tokens.owner}`
              )

          expect(response.status).toBe(200)

          expect(
            response.body.updatedCount
          ).toBeGreaterThan(0)
        },

        [1, 0]
      )
    }
  )

  it(
    'NSOC-07: Committed booking triggers a private notification update',
    async () => {
      const patient =
        await prisma.patient.create({
          data: {
            userId: users.owner.id,
            name: 'SQA Live Notification Patient',
            phone: '01000000000',
            dateOfBirth: new Date(
              '1995-01-01T00:00:00.000Z'
            ),
          },
        })

      patientIds.push(patient.id)

      const branch =
        await prisma.branch.findUniqueOrThrow({
          where: {
            name: 'Dhaka Branch',
          },
        })

      const doctor =
        await prisma.doctor.findFirstOrThrow({
          where: {
            user: {
              email: 'doctor@mediflow.demo',
            },
          },
        })

      const startsAt = new Date(
        Date.now() + 150 * 86400000
      )

      const session =
        await prisma.session.create({
          data: {
            branchId: branch.id,
            doctorId: doctor.id,
            startsAt,

            endsAt: new Date(
              startsAt.getTime() + 7200000
            ),

            capacity: 5,
            nextSerial: 1,
            status: 'OPEN',
          },
        })

      sessionIds.push(session.id)

      await observe(
        [ownerSocket, otherSocket],

        async () => {
          const response =
            await request(app)
              .post('/api/appointments')
              .set(
                'Authorization',
                `Bearer ${tokens.owner}`
              )
              .send({
                sessionId: session.id,
              })

          expect(response.status).toBe(201)

          const audit =
            await prisma.auditLog.findFirst({
              where: {
                entityId:
                  response.body.appointment.id,

                action:
                  'APPOINTMENT_BOOKED',
              },
            })

          expect(audit).not.toBeNull()

          const notification =
            await prisma.notification.findUnique({
              where: {
                id: audit.details.notificationId,
              },
            })

          expect(notification.userId)
            .toBe(users.owner.id)
        },

        [1, 0]
      )

      await observe(
        [ownerSocket, otherSocket],

        async () => {
          const duplicate =
            await request(app)
              .post('/api/appointments')
              .set(
                'Authorization',
                `Bearer ${tokens.owner}`
              )
              .send({
                sessionId: session.id,
              })

          expect(duplicate.status).toBe(409)
        },

        [0, 0]
      )

      console.log(
        '[SQA] Committed booking notified owner; rejected booking emitted nothing'
      )
    }
  )
})
