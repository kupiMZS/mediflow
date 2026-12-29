import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from 'vitest'

import request from 'supertest'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'

import app from '../src/app.js'
import prisma from '../src/config/prisma.js'
import { env } from '../src/config/env.js'

const action =
  `SQA_AUDIT_${randomUUID().replaceAll('-', '').toUpperCase()}`

const ids = [
  randomUUID(),
  randomUUID(),
  randomUUID(),
]

const sessionId = randomUUID()

const users = {}
const tokens = {}

let safeDatabase = false

const now = Date.now()

function tokenFor(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      issuer: 'mediflow',
      audience: 'mediflow-api',
      expiresIn: '10m',
    }
  )
}

function adminList(query = {}) {
  return request(app)
    .get('/api/audit-logs')
    .set(
      'Authorization',
      `Bearer ${tokens.ADMIN}`
    )
    .query({
      action,
      ...query,
    })
}

beforeAll(async () => {
  const [database] = await prisma.$queryRaw`
    SELECT current_database() AS name
  `

  if (database.name !== 'mediflow_test') {
    throw new Error('Unsafe audit test database')
  }

  safeDatabase = true

  for (const role of [
    'ADMIN',
    'PATIENT',
    'DOCTOR',
    'RECEPTIONIST',
  ]) {
    const user = await prisma.user.findFirst({
      where: {
        role,
        isActive: true,
      },

      select: {
        id: true,
        name: true,
        role: true,
      },
    })

    if (!user) {
      throw new Error(
        `Missing seeded ${role} account`
      )
    }

    users[role] = user
    tokens[role] = tokenFor(user)
  }

  await prisma.auditLog.createMany({
    data: [
      {
        id: ids[0],
        actorId: users.ADMIN.id,
        action,
        entity: 'Appointment',
        entityId: randomUUID(),

        details: {
          status: 'BOOKED',
          sessionId,

          // Deliberate synthetic sensitive
          // fields for response safety testing.
          notificationId: randomUUID(),
          password: 'SQA_SYNTHETIC_SECRET',
          privateText: 'SQA_PRIVATE_DATA',
        },

        createdAt: new Date(now - 180000),
      },
      {
        id: ids[1],
        actorId: users.PATIENT.id,
        action,
        entity: 'Appointment',
        entityId: randomUUID(),
        createdAt: new Date(now - 120000),
      },
      {
        id: ids[2],
        actorId: users.RECEPTIONIST.id,
        action,
        entity: 'Appointment',
        entityId: randomUUID(),
        createdAt: new Date(now - 60000),
      },
    ],
  })
})

afterAll(async () => {
  try {
    if (safeDatabase) {
      await prisma.auditLog.deleteMany({
        where: {
          id: {
            in: ids,
          },
        },
      })

      console.log(
        '[SQA] Audit API fixtures cleaned up'
      )
    }
  } finally {
    await prisma.$disconnect()
  }
})

