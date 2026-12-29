import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
} from 'vitest'

import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import request from 'supertest'

import app from '../src/app.js'
import prisma from '../src/config/prisma.js'

const userIds = []
const users = {}
const tokens = {}

let notifications

const password = 'SqaNotification123!'

function api(role, method, path = '') {
  return request(app)[method](
    `/api/notifications${path}`
  ).set(
    'Authorization',
    `Bearer ${tokens[role]}`
  )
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
      'Unsafe notification test database'
    )
  }

  await prisma.$connect()

  const passwordHash =
    await bcrypt.hash(password, 12)

  for (const role of ['owner', 'other']) {
    users[role] = await prisma.user.create({
      data: {
        name: `SQA Notification ${role}`,

        email:
          `sqa-notifications-${randomUUID()}@mediflow.demo`,

        passwordHash,
        role: 'PATIENT',
        isActive: true,
      },
    })

    userIds.push(users[role].id)

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email: users[role].email,
        password,
      })

    expect(response.status).toBe(200)

    tokens[role] = response.body.token
  }
})

beforeEach(async () => {
  await prisma.notification.deleteMany({
    where: {
      userId: {
        in: userIds,
      },
    },
  })

  const now = Date.now()

  notifications = {
    newest: randomUUID(),
    older: randomUUID(),
    read: randomUUID(),
    other: randomUUID(),
  }

  await prisma.notification.createMany({
    data: [
      {
        id: notifications.newest,
        userId: users.owner.id,
        title: 'Newest notification',
        message: 'Test notification one',
        createdAt: new Date(now),
      },

      {
        id: notifications.older,
        userId: users.owner.id,
        title: 'Older notification',
        message: 'Test notification two',
        createdAt: new Date(now - 60000),
      },

      {
        id: notifications.read,
        userId: users.owner.id,
        title: 'Read notification',
        message: 'Test notification three',
        createdAt: new Date(now - 120000),
        readAt: new Date(now - 30000),
      },

      {
        id: notifications.other,
        userId: users.other.id,
        title: 'Private notification',
        message: 'Other user notification',
        createdAt: new Date(now),
      },
    ],
  })
})

afterAll(async () => {
  try {
    await prisma.$transaction(async tx => {
      await tx.notification.deleteMany({
        where: {
          userId: {
            in: userIds,
          },
        },
      })

      await tx.user.deleteMany({
        where: {
          id: {
            in: userIds,
          },
        },
      })
    })

    console.log(
      '[SQA] Notification test fixtures cleaned up'
    )
  } finally {
    await prisma.$disconnect()
  }
})

