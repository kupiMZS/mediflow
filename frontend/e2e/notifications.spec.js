import { test, expect } from '@playwright/test'

import process from 'node:process'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const FRONTEND_URL = 'http://localhost:5174'
const API_URL = 'http://localhost:5001/api'

const fixtureScript = fileURLToPath(
  new URL(
    '../../backend/scripts/live-e2e-fixture.js',
    import.meta.url
  )
)

const backendDirectory = fileURLToPath(
  new URL('../../backend/', import.meta.url)
)

const patientAccount = {
  email: 'patient@mediflow.demo',
  password: 'DemoPatient123!',
}

function fixture(operation, runId) {
  const output = execFileSync(
    process.execPath,
    [fixtureScript, operation, runId],
    {
      cwd: backendDirectory,
      encoding: 'utf8',
      timeout: 20000,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  )

  return JSON.parse(
    output.trim().split('\n').at(-1)
  )
}

async function login(
  page,
  account = patientAccount
) {
  await page.goto(`${FRONTEND_URL}/login`)

  await page.locator('input[type="email"]')
    .fill(account.email)

  await page.locator('input[type="password"]')
    .fill(account.password)

  const responsePromise = page.waitForResponse(
    response =>
      response.url().endsWith('/api/auth/login') &&
      response.request().method() === 'POST'
  )

  await page.getByRole('button', {
    name: /sign in|log in|login/i,
  }).click()

  const response = await responsePromise

  expect(
    response.status(),
    'Authentication API status'
  ).toBe(200)

  await expect(page)
    .toHaveURL(/\/dashboard$/)

  const data = await response.json()

  return data.token
}

async function openNotifications(page) {
  await page.getByTestId(
    'notification-bell'
  ).click()

  await expect(page).toHaveURL(
    /\/patient\/notifications$/
  )

  await expect(
    page.getByRole('heading', {
      name: 'Notification center',
      exact: true,
    })
  ).toBeVisible()
}

function items(page) {
  return page.getByTestId(
    'notification-item'
  )
}

function notificationCard(page, title) {
  return items(page).filter({
    has: page.getByRole('heading', {
      name: title,
      exact: true,
    }),
  })
}

async function expectUnread(page, count) {
  await expect(
    page.getByText(
      `${count} unread notifications`,
      { exact: true }
    )
  ).toBeVisible()

  if (count === 0) {
    await expect(
      page.getByTestId('notification-badge')
    ).toHaveCount(0)
  } else {
    await expect(
      page.getByTestId('notification-badge')
    ).toHaveText(
      count > 99 ? '99+' : String(count)
    )
  }
}

async function expectLive(page) {
  await expect(
    page.getByTestId(
      'notification-realtime-status'
    )
  ).toHaveText(
    'Live notifications connected',
    { timeout: 10000 }
  )
}

function sampleNotifications() {
  const now = Date.now()

  return [
    {
      id: randomUUID(),
      title: 'Appointment confirmed',
      message: 'Your appointment has been booked.',
      createdAt: new Date(now).toISOString(),
      readAt: null,
    },
    {
      id: randomUUID(),
      title: 'Check-in successful',
      message: 'You have joined the waiting queue.',
      createdAt: new Date(
        now - 60000
      ).toISOString(),
      readAt: null,
    },
    {
      id: randomUUID(),
      title: 'Consultation completed',
      message: 'Your consultation has finished.',
      createdAt: new Date(
        now - 120000
      ).toISOString(),
      readAt: new Date(now).toISOString(),
    },
  ]
}

async function mockNotifications(
  page,
  initialRecords = sampleNotifications()
) {
  let records =
    structuredClone(initialRecords)

  const requests = []

  const headers = {
    'access-control-allow-origin': FRONTEND_URL,
    'access-control-allow-methods':
      'GET, PATCH, OPTIONS',
    'access-control-allow-headers':
      'authorization, content-type',
  }

  await page.route(
    /\/api\/notifications(?:\/|\?|$)/,
    async route => {
      const request = route.request()

      const url = new URL(request.url())

      const method = request.method()
      const pathname = url.pathname

      function respond(data, status = 200) {
        return route.fulfill({
          status,
          headers,
          json: data,
        })
      }

      if (method === 'OPTIONS') {
        return route.fulfill({
          status: 204,
          headers,
        })
      }

      requests.push({
        method,
        pathname,
        query: url.search,
      })

      const unreadCount = () =>
        records.filter(
          record => !record.readAt
        ).length

      if (
        method === 'GET' &&
        pathname.endsWith('/unread-count')
      ) {
        return respond({
          unreadCount: unreadCount(),
        })
      }

      if (
        method === 'GET' &&
        pathname.endsWith('/notifications')
      ) {
        const pageNumber = Number(
          url.searchParams.get('page') || 1
        )

        const limit = Number(
          url.searchParams.get('limit') || 10
        )

        const status =
          url.searchParams.get('status') || 'all'

        let filtered = [...records]

        if (status === 'unread') {
          filtered = filtered.filter(
            record => !record.readAt
          )
        }

        if (status === 'read') {
          filtered = filtered.filter(
            record => Boolean(record.readAt)
          )
        }

        filtered.sort(
          (a, b) =>
            Date.parse(b.createdAt) -
            Date.parse(a.createdAt)
        )

        const start = (pageNumber - 1) * limit

        return respond({
          notifications: filtered.slice(
            start,
            start + limit
          ),

          pagination: {
            page: pageNumber,
            limit,
            total: filtered.length,
            totalPages: Math.ceil(
              filtered.length / limit
            ),
          },

          unreadCount: unreadCount(),
        })
      }

      if (
        method === 'PATCH' &&
        pathname.endsWith('/read-all')
      ) {
        const updatedCount = unreadCount()

        records = records.map(record => ({
          ...record,
          readAt:
            record.readAt ||
            new Date().toISOString(),
        }))

        return respond({
          message: 'Notifications marked as read',
          updatedCount,
        })
      }

      const match = pathname.match(
        /\/notifications\/([^/]+)\/read$/
      )

      if (method === 'PATCH' && match) {
        const id = match[1]

        const record = records.find(
          item => item.id === id
        )

        if (!record) {
          return respond({
            message: 'Notification not found',
          }, 404)
        }

        record.readAt =
          record.readAt ||
          new Date().toISOString()

        return respond({
          message: 'Notification marked as read',
          notification: record,
        })
      }

      return respond({
        message: 'Unexpected notification request',
      }, 404)
    }
  )

  return {
    requests,
    records: () => records,
  }
}

async function mockAndOpen(
  page,
  records = sampleNotifications()
) {
  const mock = await mockNotifications(
    page,
    records
  )

  await login(page)
  await openNotifications(page)

  return mock
}

async function bookRealAppointment(
  page,
  token,
  sessionId
) {
  const response = await page.request.post(
    `${API_URL}/appointments`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },

      data: {
        sessionId,
      },
    }
  )

  expect(
    response.status(),
    'Real appointment booking status'
  ).toBe(201)

  const data = await response.json()

  expect(data.appointment.status)
    .toBe('BOOKED')

  return data.appointment
}