describe('Administrator audit log API', () => {

  it.each([
    '/api/audit-logs',
    '/api/audit-logs/stats',
  ])(
    'AUD-01: Rejects unauthenticated access to %s',
    async endpoint => {
      const result =
        await request(app).get(endpoint)

      expect(result.status).toBe(401)
    }
  )

  it.each([
    'PATIENT',
    'DOCTOR',
    'RECEPTIONIST',
  ])(
    'AUD-02: Blocks audit access for %s',
    async role => {
      const result = await request(app)
        .get('/api/audit-logs')
        .set(
          'Authorization',
          `Bearer ${tokens[role]}`
        )

      expect(result.status).toBe(403)
    }
  )

  it.each([
    'PATIENT',
    'DOCTOR',
    'RECEPTIONIST',
  ])(
    'AUD-03: Blocks audit statistics for %s',
    async role => {
      const result = await request(app)
        .get('/api/audit-logs/stats')
        .set(
          'Authorization',
          `Bearer ${tokens[role]}`
        )

      expect(result.status).toBe(403)
    }
  )

  it('AUD-04: Admin can list audit records',
    async () => {
      const result = await adminList()

      expect(result.status).toBe(200)

      expect(result.body.logs)
        .toHaveLength(3)

      expect(result.body.pagination.total)
        .toBe(3)
    }
  )

  it('AUD-05: Returns newest audit records first',
    async () => {
      const result = await adminList()

      expect(result.status).toBe(200)

      expect(
        result.body.logs.map(log => log.id)
      ).toEqual([
        ids[2],
        ids[1],
        ids[0],
      ])
    }
  )

  it('AUD-06: Pagination works correctly',
    async () => {
      const first = await adminList({
        page: 1,
        limit: 2,
      })

      const second = await adminList({
        page: 2,
        limit: 2,
      })

      expect(first.status).toBe(200)
      expect(second.status).toBe(200)

      expect(first.body.logs)
        .toHaveLength(2)

      expect(second.body.logs)
        .toHaveLength(1)

      expect(second.body.logs[0].id)
        .toBe(ids[0])

      expect(
        first.body.pagination.totalPages
      ).toBe(2)
    }
  )

  it('AUD-07: Filters records by actor',
    async () => {
      const result = await adminList({
        actorId: users.PATIENT.id,
      })

      expect(result.status).toBe(200)

      expect(result.body.logs)
        .toHaveLength(1)

      expect(result.body.logs[0].id)
        .toBe(ids[1])
    }
  )

  it('AUD-08: Filters records by entity',
    async () => {
      const result = await adminList({
        entity: 'Appointment',
      })

      expect(result.status).toBe(200)

      expect(result.body.logs)
        .toHaveLength(3)

      const empty = await adminList({
        entity: 'Session',
      })

      expect(empty.status).toBe(200)

      expect(empty.body.logs)
        .toHaveLength(0)
    }
  )

  it('AUD-09: Filters records by date range',
    async () => {
      const result = await adminList({
        from: new Date(
          now - 120000
        ).toISOString(),

        to: new Date(
          now - 60000
        ).toISOString(),
      })

      expect(result.status).toBe(200)

      expect(result.body.logs)
        .toHaveLength(1)

      expect(result.body.logs[0].id)
        .toBe(ids[1])
    }
  )

  it('AUD-10: Searches audit action names',
    async () => {
      const result = await adminList({
        search: action.toLowerCase(),
      })

      expect(result.status).toBe(200)

      expect(result.body.logs)
        .toHaveLength(3)
    }
  )

  it('AUD-11: Searches actor names',
    async () => {
      const result = await adminList({
        search: users.PATIENT.name,
      })

      expect(result.status).toBe(200)

      expect(
        result.body.logs.some(
          log => log.id === ids[1]
        )
      ).toBe(true)

      expect(
        result.body.logs.every(
          log =>
            log.actor.name.toLowerCase().includes(
              users.PATIENT.name.toLowerCase()
            )
        )
      ).toBe(true)
    }
  )

  it('AUD-12: Sensitive actor data and metadata remain hidden',
    async () => {
      const result = await adminList()

      expect(result.status).toBe(200)

      const record = result.body.logs.find(
        log => log.id === ids[0]
      )

      expect(record.details).toEqual({
        status: 'BOOKED',
        sessionId,
      })

      expect(
        Object.keys(record.actor).sort()
      ).toEqual([
        'id',
        'name',
        'role',
      ])

      expect(
        JSON.stringify(result.body)
      ).not.toContain('SQA_SYNTHETIC_SECRET')

      expect(
        JSON.stringify(result.body)
      ).not.toContain('SQA_PRIVATE_DATA')

      expect(
        JSON.stringify(result.body)
      ).not.toContain('notificationId')
    }
  )

  it.each([
    { page: 0 },
    { page: -1 },
    { limit: 101 },
    { limit: 0 },
    { actorId: 'invalid-id' },
    { action: 'invalid action' },
    { from: 'not-a-date' },
    {
      from: '2026-12-29T12:00:00Z',
      to: '2026-12-28T12:00:00Z',
    },
    { unexpectedField: 'invalid' },
  ])(
    'AUD-13: Rejects invalid query %j',
    async query => {
      const result = await adminList(query)

      expect(result.status).toBe(400)

      expect(result.body.code)
        .toBe('VALIDATION_ERROR')
    }
  )

  it('AUD-14: Admin can retrieve audit statistics',
    async () => {
      const result = await request(app)
        .get('/api/audit-logs/stats')
        .set(
          'Authorization',
          `Bearer ${tokens.ADMIN}`
        )

      expect(result.status).toBe(200)

      expect(result.body.totalEvents)
        .toBeGreaterThanOrEqual(3)

      expect(result.body.last24Hours)
        .toBeGreaterThanOrEqual(3)

      expect(result.body.uniqueActors)
        .toBeGreaterThanOrEqual(3)

      const group = result.body.actions.find(
        item => item.action === action
      )

      expect(group.count).toBe(3)
    }
  )

  it('AUD-15: The API does not cache audit information',
    async () => {
      const result = await adminList()

      expect(result.status).toBe(200)

      expect(
        result.headers['cache-control']
      ).toContain('no-store')
    }
  )

  it.each([
    'post',
    'patch',
    'delete',
  ])(
    'AUD-16: Audit records cannot be modified using %s',
    async method => {
      const endpoint =
        method === 'post'
          ? '/api/audit-logs'
          : `/api/audit-logs/${ids[0]}`

      const result = await request(app)
        [method](endpoint)
        .set(
          'Authorization',
          `Bearer ${tokens.ADMIN}`
        )
        .send({
          action: 'UNAUTHORIZED_CHANGE',
        })

      expect(result.status).toBe(404)

      const record =
        await prisma.auditLog.findUnique({
          where: {
            id: ids[0],
          },
        })

      expect(record.action).toBe(action)
    }
  )

})
