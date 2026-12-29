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

async function login(page, role = 'Admin') {
  await page.goto(`${FRONTEND_URL}/login`)

  await page.getByRole('button', {
    name: role,
    exact: true,
  }).click()

  const responsePromise = page.waitForResponse(
    response =>
      response.url().endsWith('/api/auth/login') &&
      response.request().method() === 'POST'
  )

  await page.getByRole('button', {
    name: /sign in|log in|login/i,
  }).click()

  const response = await responsePromise

  expect(response.status()).toBe(200)

  await expect(page)
    .toHaveURL(/\/dashboard$/)

  return response.json()
}

async function openAudit(page) {
  await page.getByRole('link', {
    name: 'Open audit logs',
    exact: true,
  }).click()

  await expect(page)
    .toHaveURL(/\/admin\/audit-logs$/)

  await expect(
    page.getByRole('heading', {
      name: 'Activity history',
      exact: true,
    })
  ).toBeVisible()
}

function records(page) {
  return page.getByTestId('audit-record')
}

function recordFor(page, actor) {
  return records(page).filter({
    has: page.getByRole('heading', {
      name: actor,
      exact: true,
    }),
  })
}

async function applyFilters(page) {
  await page.getByRole('button', {
    name: 'Apply filters',
    exact: true,
  }).click()
}

function makeRecord({
  name,
  role,
  action,
  entity = 'Appointment',
  createdAt,
  details = null,
}) {
  const actorId = randomUUID()

  return {
    id: randomUUID(),
    actorId,
    action,
    entity,
    entityId: randomUUID(),
    createdAt,
    details,

    actor: {
      id: actorId,
      name,
      role,
    },
  }
}

function sampleRecords() {
  return [
    makeRecord({
      name: 'SQA Audit Patient',
      role: 'PATIENT',
      action: 'APPOINTMENT_BOOKED',
      createdAt: '2026-12-29T04:00:00.000Z',

      details: {
        status: 'BOOKED',
        sessionId: randomUUID(),
      },
    }),

    makeRecord({
      name: 'SQA Audit Receptionist',
      role: 'RECEPTIONIST',
      action: 'PATIENT_CHECKED_IN',
      createdAt: '2026-12-29T03:00:00.000Z',

      details: {
        status: 'CHECKED_IN',
        sessionId: randomUUID(),
      },
    }),

    makeRecord({
      name: 'SQA Audit Administrator',
      role: 'ADMIN',
      action: 'SESSION_CREATED',
      entity: 'Session',
      createdAt: '2026-12-28T10:00:00.000Z',
    }),
  ]
}

