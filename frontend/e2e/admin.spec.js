import { test, expect } from '@playwright/test'

async function login(page, role = 'admin') {
  const accounts = {
    admin: {
      email: 'admin@mediflow.demo',
      password: 'DemoAdmin123!',
    },
    patient: {
      email: 'patient@mediflow.demo',
      password: 'DemoPatient123!',
    },
  }

  const account = accounts[role]

  await page.goto('/login')

  await page.getByLabel('Email address')
    .fill(account.email)

  await page.getByLabel('Password', { exact: true })
    .fill(account.password)

  const responsePromise = page.waitForResponse(
    response =>
      response.url().includes('/api/auth/login') &&
      response.request().method() === 'POST'
  )

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click()

  const response = await responsePromise

  expect(
    response.status(),
    `Login API returned HTTP ${response.status()}`
  ).toBe(200)

  await expect(page).toHaveURL(/\/dashboard/)
}

async function openAdminSessions(page) {
  await login(page)

  const responsePromise = page.waitForResponse(
    response =>
      response.url().includes('/api/sessions') &&
      response.request().method() === 'GET'
  )

  await page.getByRole('link', {
    name: /manage sessions/i,
  }).click()

  const response = await responsePromise

  expect(response.status()).toBe(200)

  await expect(page).toHaveURL(/\/admin\/sessions/)

  await expect(
    page.getByRole('heading', {
      name: 'Session directory',
      exact: true,
    })
  ).toBeVisible()

  await expect(
    page.getByRole('button', {
      name: 'Create session',
      exact: true,
    })
  ).toBeEnabled()
}

async function expectNoOverflow(page) {
  await page.evaluate(() => document.fonts.ready)

  await expect.poll(async () => {
    return page.evaluate(() =>
      document.documentElement.scrollWidth -
      window.innerWidth
    )
  }).toBeLessThanOrEqual(1)
}

async function openCreateModal(page) {
  await page.getByRole('button', {
    name: 'Create session',
    exact: true,
  }).click()

  const dialog = page.getByRole('dialog', {
    name: 'Create consultation session',
  })

  await expect(dialog).toBeVisible()

  return dialog
}

