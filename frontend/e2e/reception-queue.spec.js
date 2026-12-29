import { test, expect } from '@playwright/test'

async function loginAs(page, role = 'Receptionist') {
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

async function openAppointments(page) {
  await page.getByRole('link', {
    name: /manage appointments/i,
  }).click()

  await expect(page).toHaveURL(
    /\/reception\/appointments/
  )

  await expect(
    page.getByRole('heading', {
      name: 'Appointment records',
      exact: true,
    })
  ).toBeVisible()
}

function patientCard(page, name) {
  return page.locator('article').filter({
    has: page.getByRole('heading', {
      name,
      exact: true,
    }),
  })
}

function createFixtures() {
  const now = Date.now()

  const branch = {
    id: 'sqa-branch',
    name: 'SQA Dhaka Branch',
    address: 'Fictional address',
  }

  const doctor = {
    id: 'sqa-doctor',
    specialization: 'Internal Medicine',
    user: {
      name: 'Dr. SQA',
    },
  }

  const session = {
    id: 'sqa-session',
    branchId: branch.id,
    branch,
    doctor,
    status: 'OPEN',
    startsAt: new Date(
      now - 3600000
    ).toISOString(),
    endsAt: new Date(
      now + 3600000
    ).toISOString(),
    capacity: 20,
  }

  const secondSession = {
    ...session,
    id: 'sqa-session-two',
    startsAt: new Date(
      now + 7200000
    ).toISOString(),
    endsAt: new Date(
      now + 10800000
    ).toISOString(),
  }

  const appointments = [
    ['001', 'Booked Patient', 'BOOKED'],
    ['002', 'Waiting Patient', 'CHECKED_IN'],
    ['003', 'Consulting Patient', 'IN_CONSULTATION'],
    ['004', 'Completed Patient', 'COMPLETED'],
    ['005', 'Cancelled Patient', 'CANCELLED'],
    ['006', 'Absent Patient', 'NO_SHOW'],
  ].map(([serial, name, status]) => ({
    id: `sqa-appointment-${serial}`,
    patientId: `sqa-patient-${serial}`,
    sessionId: session.id,
    serial: Number(serial),
    status,
    patient: {
      name,
    },
    session,
    checkedInAt: [
      'CHECKED_IN',
      'IN_CONSULTATION',
      'COMPLETED',
    ].includes(status)
      ? new Date(now).toISOString()
      : null,
  }))

  return {
    branch,
    session,
    secondSession,
    appointments,
  }
}

async function mockReceptionQueue(page, options = {}) {
  const {
    branch,
    session,
    secondSession,
    appointments,
  } = createFixtures()

  const actions = {
    checkIn: 0,
    noShow: 0,
  }

  await page.route(
    /\/api\/branches(?:\?.*)?$/,
    route => route.fulfill({
      status: 200,
      json: {
        branches: [branch],
      },
    })
  )

  await page.route(
    /\/api\/sessions(?:\?.*)?$/,
    route => route.fulfill({
      status: 200,
      json: {
        sessions: [session, secondSession],
      },
    })
  )

  await page.route(
    /\/api\/appointments(?:\?.*)?$/,
    route => {
      const url = new URL(route.request().url())

      const selectedSession =
        url.searchParams.get('sessionId')

      const results = selectedSession
        ? appointments.filter(
            item => item.sessionId === selectedSession
          )
        : appointments

      return route.fulfill({
        status: 200,
        json: {
          appointments: results,
        },
      })
    }
  )

  await page.route(
    /\/api\/queue\/appointments\/[^/]+\/check-in$/,
    async route => {
      expect(route.request().method()).toBe('PATCH')

      actions.checkIn++

      if (options.rejectCheckIn) {
        await route.fulfill({
          status: 403,
          json: {
            message: 'You are not assigned to this branch',
          },
        })

        return
      }

      const id = route.request().url()
        .split('/').at(-2)

      const appointment = appointments.find(
        item => item.id === id
      )

      appointment.status = 'CHECKED_IN'
      appointment.checkedInAt =
        new Date().toISOString()

      await route.fulfill({
        status: 200,
        json: {
          message: 'Patient checked in successfully',
          appointment,
        },
      })
    }
  )

  await page.route(
    /\/api\/queue\/appointments\/[^/]+\/no-show$/,
    async route => {
      expect(route.request().method()).toBe('PATCH')

      actions.noShow++

      const id = route.request().url()
        .split('/').at(-2)

      const appointment = appointments.find(
        item => item.id === id
      )

      appointment.status = 'NO_SHOW'

      await route.fulfill({
        status: 200,
        json: {
          message: 'Patient marked as no-show',
          appointment,
        },
      })
    }
  )

  return {
    session,
    secondSession,
    actions,
  }
}

async function setup(page, options = {}) {
  await loginAs(page)

  const fixtures = await mockReceptionQueue(
    page,
    options
  )

  await openAppointments(page)

  await expect(
    patientCard(page, 'Booked Patient')
  ).toBeVisible()

  return fixtures
}

async function confirmCheckIn(page) {
  const dialog = page.getByRole('dialog', {
    name: 'Confirm patient check-in',
    exact: true,
  })

  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', {
    name: 'Confirm check-in',
    exact: true,
  }).click()

  await expect(dialog).toHaveCount(0)
}

async function confirmNoShow(page) {
  const dialog = page.getByRole('dialog', {
    name: 'Confirm patient no-show',
    exact: true,
  })

  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', {
    name: 'Confirm no-show',
    exact: true,
  }).click()

  await expect(dialog).toHaveCount(0)
}