async function getRealNotifications(
  page,
  token
) {
  const response = await page.request.get(
    `${API_URL}/notifications?page=1&limit=10`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  )

  expect(response.status()).toBe(200)

  return response.json()
}

test.describe('Notification center interface', () => {

  test('NOTUI-01: Patient can access the notification center',
    async ({ page }) => {
      await mockAndOpen(page)

      await expect(
        page.getByRole('group', {
          name: 'Notification filters',
        })
      ).toBeVisible()

      await expect(
        page.getByRole('button', {
          name: 'Mark all as read',
          exact: true,
        })
      ).toBeVisible()
    }
  )

  test('NOTUI-02: Notification cards display correctly',
    async ({ page }) => {
      await mockAndOpen(page)

      await expect(items(page))
        .toHaveCount(3)

      await expect(
        notificationCard(
          page,
          'Appointment confirmed'
        )
      ).toContainText(
        'Your appointment has been booked.'
      )

      await expect(
        items(page).first()
      ).toContainText(
        'Appointment confirmed'
      )

      await expect(
        items(page).getByText(
          'New',
          { exact: true }
        )
      ).toHaveCount(2)
    }
  )

  test('NOTUI-03: Unread notification badge is displayed',
    async ({ page }) => {
      await mockNotifications(page)
      await login(page)

      await expect(
        page.getByTestId(
          'notification-badge'
        )
      ).toHaveText('2')

      await expect(
        page.getByTestId(
          'notification-bell'
        )
      ).toHaveAttribute(
        'aria-label',
        'Notifications, 2 unread'
      )

      await openNotifications(page)
      await expectUnread(page, 2)
    }
  )

  test('NOTUI-04: Unread filter displays only unread notifications',
    async ({ page }) => {
      await mockAndOpen(page)

      await page.getByRole('button', {
        name: 'Unread',
        exact: true,
      }).click()

      await expect(items(page))
        .toHaveCount(2)

      await expect(
        notificationCard(
          page,
          'Consultation completed'
        )
      ).toHaveCount(0)

      await expect(
        page.getByRole('button', {
          name: 'Unread',
          exact: true,
        })
      ).toHaveAttribute(
        'aria-pressed',
        'true'
      )
    }
  )

  test('NOTUI-05: Read filter displays only read notifications',
    async ({ page }) => {
      await mockAndOpen(page)

      await page.getByRole('button', {
        name: 'Read',
        exact: true,
      }).click()

      await expect(items(page))
        .toHaveCount(1)

      await expect(
        notificationCard(
          page,
          'Consultation completed'
        )
      ).toBeVisible()

      await expect(
        items(page).getByRole('button', {
          name: 'Mark as read',
          exact: true,
        })
      ).toHaveCount(0)
    }
  )

  test('NOTUI-06: Patient can mark an individual notification as read',
    async ({ page }) => {
      const mock = await mockAndOpen(page)

      await expectUnread(page, 2)

      const card = notificationCard(
        page,
        'Appointment confirmed'
      )

      await card.getByRole('button', {
        name: 'Mark as read',
        exact: true,
      }).click()

      await expectUnread(page, 1)

      await expect(
        card.getByText('New', {
          exact: true,
        })
      ).toHaveCount(0)

      expect(
        mock.records().find(
          record =>
            record.title ===
            'Appointment confirmed'
        ).readAt
      ).toBeTruthy()
    }
  )

  test('NOTUI-07: Patient can mark all notifications as read',
    async ({ page }) => {
      const mock = await mockAndOpen(page)

      await expectUnread(page, 2)

      await page.getByRole('button', {
        name: 'Mark all as read',
        exact: true,
      }).click()

      await expectUnread(page, 0)

      await expect(
        page.getByRole('button', {
          name: 'Mark all as read',
          exact: true,
        })
      ).toBeDisabled()

      expect(
        mock.records().every(
          record => Boolean(record.readAt)
        )
      ).toBe(true)

      await page.getByRole('button', {
        name: 'Unread',
        exact: true,
      }).click()

      await expect(
        page.getByRole('heading', {
          name: 'No notifications',
          exact: true,
        })
      ).toBeVisible()
    }
  )

  test('NOTUI-08: Empty notification state is displayed',
    async ({ page }) => {
      await mockAndOpen(page, [])

      await expect(
        page.getByRole('heading', {
          name: 'No notifications',
          exact: true,
        })
      ).toBeVisible()

      await expect(items(page))
        .toHaveCount(0)

      await expectUnread(page, 0)
    }
  )

  test('NOTUI-09: Notification pagination works',
    async ({ page }) => {
      const records = Array.from(
        { length: 12 },
        (_, index) => ({
          id: randomUUID(),
          title: `Test notification ${index + 1}`,
          message: 'Pagination test message.',
          createdAt: new Date(
            Date.now() - index * 60000
          ).toISOString(),
          readAt: null,
        })
      )

      await mockAndOpen(page, records)

      await expect(items(page))
        .toHaveCount(10)

      await expect(
        page.getByText('Page 1 of 2', {
          exact: true,
        })
      ).toBeVisible()

      await expect(
        page.getByRole('button', {
          name: 'Previous page',
        })
      ).toBeDisabled()

      await page.getByRole('button', {
        name: 'Next page',
      }).click()

      await expect(items(page))
        .toHaveCount(2)

      await expect(
        page.getByText('Page 2 of 2', {
          exact: true,
        })
      ).toBeVisible()

      await expect(
        page.getByRole('button', {
          name: 'Next page',
        })
      ).toBeDisabled()

      await page.getByRole('button', {
        name: 'Previous page',
      }).click()

      await expect(items(page))
        .toHaveCount(10)
    }
  )

})