test.describe('Admin session management', () => {

  test('ADM-01: Admin can access session management',
    async ({ page }) => {
      await openAdminSessions(page)

      await expect(
        page.getByRole('heading', {
          name: 'Consultation sessions',
          exact: true,
        })
      ).toBeVisible()
    }
  )

  test('ADM-02: Session statistics are displayed',
    async ({ page }) => {
      await openAdminSessions(page)

      const statistics = page.getByRole('region', {
        name: 'Session statistics',
      })

      for (const label of [
        'Total sessions',
        'Open sessions',
        'Total capacity',
        'Available slots',
      ]) {
        await expect(
          statistics.getByText(label, { exact: true })
        ).toBeVisible()
      }
    }
  )

  test('ADM-03: Branch filtering works',
    async ({ page }) => {
      await openAdminSessions(page)

      await page.getByLabel('Filter by branch')
        .selectOption({ label: 'Dhaka Branch' })

      const cards = page.locator('article')
        .filter({
          has: page.getByRole('progressbar'),
        })

      await expect(cards.first()).toBeVisible()

      for (const card of await cards.all()) {
        await expect(
          card.getByText('Dhaka Branch', { exact: true })
        ).toBeVisible()

        await expect(
          card.getByText('Mymensingh Branch', { exact: true })
        ).toHaveCount(0)
      }
    }
  )

  test('ADM-04: Doctor filtering works',
    async ({ page }) => {
      await openAdminSessions(page)

      await page.getByLabel('Filter by doctor')
        .selectOption({ label: 'Dr. Ahmed Rahman' })

      const cards = page.locator('article')
        .filter({
          has: page.getByRole('progressbar'),
        })

      await expect(cards.first()).toBeVisible()

      for (const card of await cards.all()) {
        await expect(
          card.getByRole('heading', {
            name: 'Dr. Ahmed Rahman',
            exact: true,
          })
        ).toBeVisible()
      }
    }
  )

  test('ADM-05: Status filtering and reset work',
    async ({ page }) => {
      await openAdminSessions(page)

      const filter = page.getByLabel('Filter by status')

      await filter.selectOption('OPEN')

      const cards = page.locator('article')
        .filter({
          has: page.getByRole('progressbar'),
        })

      await expect(cards.first()).toBeVisible()

      for (const card of await cards.all()) {
        await expect(
          card.getByText('OPEN', { exact: true })
        ).toBeVisible()
      }

      await page.getByRole('button', {
        name: 'Clear filters',
        exact: true,
      }).click()

      await expect(filter).toHaveValue('')
    }
  )

  test('ADM-06: Session creation modal opens',
    async ({ page }) => {
      await openAdminSessions(page)

      const dialog = await openCreateModal(page)

      await expect(
        dialog.getByLabel('Branch', { exact: true })
      ).toBeVisible()

      await expect(
        dialog.getByLabel('Doctor', { exact: true })
      ).toBeVisible()

      await expect(
        dialog.getByLabel('Start date and time')
      ).toBeVisible()

      await expect(
        dialog.getByLabel('End date and time')
      ).toBeVisible()

      await expect(
        dialog.getByLabel('Appointment capacity')
      ).toHaveValue('20')

      await dialog.getByRole('button', {
        name: 'Close dialog',
      }).click()

      await expect(dialog).toHaveCount(0)
    }
  )

  test('ADM-07: Invalid schedule is rejected',
    async ({ page }) => {
      await openAdminSessions(page)

      const dialog = await openCreateModal(page)

      await dialog.getByLabel('Branch', { exact: true })
        .selectOption({ index: 1 })

      await dialog.getByLabel('Doctor', { exact: true })
        .selectOption({ index: 1 })

      const futureDate = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
      ).toISOString().slice(0, 10)

      await dialog.getByLabel('Start date and time')
        .fill(`${futureDate}T14:00`)

      await dialog.getByLabel('End date and time')
        .fill(`${futureDate}T12:00`)

      await dialog.getByRole('button', {
        name: 'Confirm session',
      }).click()

      await expect(
        dialog.getByRole('alert')
      ).toContainText(
        'End time must be after start time.'
      )
    }
  )

  for (const [id, width] of [
    ['08', 320],
    ['09', 390],
    ['10', 768],
    ['11', 1440],
  ]) {
    test(`ADM-${id}: Responsive layout at ${width}px`,
      async ({ page }) => {
        await page.setViewportSize({
          width,
          height: 844,
        })

        await openAdminSessions(page)

        await expectNoOverflow(page)

        const dialog = await openCreateModal(page)

        const bounds = await dialog.boundingBox()

        expect(bounds).not.toBeNull()
        expect(bounds.x).toBeGreaterThanOrEqual(-1)

        expect(
          bounds.x + bounds.width
        ).toBeLessThanOrEqual(width + 1)

        expect(bounds.y).toBeGreaterThanOrEqual(-1)

        expect(
          bounds.y + bounds.height
        ).toBeLessThanOrEqual(845)

        await expectNoOverflow(page)

        await dialog.getByRole('button', {
          name: 'Confirm session',
        }).scrollIntoViewIfNeeded()

        await expect(
          dialog.getByRole('button', {
            name: 'Confirm session',
          })
        ).toBeInViewport()
      }
    )
  }

  test('ADM-12: Patient cannot access admin portal',
    async ({ page }) => {
      await login(page, 'patient')

      // Auth is currently stored in React memory.
      // Change the SPA route without reloading the page.
      await page.evaluate(() => {
        window.history.pushState(
          {},
          '',
          '/admin/sessions'
        )

        window.dispatchEvent(
          new PopStateEvent('popstate')
        )
      })

      await expect(page).toHaveURL(/\/dashboard/)

      await expect(
        page.getByRole('heading', {
          name: 'Consultation sessions',
          exact: true,
        })
      ).toHaveCount(0)
    }
  )

})