async function mockAudit(
  page,
  initialRecords = sampleRecords(),
  options = {}
) {
  const data =
    structuredClone(initialRecords)

  const queries = []

  let failList =
    Boolean(options.failList)

  const headers = {
    'access-control-allow-origin': FRONTEND_URL,
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers':
      'authorization, content-type',
  }

  await page.route(
    /\/api\/audit-logs(?:\/|\?|$)/,
    async route => {
      const request = route.request()

      const url = new URL(request.url())

      function respond(payload, status = 200) {
        return route.fulfill({
          status,
          headers,
          json: payload,
        })
      }

      if (request.method() === 'OPTIONS') {
        return route.fulfill({
          status: 204,
          headers,
        })
      }

      if (request.method() !== 'GET') {
        return respond({
          message: 'Method not supported',
        }, 405)
      }

      if (url.pathname.endsWith('/stats')) {
        const groups = new Map()

        for (const log of data) {
          groups.set(
            log.action,
            (groups.get(log.action) || 0) + 1
          )
        }

        return respond({
          totalEvents: data.length,

          last24Hours:
            options.last24Hours ?? 2,

          uniqueActors: new Set(
            data.map(log => log.actorId)
          ).size,

          actions: Array.from(
            groups,
            ([action, count]) => ({
              action,
              count,
            })
          ),

          generatedAt:
            new Date().toISOString(),
        })
      }

      const query = Object.fromEntries(
        url.searchParams.entries()
      )

      queries.push(query)

      if (failList) {
        return respond({
          message: 'Simulated server error',
        }, 500)
      }

      let filtered = [...data]

      if (query.action) {
        filtered = filtered.filter(
          item => item.action === query.action
        )
      }

      if (query.entity) {
        filtered = filtered.filter(
          item => item.entity === query.entity
        )
      }

      if (query.search) {
        const term =
          query.search.toLowerCase()

        filtered = filtered.filter(
          item => [
            item.action,
            item.entity,
            item.actor.name,
          ].some(value =>
            value.toLowerCase().includes(term)
          )
        )
      }

      if (query.from) {
        filtered = filtered.filter(
          item =>
            Date.parse(item.createdAt) >=
            Date.parse(query.from)
        )
      }

      if (query.to) {
        filtered = filtered.filter(
          item =>
            Date.parse(item.createdAt) <
            Date.parse(query.to)
        )
      }

      filtered.sort(
        (a, b) =>
          Date.parse(b.createdAt) -
          Date.parse(a.createdAt)
      )

      const pageNumber =
        Number(query.page || 1)

      const limit =
        Number(query.limit || 20)

      const start =
        (pageNumber - 1) * limit

      return respond({
        logs: filtered.slice(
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
      })
    }
  )

  return {
    queries,

    recover() {
      failList = false
    },
  }
}

async function mockAndOpen(
  page,
  data = sampleRecords(),
  options = {}
) {
  const mock = await mockAudit(
    page,
    data,
    options
  )

  await login(page)

  await openAudit(page)

  return mock
}

test('AUDUI-01: Real appointment audit record appears in the administrator dashboard',
  async ({ page }) => {
    test.setTimeout(90000)

    const runId = randomUUID()

    try {
      const data = fixture('create', runId)

      const authentication =
        await page.request.post(
          `${API_URL}/auth/login`,
          {
            data: data.accounts.patient,
          }
        )

      expect(authentication.status())
        .toBe(200)

      const { token } =
        await authentication.json()

      const booking =
        await page.request.post(
          `${API_URL}/appointments`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },

            data: {
              sessionId: data.sessionId,
            },
          }
        )

      expect(booking.status()).toBe(201)

      const { appointment } =
        await booking.json()

      await login(page)

      const responsePromise =
        page.waitForResponse(response => {
          const url = new URL(response.url())

          return (
            url.pathname === '/api/audit-logs' &&
            response.request().method() === 'GET'
          )
        })

      await openAudit(page)

      const response = await responsePromise

      expect(response.status()).toBe(200)

      await page.getByLabel(
        'Search activity',
        { exact: true }
      ).fill('SQA Live Patient')

      await page.getByLabel(
        'Action',
        { exact: true }
      ).selectOption('APPOINTMENT_BOOKED')

      const filteredResponsePromise =
        page.waitForResponse(response => {
          const url = new URL(response.url())

          return (
            url.pathname === '/api/audit-logs' &&
            url.searchParams.get('action') ===
              'APPOINTMENT_BOOKED' &&
            url.searchParams.get('search') ===
              'SQA Live Patient' &&
            response.request().method() === 'GET'
          )
        })

      await applyFilters(page)

      const filteredResponse =
        await filteredResponsePromise

      expect(filteredResponse.status()).toBe(200)

      const filteredData =
        await filteredResponse.json()

      expect(
        filteredData.logs.some(
          log =>
            log.entityId === appointment.id &&
            log.action === 'APPOINTMENT_BOOKED'
        )
      ).toBe(true)

      const card = records(page).filter({
        hasText: appointment.id,
      })

      await expect(card).toHaveCount(1)

      await expect(card).toContainText(
        'Appointment Booked'
      )

      await card.getByText(
        'View details',
        { exact: true }
      ).click()

      await expect(
        card.getByText(
          appointment.id,
          { exact: true }
        )
      ).toBeVisible()

      console.log(
        '[SQA] Real PostgreSQL booking audit record visible to administrator'
      )

    } finally {
      fixture('cleanup', runId)

      console.log(
        '[SQA] Audit browser fixtures cleaned up'
      )
    }
  }
)