test.describe('Database-backed notification delivery', () => {

  test('NOTUI-10: Real booking delivers a private live notification',
    async ({ browser }) => {
      test.setTimeout(90000)

      const runId = randomUUID()
      let context

      try {
        const data = fixture('create', runId)

        context = await browser.newContext({
          baseURL: FRONTEND_URL,
        })

        const page = await context.newPage()

        const receivedEvents = []

        let upgraded = false

        page.on('websocket', socket => {
          if (
            !socket.url().includes('/socket.io/')
          ) {
            return
          }

          socket.on('framesent', ({ payload }) => {
            if (String(payload) === '5') {
              upgraded = true
            }
          })

          socket.on(
            'framereceived',
            ({ payload }) => {
              const frame = String(payload)

              const start = frame.indexOf(
                '["notification:updated"'
              )

              if (start === -1) return

              try {
                const [, event] = JSON.parse(
                  frame.slice(start)
                )

                receivedEvents.push(event)
              } catch {
                // Ignore non-event frames.
              }
            }
          )
        })

        const token = await login(
          page,
          data.accounts.patient
        )

        await openNotifications(page)

        await expectLive(page)

        await expect.poll(
          () => upgraded,
          { timeout: 10000 }
        ).toBe(true)

        await expectUnread(page, 0)

        await expect(
          page.getByRole('heading', {
            name: 'No notifications',
            exact: true,
          })
        ).toBeVisible()

        const before = receivedEvents.length

        const appointment =
          await bookRealAppointment(
            page,
            token,
            data.sessionId
          )

        await expect.poll(
          () => receivedEvents.length,
          {
            timeout: 10000,
            message:
              'Wait for a genuine notification WebSocket event',
          }
        ).toBeGreaterThan(before)

        const event = receivedEvents[before]

        expect(
          Object.keys(event).sort()
        ).toEqual(['updatedAt'])

        expect(
          Number.isFinite(
            Date.parse(event.updatedAt)
          )
        ).toBe(true)

        await expect(
          notificationCard(
            page,
            'Appointment confirmed'
          )
        ).toBeVisible()

        await expectUnread(page, 1)

        const stored =
          await getRealNotifications(
            page,
            token
          )

        expect(stored.notifications)
          .toHaveLength(1)

        expect(
          stored.notifications[0].title
        ).toBe('Appointment confirmed')

        expect(stored.unreadCount).toBe(1)

        const persisted =
          fixture('verify', runId)

        expect(persisted.appointments)
          .toHaveLength(1)

        expect(
          persisted.appointments[0].id
        ).toBe(appointment.id)

        console.log(
          '[SQA] Real booking committed to PostgreSQL'
        )

        console.log(
          '[SQA] Private WebSocket notification received'
        )

        console.log(
          '[SQA] Notification center and unread badge updated automatically'
        )

        // Verify a genuine read operation too.
        await notificationCard(
          page,
          'Appointment confirmed'
        ).getByRole('button', {
          name: 'Mark as read',
          exact: true,
        }).click()

        await expectUnread(page, 0)

        const afterRead =
          await getRealNotifications(
            page,
            token
          )

        expect(afterRead.unreadCount).toBe(0)

        expect(
          afterRead.notifications[0].readAt
        ).toBeTruthy()

        console.log(
          '[SQA] Read status persisted successfully'
        )

      } finally {
        try {
          await context?.close()
        } finally {
          fixture('cleanup', runId)

          console.log(
            '[SQA] Live notification fixtures cleaned up'
          )
        }
      }
    }
  )

  test('NOTUI-11: Reconnection recovers a missed notification',
    async ({ browser }) => {
      test.setTimeout(90000)

      const runId = randomUUID()
      let context

      try {
        const data = fixture('create', runId)

        context = await browser.newContext({
          baseURL: FRONTEND_URL,
        })

        const page = await context.newPage()

        let networkBlocked = false

        const connections = []

        await page.route(
          /\/socket\.io\//,
          route => networkBlocked
            ? route.abort()
            : route.continue()
        )

        await page.routeWebSocket(
          /\/socket\.io\//,
          client => {
            if (networkBlocked) {
              client.close({
                code: 1001,
                reason: 'SQA temporary interruption',
              })

              return
            }

            const server =
              client.connectToServer()

            const connection = {
              client,
              upgraded: false,
            }

            connections.push(connection)

            client.onMessage(message => {
              if (String(message) === '5') {
                connection.upgraded = true
              }

              server.send(message)
            })

            server.onMessage(message => {
              client.send(message)
            })
          }
        )

        const token = await login(
          page,
          data.accounts.patient
        )

        await openNotifications(page)
        await expectLive(page)
        await expectUnread(page, 0)

        await expect(
          page.getByRole('heading', {
            name: 'No notifications',
            exact: true,
          })
        ).toBeVisible()

        await expect.poll(
          () => connections.some(
            connection => connection.upgraded
          ),
          { timeout: 10000 }
        ).toBe(true)

        // Normal REST API access stays available.
        // Only the Socket.IO network is interrupted.
        networkBlocked = true

        for (const connection of connections) {
          await connection.client.close({
            code: 1001,
            reason: 'SQA temporary interruption',
          })
        }

        await expect(
          page.getByTestId(
            'notification-realtime-status'
          )
        ).toHaveText(
          'Automatic refresh available',
          { timeout: 10000 }
        )

        console.log(
          '[SQA] Notification connection interrupted'
        )

        await bookRealAppointment(
          page,
          token,
          data.sessionId
        )

        const stored =
          await getRealNotifications(
            page,
            token
          )

        expect(stored.unreadCount).toBe(1)

        expect(
          stored.notifications[0].title
        ).toBe('Appointment confirmed')

        // It must not already have received
        // the notification through the socket.
        await expect(
          page.getByRole('heading', {
            name: 'No notifications',
            exact: true,
          })
        ).toBeVisible()

        console.log(
          '[SQA] Notification persisted during interruption'
        )

        const previousCount =
          connections.length

        networkBlocked = false

        // No browser reload or manual refresh.
        await expectLive(page)

        await expect.poll(
          () => connections.length,
          { timeout: 10000 }
        ).toBeGreaterThan(previousCount)

        await expect(
          notificationCard(
            page,
            'Appointment confirmed'
          )
        ).toBeVisible({
          timeout: 10000,
        })

        await expectUnread(page, 1)

        console.log(
          '[SQA] Reconnection recovered the missed notification automatically'
        )

      } finally {
        try {
          await context?.close()
        } finally {
          fixture('cleanup', runId)

          console.log(
            '[SQA] Notification recovery fixtures cleaned up'
          )
        }
      }
    }
  )

})

