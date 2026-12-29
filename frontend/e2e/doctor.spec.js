import { test, expect } from '@playwright/test'

async function loginAs(page, role) {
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

  expect(
    response.status(),
    `Login API returned HTTP ${response.status()}`
  ).toBe(200)

  await expect(page).toHaveURL(/\/dashboard/)
}

async function openDoctorQueue(page) {
  await page.getByRole('link', {
    name: /open doctor queue/i,
  }).click()

  await expect(page).toHaveURL(/\/doctor\/queue/)

  await expect(
    page.getByRole('heading', {
      name: 'Doctor queue',
      exact: true,
    })
  ).toBeVisible()
}

function createFixtures() {
  const now = Date.now()

  const session = {
    id: 'doctor-ui-session',
    startsAt: new Date(now - 3600000).toISOString(),
    endsAt: new Date(now + 3600000).toISOString(),
    status: 'OPEN',
    capacity: 10,
    branch: {
      id: 'test-branch',
      name: 'Test Branch',
    },
  }

  const appointments = [
    {
      id: 'appointment-003',
      serial: 3,
      status: 'CHECKED_IN',
      checkedInAt: new Date(now).toISOString(),
      patient: {
        name: 'SQA Patient Three',
      },
    },
    {
      id: 'appointment-001',
      serial: 1,
      status: 'CHECKED_IN',
      checkedInAt: new Date(now).toISOString(),
      patient: {
        name: 'SQA Patient One',
      },
    },
    {
      id: 'appointment-002',
      serial: 2,
      status: 'BOOKED',
      patient: {
        name: 'SQA Patient Two',
      },
    },
  ]

  return { session, appointments }
}

async function mockQueue(page, options = {}) {
  const { session, appointments } =
    createFixtures()

  const secondSession = {
    ...session,
    id: 'doctor-ui-session-two',
    branch: {
      id: 'second-test-branch',
      name: 'Second Test Branch',
    },
    startsAt: new Date(
      Date.now() + 7200000
    ).toISOString(),
    endsAt: new Date(
      Date.now() + 10800000
    ).toISOString(),
  }

  const actions = {
    call: 0,
    complete: 0,
    noShow: 0,
  }

  await page.route(
    /\/api\/sessions(?:\?.*)?$/,
    async route => {
      await route.fulfill({
        status: 200,
        json: {
          sessions: [session, secondSession],
        },
      })
    }
  )

  await page.route(
    /\/api\/appointments(?:\?.*)?$/,
    async route => {
      const url = new URL(route.request().url())

      await route.fulfill({
        status: 200,
        json: {
          appointments:
            url.searchParams.get('sessionId') === session.id
              ? appointments
              : [],
        },
      })
    }
  )

  await page.route(
    /\/api\/queue\/sessions\/[^/]+\/call-next$/,
    async route => {
      actions.call++

      if (options.rejectCall) {
        await route.fulfill({
          status: 409,
          json: {
            message: 'Another consultation is already active.',
          },
        })

        return
      }

      const next = appointments
        .filter(item => item.status === 'CHECKED_IN')
        .sort((a, b) => a.serial - b.serial)[0]

      next.status = 'IN_CONSULTATION'
      next.calledAt = new Date().toISOString()

      await route.fulfill({
        status: 200,
        json: {
          appointment: next,
        },
      })
    }
  )

  await page.route(
    /\/api\/queue\/appointments\/[^/]+\/complete$/,
    async route => {
      actions.complete++

      const id = route.request().url()
        .split('/').at(-2)

      const appointment = appointments.find(
        item => item.id === id
      )

      appointment.status = 'COMPLETED'
      appointment.completedAt =
        new Date().toISOString()

      await route.fulfill({
        status: 200,
        json: { appointment },
      })
    }
  )

  await page.route(
    /\/api\/queue\/appointments\/[^/]+\/no-show$/,
    async route => {
      actions.noShow++

      const id = route.request().url()
        .split('/').at(-2)

      const appointment = appointments.find(
        item => item.id === id
      )

      appointment.status = 'NO_SHOW'

      await route.fulfill({
        status: 200,
        json: { appointment },
      })
    }
  )

  return { session, secondSession, actions }
}

async function confirmAction(page, title) {
  const dialog = page.getByRole('dialog', {
    name: title,
    exact: true,
  })

  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', {
    name: 'Confirm',
    exact: true,
  }).click()

  await expect(dialog).toHaveCount(0)
}

async function expectNoOverflow(page) {
  await expect.poll(async () =>
    page.evaluate(() =>
      document.documentElement.scrollWidth -
      window.innerWidth
    )
  ).toBeLessThanOrEqual(1)
}