test.describe('Administrator audit dashboard', () => {

  test('AUDUI-02: Audit statistics display correctly',
    async ({ page }) => {
      await mockAndOpen(page)

      const section = page.getByRole(
        'region',
        { name: 'Audit statistics' }
      )

      await expect(
        section.getByText('Total events', {
          exact: true,
        })
      ).toBeVisible()

      await expect(
        section.getByText('Last 24 hours', {
          exact: true,
        })
      ).toBeVisible()

      await expect(
        section.getByText('Unique actors', {
          exact: true,
        })
      ).toBeVisible()

      await expect(
        section.getByText('3', {
          exact: true,
        })
      ).toHaveCount(2)

      await expect(
        section.getByText('2', {
          exact: true,
        })
      ).toHaveCount(1)
    }
  )

  test('AUDUI-03: Audit records render correctly',
    async ({ page }) => {
      await mockAndOpen(page)

      await expect(records(page))
        .toHaveCount(3)

      await expect(
        recordFor(page, 'SQA Audit Patient')
      ).toContainText(
        'Appointment Booked'
      )

      await expect(
        recordFor(
          page,
          'SQA Audit Receptionist'
        )
      ).toContainText(
        'Patient Checked In'
      )

      await expect(
        records(page).first()
      ).toContainText(
        'SQA Audit Patient'
      )
    }
  )

  test('AUDUI-04: Administrator can expand audit details',
    async ({ page }) => {
      const data = sampleRecords()

      await mockAndOpen(page, data)

      const card = recordFor(
        page,
        'SQA Audit Patient'
      )

      await card.getByText(
        'View details',
        { exact: true }
      ).click()

      await expect(
        card.getByText(
          data[0].id,
          { exact: true }
        )
      ).toBeVisible()

      await expect(
        card.getByText(
          data[0].entityId,
          { exact: true }
        )
      ).toBeVisible()

      await expect(
        card.getByText(
          data[0].details.sessionId,
          { exact: true }
        )
      ).toBeVisible()
    }
  )

  test('AUDUI-05: Administrator can search activity',
    async ({ page }) => {
      const mock = await mockAndOpen(page)

      await page.getByLabel(
        'Search activity',
        { exact: true }
      ).fill('Receptionist')

      await applyFilters(page)

      await expect(records(page))
        .toHaveCount(1)

      await expect(
        recordFor(
          page,
          'SQA Audit Receptionist'
        )
      ).toBeVisible()

      expect(
        mock.queries.at(-1).search
      ).toBe('Receptionist')
    }
  )

  test('AUDUI-06: Administrator can filter by action',
    async ({ page }) => {
      await mockAndOpen(page)

      await page.getByLabel('Action', {
        exact: true,
      }).selectOption('PATIENT_CHECKED_IN')

      await applyFilters(page)

      await expect(records(page))
        .toHaveCount(1)

      await expect(
        records(page).first()
      ).toContainText('Patient Checked In')
    }
  )

  test('AUDUI-07: Administrator can filter by entity',
    async ({ page }) => {
      await mockAndOpen(page)

      await page.getByLabel('Entity', {
        exact: true,
      }).selectOption('Session')

      await applyFilters(page)

      await expect(records(page))
        .toHaveCount(1)

      await expect(
        records(page).first()
      ).toContainText('Session Created')
    }
  )

  test('AUDUI-08: Date filters use Bangladesh calendar days',
    async ({ page }) => {
      const mock = await mockAndOpen(page)

      await page.getByLabel('From date', {
        exact: true,
      }).fill('2026-12-29')

      await page.getByLabel('To date', {
        exact: true,
      }).fill('2026-12-29')

      await applyFilters(page)

      await expect(records(page))
        .toHaveCount(2)

      expect(
        mock.queries.at(-1).from
      ).toBe(
        '2026-12-28T18:00:00.000Z'
      )

      expect(
        mock.queries.at(-1).to
      ).toBe(
        '2026-12-29T18:00:00.000Z'
      )

      await expect(
        recordFor(
          page,
          'SQA Audit Administrator'
        )
      ).toHaveCount(0)
    }
  )

  test('AUDUI-09: Invalid date ranges are rejected',
    async ({ page }) => {
      const mock = await mockAndOpen(page)

      await expect(records(page))
        .toHaveCount(3)

      const initialQueries =
        mock.queries.length

      await page.getByLabel('From date', {
        exact: true,
      }).fill('2026-12-30')

      await page.getByLabel('To date', {
        exact: true,
      }).fill('2026-12-29')

      await applyFilters(page)

      await expect(
        page.getByRole('alert')
      ).toContainText(
        'End date cannot be before start date.'
      )

      expect(mock.queries.length)
        .toBe(initialQueries)

      await expect(records(page))
        .toHaveCount(3)
    }
  )

  test('AUDUI-10: Reset filters restores all records',
    async ({ page }) => {
      await mockAndOpen(page)

      await page.getByLabel('Action', {
        exact: true,
      }).selectOption('APPOINTMENT_BOOKED')

      await applyFilters(page)

      await expect(records(page))
        .toHaveCount(1)

      await page.getByRole('button', {
        name: 'Reset filters',
        exact: true,
      }).click()

      await expect(records(page))
        .toHaveCount(3)

      await expect(
        page.getByLabel('Action', {
          exact: true,
        })
      ).toHaveValue('')
    }
  )

  test('AUDUI-11: Audit pagination works',
    async ({ page }) => {
      const data = Array.from(
        { length: 23 },
        (_, index) => makeRecord({
          name: `SQA Audit Actor ${index + 1}`,
          role: 'PATIENT',
          action: 'APPOINTMENT_BOOKED',

          createdAt: new Date(
            Date.now() - index * 60000
          ).toISOString(),
        })
      )

      await mockAndOpen(page, data)

      await expect(records(page))
        .toHaveCount(20)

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

      await expect(records(page))
        .toHaveCount(3)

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

      await expect(records(page))
        .toHaveCount(20)
    }
  )

  test('AUDUI-12: Empty audit state displays correctly',
    async ({ page }) => {
      await mockAndOpen(page, [], {
        last24Hours: 0,
      })

      await expect(
        page.getByRole('heading', {
          name: 'No audit records',
          exact: true,
        })
      ).toBeVisible()

      await expect(records(page))
        .toHaveCount(0)

      await expect(
        page.getByRole('region', {
          name: 'Audit statistics',
        }).getByText('0', {
          exact: true,
        })
      ).toHaveCount(3)
    }
  )

  test('AUDUI-13: Failed audit request can be retried',
    async ({ page }) => {
      const mock = await mockAndOpen(
        page,
        sampleRecords(),
        { failList: true }
      )

      await expect(
        page.getByRole('alert')
      ).toContainText(
        'Unable to load audit records.'
      )

      mock.recover()

      await page.getByRole('button', {
        name: 'Try again',
        exact: true,
      }).click()

      await expect(records(page))
        .toHaveCount(3)

      await expect(
        page.getByRole('alert')
      ).toHaveCount(0)
    }
  )

})