test.describe('Notification authorization and responsiveness', () => {

  test('NOTUI-12: Unauthorized users cannot access the patient notification center',
    async ({ page }) => {
      // Unauthenticated route access.
      await page.goto(
        `${FRONTEND_URL}/patient/notifications`
      )

      await expect(page)
        .toHaveURL(/\/login$/)

      const runId = randomUUID()

      try {
        const data = fixture('create', runId)

        await login(
          page,
          data.accounts.doctor
        )

        await expect(
          page.getByTestId('notification-bell')
        ).toHaveCount(0)

        // Perform client-side navigation without
        // losing the in-memory authentication state.
        await page.evaluate(() => {
          window.history.pushState(
            null,
            '',
            '/patient/notifications'
          )

          window.dispatchEvent(
            new PopStateEvent('popstate')
          )
        })

        await expect(page)
          .toHaveURL(/\/dashboard$/)

        await expect(
          page.getByRole('heading', {
            name: 'Notification center',
            exact: true,
          })
        ).toHaveCount(0)

        await expect(
          page.getByRole('heading', {
            name: 'Overview',
            exact: true,
          })
        ).toBeVisible()

      } finally {
        await fixture('cleanup', runId)
      }
    }
  )

  const viewports = [
    [13, 320],
    [14, 390],
    [15, 768],
    [16, 1440],
  ]

  for (const [id, width] of viewports) {
    test(
      `NOTUI-${id}: Responsive notification center at ${width}px`,
      async ({ page }) => {
        await page.setViewportSize({
          width,
          height: 844,
        })

        await mockAndOpen(page)

        await expect(items(page))
          .toHaveCount(3)

        await expectUnread(page, 2)

        await expect.poll(
          () => page.evaluate(() =>
            document.documentElement.scrollWidth -
            window.innerWidth
          )
        ).toBeLessThanOrEqual(1)

        const firstCard =
          items(page).first()

        await expect(firstCard)
          .toBeVisible()

        await expect(
          firstCard.getByRole('button', {
            name: 'Mark as read',
            exact: true,
          })
        ).toBeVisible()

        if (width < 1024) {
          await page.getByRole('button', {
            name: 'Open navigation',
            exact: true,
          }).click()

          await expect(
            page.getByRole('navigation')
              .getByRole('link', {
                name: 'Notifications',
                exact: true,
              })
          ).toBeVisible()

          await page.getByRole('button', {
            name: 'Close menu',
            exact: true,
          }).click()
        }
      }
    )
  }

})
