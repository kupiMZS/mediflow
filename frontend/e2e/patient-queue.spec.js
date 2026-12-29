import { test, expect } from '@playwright/test'

async function loginAs(page, role = 'Patient') {
  await page.goto('/login')

  await page.getByRole('button', {
    name: role,
    exact: true,
  }).click()

  const responsePromise = page.waitForResponse(
    response =>
      response.url().includes('/api/auth/login') &&
      response.request().method() === 'POST'
  )

  await page.getByRole('button', {
    name: /sign in|log in|login/i,
  }).click()

  const response = await responsePromise

  expect(response.status()).toBe(200)

  await expect(page).toHaveURL(/\/dashboard/)
}

async function openAppointments(page) {
  await page.getByRole('link', {
    name: /my appointments/i,
  }).click()

  await expect(page).toHaveURL(
    /\/patient\/appointments/
  )
}

function createFixtures(overrides = {}) {
  const now = Date.now()

  const session = {
    id: 'sqa-patient-session',
    startsAt: new Date(now - 3600000).toISOString(),
    endsAt: new Date(now + 3600000).toISOString(),
    status: 'OPEN',
    branch: {
      id: 'sqa-branch',
      name: 'SQA Dhaka Branch',
    },
    doctor: {
      specialization: 'Cardiology',
      user: {
        name: 'Dr. SQA',
      },
    },
  }

  const appointmentId =
    '00000000-0000-4000-8000-000000000012'

  const queue = {
    appointmentId,
    serial: 12,
    status: 'CHECKED_IN',
    checkedInAt: new Date(now).toISOString(),
    calledAt: null,
    completedAt: null,

    session: {
      ...session,
      doctor: {
        name: 'Dr. SQA',
        specialization: 'Cardiology',
      },
    },

    nowServing: 8,
    waitingPatients: 6,
    patientsAhead: 4,
    queuePosition: 5,
    estimatedWaitMinutes: 40,
    estimatedConsultationMinutes: 10,
    queueAvailable: true,
    sessionStarted: true,
    updatedAt: new Date(now).toISOString(),
    ...overrides,
  }

  const appointment = {
    id: appointmentId,
    sessionId: session.id,
    serial: queue.serial,
    status: queue.status,
    checkedInAt: queue.checkedInAt,
    calledAt: queue.calledAt,
    completedAt: queue.completedAt,
    session,
  }

  return { appointment, queue }
}

async function mockPatientQueue(page, overrides = {}) {
  const { appointment, queue } =
    createFixtures(overrides)

  const state = {
    queue,
    reject: false,
    requests: 0,
  }

  await page.route(
    /\/api\/appointments(?:\?.*)?$/,
    route => route.fulfill({
      status: 200,
      json: {
        appointments: [appointment],
      },
    })
  )

  await page.route(
    /\/api\/queue\/appointments\/[^/]+\/position$/,
    async route => {
      expect(route.request().method()).toBe('GET')

      expect(route.request().url()).toContain(
        appointment.id
      )

      state.requests++

      if (state.reject) {
        await route.fulfill({
          status: 403,
          json: {
            message: 'Queue access denied',
          },
        })

        return
      }

      await route.fulfill({
        status: 200,
        json: {
          queue: state.queue,
        },
      })
    }
  )

  return state
}

async function setup(page, overrides = {}) {
  await loginAs(page)

  const state = await mockPatientQueue(
    page,
    overrides
  )

  await openAppointments(page)

  await page.getByRole('button', {
    name: 'Track queue',
    exact: true,
  }).click()

  const tracker = page.getByRole('region', {
    name: 'Queue tracker',
    exact: true,
  })

  await expect(
    tracker.getByText(
      'Your appointment serial',
      { exact: true }
    )
  ).toBeVisible()

  return { state, tracker }
}

function metric(tracker, label) {
  return tracker.getByText(label, {
    exact: true,
  }).locator('..')
}