test.describe('Doctor queue portal', () => {
  test('DOC-01: Doctor can access the real queue API',
    async ({ page }) => {
      await loginAs(page, 'Doctor')

      const responsePromise = page.waitForResponse(
        response =>
          /\/api\/sessions(?:\?.*)?$/.test(response.url()) &&
          response.request().method() === 'GET'
      )

      await openDoctorQueue(page)

      const response = await responsePromise

      expect(response.status()).toBe(200)

      const data = await response.json()

      expect(Array.isArray(data.sessions)).toBe(true)
    }
  )

  test('DOC-02: Session selection loads appointments',
    async ({ page }) => {
      await loginAs(page, 'Doctor')

      const { secondSession } = await mockQueue(page)

      await openDoctorQueue(page)

      await expect(
        page.getByText('SQA Patient One', {
          exact: true,
        })
      ).toBeVisible()

      await page.getByLabel('Consultation session')
        .selectOption(secondSession.id)

      await expect(
        page.getByText('No waiting patients', {
          exact: true,
        })
      ).toBeVisible()

      await expect(
        page.getByText('SQA Patient One', {
          exact: true,
        })
      ).toHaveCount(0)
    }
  )

  test('DOC-03: Call Next and Complete update the interface',
    async ({ page }) => {
      await loginAs(page, 'Doctor')

      const { actions } = await mockQueue(page)

      await openDoctorQueue(page)

      const waiting = page.locator('section').filter({
        has: page.getByRole('heading', {
          name: 'Waiting patients',
          exact: true,
        }),
      })

      await expect(
        waiting.locator('article').first()
      ).toContainText('SQA Patient One')

      const callButton = page.getByRole('button', {
        name: 'Call next patient',
        exact: true,
      })

      await expect(callButton).toBeEnabled()
      await callButton.click()

      await confirmAction(page, 'Call next patient')

      const current = page.locator('section').filter({
        has: page.getByRole('heading', {
          name: 'Current consultation',
          exact: true,
        }),
      })

      await expect(current).toContainText(
        'SQA Patient One'
      )

      await expect(callButton).toBeDisabled()

      await current.getByRole('button', {
        name: 'Complete consultation',
        exact: true,
      }).click()

      await confirmAction(
        page,
        'Complete consultation'
      )

      await expect(
        page.getByText('Consultation completed successfully.', {
          exact: true,
        })
      ).toBeVisible()

      await expect(current).toContainText(
        'No active consultation'
      )

      await expect(callButton).toBeEnabled()

      expect(actions.call).toBe(1)
      expect(actions.complete).toBe(1)
    }
  )

  test('DOC-04: No-show confirmation and cancellation',
    async ({ page }) => {
      await loginAs(page, 'Doctor')

      const { actions } = await mockQueue(page)

      await openDoctorQueue(page)

      const noShow = page.getByRole('button', {
        name: 'Mark serial 003 as no-show',
        exact: true,
      })

      await noShow.click()

      await page.getByRole('dialog').getByRole('button', {
        name: 'Cancel',
        exact: true,
      }).click()

      expect(actions.noShow).toBe(0)

      await noShow.click()

      await confirmAction(
        page,
        'Mark patient as no-show'
      )

      await expect(
        page.getByText('Patient marked as no-show.', {
          exact: true,
        })
      ).toBeVisible()

      await expect(
        page.getByText('NO SHOW', {
          exact: true,
        })
      ).toBeVisible()

      expect(actions.noShow).toBe(1)
    }
  )

  test('DOC-05: Displays a rejected operation',
    async ({ page }) => {
      await loginAs(page, 'Doctor')

      await mockQueue(page, {
        rejectCall: true,
      })

      await openDoctorQueue(page)

      await page.getByRole('button', {
        name: 'Call next patient',
        exact: true,
      }).click()

      await confirmAction(page, 'Call next patient')

      await expect(
        page.getByRole('alert')
      ).toContainText(
        'Another consultation is already active.'
      )

      await expect(
        page.getByText('No active consultation', {
          exact: true,
        })
      ).toBeVisible()
    }
  )

  for (const [index, width] of [
    320, 390, 768, 1440,
  ].entries()) {
    test(`DOC-0${index + 6}: Responsive layout at ${width}px`,
      async ({ page }) => {
        await page.setViewportSize({
          width,
          height: 900,
        })

        await loginAs(page, 'Doctor')
        await mockQueue(page)
        await openDoctorQueue(page)

        await expect(
          page.getByRole('region', {
            name: 'Queue statistics',
          })
        ).toBeVisible()

        await expect(
          page.getByRole('button', {
            name: 'Call next patient',
            exact: true,
          })
        ).toBeVisible()

        await expectNoOverflow(page)
      }
    )
  }

  test('DOC-10: Patient cannot access the doctor queue',
    async ({ page }) => {
      await loginAs(page, 'Patient')

      await page.evaluate(() => {
        window.history.pushState(
          {},
          '',
          '/doctor/queue'
        )

        window.dispatchEvent(
          new PopStateEvent('popstate')
        )
      })

      await expect(page).toHaveURL(/\/dashboard/)

      await expect(
        page.getByRole('heading', {
          name: 'Doctor queue',
          exact: true,
        })
      ).toHaveCount(0)
    }
  )
})