test.describe('Receptionist queue management', () => {
  test('RECQ-01: Receptionist can access the real appointments API',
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

  test('RECQ-02: Session selection filters appointment records',
    async ({ page }) => {
      const { secondSession } = await setup(page)

      const responsePromise = page.waitForResponse(
        response => {
          const url = new URL(response.url())

          return (
            url.pathname.endsWith('/api/appointments') &&
            url.searchParams.get('sessionId') ===
              secondSession.id
          )
        }
      )

      await page.getByLabel('Consultation session')
        .selectOption(secondSession.id)

      const response = await responsePromise

      expect(response.status()).toBe(200)

      await expect(
        page.getByText('No appointments found', {
          exact: true,
        })
      ).toBeVisible()

      await expect(
        patientCard(page, 'Booked Patient')
      ).toHaveCount(0)
    }
  )

  test('RECQ-03: Check-in updates appointment status',
    async ({ page }) => {
      const { actions } = await setup(page)

      const card = patientCard(
        page,
        'Booked Patient'
      )

      await card.getByRole('button', {
        name: 'Check in',
        exact: true,
      }).click()

      await confirmCheckIn(page)

      await expect(card).toContainText(
        'CHECKED IN'
      )

      await expect(
        card.getByRole('button', {
          name: 'Check in',
          exact: true,
        })
      ).toHaveCount(0)

      await expect(
        page.getByRole('status')
      ).toContainText(
        'Patient #001 checked in successfully.'
      )

      expect(actions.checkIn).toBe(1)
    }
  )

  test('RECQ-04: Cancelling confirmation does not check in',
    async ({ page }) => {
      const { actions } = await setup(page)

      const card = patientCard(
        page,
        'Booked Patient'
      )

      await card.getByRole('button', {
        name: 'Check in',
        exact: true,
      }).click()

      await page.getByRole('dialog')
        .getByRole('button', {
          name: 'Cancel',
          exact: true,
        }).click()

      await expect(
        page.getByRole('dialog')
      ).toHaveCount(0)

      await expect(card).toContainText('BOOKED')

      expect(actions.checkIn).toBe(0)
    }
  )

  test('RECQ-05: Checked-in patient can be marked no-show',
    async ({ page }) => {
      const { actions } = await setup(page)

      const card = patientCard(
        page,
        'Waiting Patient'
      )

      await card.getByRole('button', {
        name: 'Mark no-show',
        exact: true,
      }).click()

      await confirmNoShow(page)

      await expect(card).toContainText('NO SHOW')

      expect(actions.noShow).toBe(1)
    }
  )

  test('RECQ-06: Booked patient can be marked no-show',
    async ({ page }) => {
      const { actions } = await setup(page)

      const card = patientCard(
        page,
        'Booked Patient'
      )

      await card.getByRole('button', {
        name: 'Mark no-show',
        exact: true,
      }).click()

      await confirmNoShow(page)

      await expect(card).toContainText('NO SHOW')

      expect(actions.noShow).toBe(1)
    }
  )

  test('RECQ-07: Rejected check-in displays backend error',
    async ({ page }) => {
      const { actions } = await setup(page, {
        rejectCheckIn: true,
      })

      await patientCard(page, 'Booked Patient')
        .getByRole('button', {
          name: 'Check in',
          exact: true,
        }).click()

      const dialog = page.getByRole('dialog')

      await dialog.getByRole('button', {
        name: 'Confirm check-in',
        exact: true,
      }).click()

      await expect(
        dialog.getByRole('alert')
      ).toContainText(
        'You are not assigned to this branch'
      )

      await dialog.getByRole('button', {
        name: 'Cancel',
        exact: true,
      }).click()

      await expect(
        patientCard(page, 'Booked Patient')
      ).toContainText('BOOKED')

      expect(actions.checkIn).toBe(1)
    }
  )

  test('RECQ-08: Invalid queue actions are unavailable',
    async ({ page }) => {
      await setup(page)

      for (const name of [
        'Consulting Patient',
        'Completed Patient',
        'Cancelled Patient',
        'Absent Patient',
      ]) {
        const card = patientCard(page, name)

        await expect(card).toBeVisible()

        await expect(
          card.getByRole('button', {
            name: 'Check in',
            exact: true,
          })
        ).toHaveCount(0)

        await expect(
          card.getByRole('button', {
            name: 'Mark no-show',
            exact: true,
          })
        ).toHaveCount(0)
      }

      await expect(
        page.getByRole('button', {
          name: /call next|complete consultation/i,
        })
      ).toHaveCount(0)
    }
  )

  for (const [index, width] of [
    320, 390, 768, 1440,
  ].entries()) {
    const number = String(index + 9)
      .padStart(2, '0')

    test(`RECQ-${number}: Responsive queue at ${width}px`,
      async ({ page }) => {
        await page.setViewportSize({
          width,
          height: 900,
        })

        await setup(page)

        await expect(
          patientCard(page, 'Booked Patient')
            .getByRole('button', {
              name: 'Check in',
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

  test('RECQ-13: Patient cannot access receptionist queue',
    async ({ page }) => {
      await loginAs(page, 'Patient')

      await page.evaluate(() => {
        window.history.pushState(
          {},
          '',
          '/reception/appointments'
        )

        window.dispatchEvent(
          new PopStateEvent('popstate')
        )
      })

      await expect(page).toHaveURL(/\/dashboard/)

      await expect(
        page.getByRole('heading', {
          name: 'Appointment records',
          exact: true,
        })
      ).toHaveCount(0)
    }
  )
})