test.describe('Patient queue tracking', () => {
  test('PATQ-01: Patient can access the real appointments API',
    async ({ page }) => {
      await loginAs(page)

      const responsePromise = page.waitForResponse(
        response =>
          /\/api\/appointments(?:\?.*)?$/
            .test(response.url()) &&
          response.request().method() === 'GET'
      )

      await openAppointments(page)

      const response = await responsePromise

      expect(response.status()).toBe(200)

      const data = await response.json()

      expect(
        Array.isArray(data.appointments)
      ).toBe(true)
    }
  )

  test('PATQ-02: Booked patient receives check-in instructions',
    async ({ page }) => {
      const { tracker } = await setup(page, {
        status: 'BOOKED',
        checkedInAt: null,
        patientsAhead: null,
        queuePosition: null,
        estimatedWaitMinutes: null,
      })

      await expect(tracker).toContainText(
        'Please check in with reception'
      )

      await expect(
        metric(tracker, 'Estimated waiting time')
      ).toContainText('—')
    }
  )

  test('PATQ-03: Checked-in patient sees queue information',
    async ({ page }) => {
      const { tracker } = await setup(page)

      await expect(
        tracker.getByText('012', {
          exact: true,
        })
      ).toBeVisible()

      await expect(
        metric(tracker, 'Now serving')
      ).toContainText('008')

      await expect(
        metric(tracker, 'Patients ahead')
      ).toContainText('4')

      await expect(
        metric(tracker, 'Queue position')
      ).toContainText('5')

      await expect(
        metric(tracker, 'Estimated waiting time')
      ).toContainText('40 min')
    }
  )

  test('PATQ-04: Zero waiting time is displayed correctly',
    async ({ page }) => {
      const { tracker } = await setup(page, {
        nowServing: null,
        patientsAhead: 0,
        queuePosition: 1,
        estimatedWaitMinutes: 0,
      })

      await expect(tracker).toContainText(
        'You are next in the waiting queue'
      )

      await expect(
        metric(tracker, 'Estimated waiting time')
      ).toContainText('0 min')

      await expect(
        metric(tracker, 'Patients ahead')
      ).toContainText('0')
    }
  )

  test('PATQ-05: Active consultation status is displayed',
    async ({ page }) => {
      const { tracker } = await setup(page, {
        status: 'IN_CONSULTATION',
        nowServing: 12,
        patientsAhead: 0,
        queuePosition: 0,
        estimatedWaitMinutes: 0,
      })

      await expect(tracker).toContainText(
        'Your consultation is in progress.'
      )

      await expect(
        metric(tracker, 'Now serving')
      ).toContainText('012')

      await expect(
        metric(tracker, 'Estimated waiting time')
      ).toContainText('0 min')
    }
  )

  const terminalCases = [
    [
      'PATQ-06',
      'COMPLETED',
      'Your consultation has been completed.',
    ],
    [
      'PATQ-07',
      'CANCELLED',
      'This appointment has been cancelled.',
    ],
    [
      'PATQ-08',
      'NO_SHOW',
      'This appointment has been marked as no-show.',
    ],
  ]

  for (const [id, status, message] of terminalCases) {
    test(`${id}: ${status} hides waiting metrics`,
      async ({ page }) => {
        const { tracker } = await setup(page, {
          status,
          patientsAhead: null,
          queuePosition: null,
          estimatedWaitMinutes: null,
        })

        await expect(tracker).toContainText(message)

        await expect(
          tracker.getByText('Estimated waiting time', {
            exact: true,
          })
        ).toHaveCount(0)
      }
    )
  }

  test('PATQ-09: Unavailable queue hides estimated waiting values',
    async ({ page }) => {
      const { tracker } = await setup(page, {
        queueAvailable: false,
        patientsAhead: null,
        queuePosition: null,
        estimatedWaitMinutes: null,
      })

      await expect(tracker).toContainText(
        'The queue is currently unavailable'
      )

      await expect(
        metric(tracker, 'Estimated waiting time')
      ).toContainText('—')
    }
  )

  test('PATQ-10: Manual refresh updates the queue position',
    async ({ page }) => {
      const { tracker, state } = await setup(page)

      const requestsBefore = state.requests

      state.queue = {
        ...state.queue,
        nowServing: 11,
        patientsAhead: 1,
        queuePosition: 2,
        estimatedWaitMinutes: 10,
      }

      await tracker.getByRole('button', {
        name: 'Refresh queue',
        exact: true,
      }).click()

      await expect(
        metric(tracker, 'Patients ahead')
      ).toContainText('1')

      await expect(
        metric(tracker, 'Estimated waiting time')
      ).toContainText('10 min')

      expect(state.requests)
        .toBeGreaterThan(requestsBefore)
    }
  )

  test('PATQ-11: Rejected queue request hides stale data',
    async ({ page }) => {
      const { tracker, state } = await setup(page)

      state.reject = true

      await tracker.getByRole('button', {
        name: 'Refresh queue',
        exact: true,
      }).click()

      await expect(
        tracker.getByRole('alert')
      ).toContainText('Queue access denied')

      await expect(
        tracker.getByText('40 min', {
          exact: true,
        })
      ).toHaveCount(0)

      state.reject = false

      await tracker.getByRole('button', {
        name: 'Refresh queue',
        exact: true,
      }).click()

      await expect(
        tracker.getByText('40 min', {
          exact: true,
        })
      ).toBeVisible()
    }
  )

  for (const [index, width] of [
    320, 390, 768, 1440,
  ].entries()) {
    test(`PATQ-${index + 12}: Responsive queue at ${width}px`,
      async ({ page }) => {
        await page.setViewportSize({
          width,
          height: 900,
        })

        const { tracker } = await setup(page)

        await expect(
          tracker.getByText('Estimated waiting time', {
            exact: true,
          })
        ).toBeVisible()

        await expect.poll(async () =>
          page.evaluate(() =>
            document.documentElement.scrollWidth -
            window.innerWidth
          )
        ).toBeLessThanOrEqual(1)
      }
    )
  }

  test('PATQ-16: Doctor cannot access patient appointments',
    async ({ page }) => {
      await loginAs(page, 'Doctor')

      await page.evaluate(() => {
        window.history.pushState(
          {},
          '',
          '/patient/appointments'
        )

        window.dispatchEvent(
          new PopStateEvent('popstate')
        )
      })

      await expect(page).toHaveURL(/\/dashboard/)

      await expect(
        page.getByRole('button', {
          name: 'Track queue',
          exact: true,
        })
      ).toHaveCount(0)
    }
  )
})
