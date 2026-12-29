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

  expect(response.status()).toBe(200)

  await expect(page).toHaveURL(/\/dashboard/)
}

async function openDoctorQueue(page) {
  await page.getByRole('link', {
    name: /open doctor queue/i,
  }).click()

  await expect(page).toHaveURL(/\/doctor\/queue/)
}

function connectionStatus(page) {
  return page.getByTestId('realtime-status')
}

test.describe('Authenticated realtime queue connections', () => {
  test('LIVE-01: Doctor joins an authorized realtime room',
    async ({ page }) => {
      await loginAs(page, 'Doctor')

      await openDoctorQueue(page)

      const selector = page.getByLabel(
        'Consultation session',
        { exact: true }
      )

      await expect(selector).toBeVisible()

      await expect.poll(async () =>
        selector.inputValue()
      ).not.toBe('')

      await expect(
        connectionStatus(page)
      ).toHaveText(
        'Live updates connected',
        { timeout: 15000 }
      )

      await expect(
        page.getByRole('heading', {
          name: 'Current consultation',
          exact: true,
        })
      ).toBeVisible()
    }
  )

  test('LIVE-02: Receptionist joins and leaves a session room',
    async ({ page }) => {
      await loginAs(page, 'Receptionist')

      await page.getByRole('link', {
        name: /manage appointments/i,
      }).click()

      await expect(page).toHaveURL(
        /\/reception\/appointments/
      )

      const selector = page.getByLabel(
        'Consultation session'
      )

      await expect(
        connectionStatus(page)
      ).toHaveText(
        'Select a session for live updates'
      )

      await expect(
        selector.locator('option').nth(1)
      ).toBeAttached()

      await selector.selectOption({ index: 1 })

      await expect(
        connectionStatus(page)
      ).toHaveText(
        'Live updates connected',
        { timeout: 15000 }
      )

      await selector.selectOption('')

      await expect(
        connectionStatus(page)
      ).toHaveText(
        'Select a session for live updates'
      )
    }
  )

  test('LIVE-03: Denied subscription preserves manual refresh',
    async ({ page }) => {
      await loginAs(page, 'Doctor')

      const unavailableId =
        '00000000-0000-4000-8000-000000000099'

      const now = Date.now()

      // Simulate an outdated session list while keeping
      // the actual Socket.IO server and authorization.
      await page.route(
        /\/api\/sessions(?:\?.*)?$/,
        route => route.fulfill({
          status: 200,
          json: {
            sessions: [
              {
                id: unavailableId,
                startsAt: new Date(
                  now - 3600000
                ).toISOString(),
                endsAt: new Date(
                  now + 3600000
                ).toISOString(),
                status: 'OPEN',
                capacity: 10,
                branch: {
                  name: 'Unavailable session',
                },
              },
            ],
          },
        })
      )

      await page.route(
        /\/api\/appointments(?:\?.*)?$/,
        route => route.fulfill({
          status: 200,
          json: {
            appointments: [],
          },
        })
      )

      await openDoctorQueue(page)

      await expect(
        connectionStatus(page)
      ).toHaveText(
        'Live subscription unavailable',
        { timeout: 15000 }
      )

      const refreshButton = page.getByRole(
        'button',
        {
          name: 'Refresh queue',
          exact: true,
        }
      )

      await expect(refreshButton).toBeEnabled()

      const responsePromise = page.waitForResponse(
        response => {
          const url = new URL(response.url())

          return (
            url.pathname.endsWith('/api/appointments') &&
            url.searchParams.get('sessionId') ===
              unavailableId
          )
        }
      )

      await refreshButton.click()

      const response = await responsePromise

      expect(response.status()).toBe(200)

      await expect(
        page.getByText('No active consultation', {
          exact: true,
        })
      ).toBeVisible()
    }
  )
})