test.describe('Audit authorization and responsiveness', () => {

  test('AUDUI-14: Patient cannot access administrator audit logs',
    async ({ page }) => {

      // Verify unauthenticated protection.
      await page.goto(
        `${FRONTEND_URL}/admin/audit-logs`
      )

      await expect(page)
        .toHaveURL(/\/login$/)

      await login(page, 'Patient')

      await expect(
        page.getByRole('link', {
          name: 'Open audit logs',
          exact: true,
        })
      ).toHaveCount(0)

      const auditRequests = []

      page.on('request', request => {
        if (
          new URL(request.url()).pathname
            .startsWith('/api/audit-logs')
        ) {
          auditRequests.push(request.url())
        }
      })

      // Preserve in-memory authentication
      // while attempting prohibited navigation.
      await page.evaluate(() => {
        window.history.pushState(
          null,
          '',
          '/admin/audit-logs'
        )

        window.dispatchEvent(
          new PopStateEvent('popstate')
        )
      })

      await expect(page)
        .toHaveURL(/\/dashboard$/)

      await expect(
        page.getByRole('heading', {
          name: 'Activity history',
          exact: true,
        })
      ).toHaveCount(0)

      expect(auditRequests).toHaveLength(0)
    }
  )

  const viewports = [
    [15, 320],
    [16, 390],
    [17, 768],
    [18, 1440],
  ]

  for (const [id, width] of viewports) {
    test(
      `AUDUI-${id}: Responsive audit dashboard at ${width}px`,
      async ({ page }) => {

        await page.setViewportSize({
          width,
          height: 844,
        })

        await mockAndOpen(page)

        await expect(records(page))
          .toHaveCount(3)

        await expect(
          page.getByRole('region', {
            name: 'Audit statistics',
          })
        ).toBeVisible()

        await expect.poll(
          () => page.evaluate(() =>
            document.documentElement.scrollWidth -
            window.innerWidth
          )
        ).toBeLessThanOrEqual(1)

        // Long UUID identifiers must not
        // create horizontal overflow.
        await records(page).first()
          .getByText('View details', {
            exact: true,
          }).click()

        await expect.poll(
          () => page.evaluate(() =>
            document.documentElement.scrollWidth -
            window.innerWidth
          )
        ).toBeLessThanOrEqual(1)

        if (width < 1024) {
          await page.getByRole('button', {
            name: 'Open navigation',
            exact: true,
          }).click()

          await expect(
            page.getByRole('navigation')
              .getByRole('link', {
                name: 'Audit logs',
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

test.describe('Administrative audit events', () => {

  function administrativeRecords() {
    const session = sampleRecords().find(
      item => item.action === 'SESSION_CREATED'
    )

    if (!session) {
      throw new Error(
        'Session audit fixture is missing'
      )
    }

    return [
      {
        ...session,
        details: null,
      },
      {
        ...session,
        id: '10f87272-21b2-4b02-8aac-f91bcbf55d01',
        action: 'PATIENT_REGISTERED',
        entity: 'Patient',
        entityId: '10f87272-21b2-4b02-8aac-f91bcbf55d02',
        details: null,
      },
    ]
  }

  test(
    'AUDUI-19: Administrator can filter session creation activity',
    async ({ page }) => {
      const mock = await mockAndOpen(
        page,
        administrativeRecords()
      )

      await expect(records(page))
        .toHaveCount(2)

      await page.getByLabel('Action', {
        exact: true,
      }).selectOption('SESSION_CREATED')

      await applyFilters(page)

      await expect(records(page))
        .toHaveCount(1)

      await expect(
        records(page).first()
      ).toContainText('Session Created')

      expect(
        mock.queries.at(-1).action
      ).toBe('SESSION_CREATED')
    }
  )

  test(
    'AUDUI-20: Administrator can filter patient registration activity',
    async ({ page }) => {
      const mock = await mockAndOpen(
        page,
        administrativeRecords()
      )

      await expect(records(page))
        .toHaveCount(2)

      await page.getByLabel('Action', {
        exact: true,
      }).selectOption('PATIENT_REGISTERED')

      await applyFilters(page)

      await expect(records(page))
        .toHaveCount(1)

      await expect(
        records(page).first()
      ).toContainText('Patient Registered')

      expect(
        mock.queries.at(-1).action
      ).toBe('PATIENT_REGISTERED')
    }
  )

  test(
    'AUDUI-21: Administrator can filter the Patient entity',
    async ({ page }) => {
      const mock = await mockAndOpen(
        page,
        administrativeRecords()
      )

      await expect(records(page))
        .toHaveCount(2)

      await page.getByLabel('Entity', {
        exact: true,
      }).selectOption('Patient')

      await applyFilters(page)

      await expect(records(page))
        .toHaveCount(1)

      await expect(
        records(page).first()
      ).toContainText('Patient Registered')

      expect(
        mock.queries.at(-1).entity
      ).toBe('Patient')
    }
  )

})