describe('Notification API integration', () => {

  it.each([
    ['get', ''],
    ['get', '/unread-count'],
    ['patch', '/read-all'],
    ['patch', `/${randomUUID()}/read`],
  ])(
    'NOT-01: Rejects unauthenticated %s %s',
    async (method, path) => {
      const response =
        await request(app)[method](
          `/api/notifications${path}`
        )

      expect(response.status).toBe(401)
    }
  )

  it(
    'NOT-02: Lists only personal notifications',
    async () => {
      const response =
        await api('owner', 'get')

      expect(response.status).toBe(200)

      expect(response.body.notifications)
        .toHaveLength(3)

      expect(
        response.body.notifications.map(
          notification => notification.id
        )
      ).not.toContain(notifications.other)

      expect(
        response.body.notifications[0]
      ).not.toHaveProperty('userId')

      expect(response.headers['cache-control'])
        .toContain('no-store')
    }
  )

  it(
    'NOT-03: Filters unread notifications',
    async () => {
      const response =
        await api(
          'owner',
          'get',
          '?status=unread'
        )

      expect(response.status).toBe(200)

      expect(response.body.notifications)
        .toHaveLength(2)

      expect(response.body.unreadCount)
        .toBe(2)

      expect(
        response.body.notifications.every(
          notification =>
            notification.readAt === null
        )
      ).toBe(true)
    }
  )

  it(
    'NOT-04: Filters read notifications',
    async () => {
      const response =
        await api(
          'owner',
          'get',
          '?status=read'
        )

      expect(response.status).toBe(200)

      expect(response.body.notifications)
        .toHaveLength(1)

      expect(
        response.body.notifications[0].id
      ).toBe(notifications.read)

      expect(response.body.unreadCount)
        .toBe(2)
    }
  )

  it(
    'NOT-05: Pagination and newest-first ordering work',
    async () => {
      const first =
        await api(
          'owner',
          'get',
          '?page=1&limit=1'
        )

      const second =
        await api(
          'owner',
          'get',
          '?page=2&limit=1'
        )

      expect(first.status).toBe(200)
      expect(second.status).toBe(200)

      expect(first.body.notifications[0].id)
        .toBe(notifications.newest)

      expect(second.body.notifications[0].id)
        .toBe(notifications.older)

      expect(first.body.pagination)
        .toEqual({
          page: 1,
          limit: 1,
          total: 3,
          totalPages: 3,
        })
    }
  )

  it(
    'NOT-06: Returns the correct unread count',
    async () => {
      const response =
        await api(
          'owner',
          'get',
          '/unread-count'
        )

      expect(response.status).toBe(200)

      expect(response.body.unreadCount)
        .toBe(2)
    }
  )

  it(
    'NOT-07: Marks owned notification as read',
    async () => {
      const response =
        await api(
          'owner',
          'patch',
          `/${notifications.newest}/read`
        )

      expect(response.status).toBe(200)

      expect(response.body.notification.readAt)
        .not.toBeNull()

      const stored =
        await prisma.notification.findUnique({
          where: {
            id: notifications.newest,
          },
        })

      expect(stored.readAt).not.toBeNull()

      const count =
        await api(
          'owner',
          'get',
          '/unread-count'
        )

      expect(count.body.unreadCount).toBe(1)
    }
  )

  it(
    'NOT-08: Concurrent read requests preserve read timestamp',
    async () => {
      const path =
        `/${notifications.newest}/read`

      const results = await Promise.all([
        api('owner', 'patch', path),
        api('owner', 'patch', path),
      ])

      expect(results[0].status).toBe(200)
      expect(results[1].status).toBe(200)

      expect(
        results[0].body.notification.readAt
      ).not.toBeNull()

      expect(
        results[0].body.notification.readAt
      ).toBe(
        results[1].body.notification.readAt
      )

      const repeated =
        await api('owner', 'patch', path)

      expect(repeated.body.notification.readAt)
        .toBe(
          results[0].body.notification.readAt
        )
    }
  )

  it(
    'NOT-09: Cannot mark another users notification',
    async () => {
      const response =
        await api(
          'owner',
          'patch',
          `/${notifications.other}/read`
        )

      expect(response.status).toBe(404)

      expect(response.body.code)
        .toBe('NOTIFICATION_NOT_FOUND')

      const stored =
        await prisma.notification.findUnique({
          where: {
            id: notifications.other,
          },
        })

      expect(stored.readAt).toBeNull()
    }
  )

  it(
    'NOT-10: Missing notification returns 404',
    async () => {
      const response =
        await api(
          'owner',
          'patch',
          `/${randomUUID()}/read`
        )

      expect(response.status).toBe(404)

      expect(response.body.code)
        .toBe('NOTIFICATION_NOT_FOUND')
    }
  )

  it(
    'NOT-11: Mark all read affects only the owner',
    async () => {
      const response =
        await api(
          'owner',
          'patch',
          '/read-all'
        )

      expect(response.status).toBe(200)

      expect(response.body.updatedCount)
        .toBe(2)

      expect(
        await prisma.notification.count({
          where: {
            userId: users.owner.id,
            readAt: null,
          },
        })
      ).toBe(0)

      expect(
        await prisma.notification.count({
          where: {
            userId: users.other.id,
            readAt: null,
          },
        })
      ).toBe(1)
    }
  )

  it(
    'NOT-12: Repeated mark-all-read is idempotent',
    async () => {
      const first =
        await api(
          'owner',
          'patch',
          '/read-all'
        )

      const second =
        await api(
          'owner',
          'patch',
          '/read-all'
        )

      expect(first.status).toBe(200)
      expect(second.status).toBe(200)

      expect(first.body.updatedCount)
        .toBe(2)

      expect(second.body.updatedCount)
        .toBe(0)
    }
  )

  it.each([
    '?page=0',
    '?page=-1',
    '?limit=101',
    '?status=invalid',
    '?userId=another-user',
  ])(
    'NOT-13: Rejects invalid query %s',
    async query => {
      const response =
        await api('owner', 'get', query)

      expect(response.status).toBe(400)
    }
  )

  it(
    'NOT-14: Rejects invalid notification UUID',
    async () => {
      const response =
        await api(
          'owner',
          'patch',
          '/invalid-id/read'
        )

      expect(response.status).toBe(400)
    }
  )
})
