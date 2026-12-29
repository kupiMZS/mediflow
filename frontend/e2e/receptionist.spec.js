import { test, expect } from '@playwright/test'

async function loginAsReceptionist(page) {
  await page.goto('/login')

  await page.locator('input[type="email"]')
    .fill('reception@mediflow.demo')

  await page.locator('input[type="password"]')
    .fill('DemoReception123!')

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

  await expect(page).toHaveURL(/dashboard/)
}

async function openPatientManagement(page) {
  const link = page.getByRole('link', {
    name: /patient management/i,
  }).filter({ visible: true }).first()

  const menu = page.locator('header button')
    .filter({
      has: page.locator('svg.lucide-menu'),
      visible: true,
    })
    .first()

  await expect.poll(async () => {
    return (await link.isVisible())
      || (await menu.isVisible())
  }, {
    message: 'Wait for portal navigation to render',
    timeout: 10000,
  }).toBe(true)

  if (!(await link.isVisible())) {
    await expect(menu).toBeVisible()
    await menu.click()
  }

  await expect(link).toBeVisible()
  await link.click()

  await expect(
    page.getByRole('heading', {
      name: 'Patient directory',
      exact: true,
    })
  ).toBeVisible()
}

async function expectNoOverflow(page) {
  await expect.poll(async () => {
    return page.evaluate(() => {
      return document.documentElement.scrollWidth
        - window.innerWidth
    })
  }).toBeLessThanOrEqual(1)
}

test.describe('Receptionist portal', () => {

  test('Receptionist can log in', async ({ page }) => {
    await loginAsReceptionist(page)
  })

  test('Patient directory loads without validation error',
    async ({ page }) => {
      await loginAsReceptionist(page)
      await openPatientManagement(page)

      await expect(
        page.getByText('Dhaka Branch', { exact: true })
          .first()
      ).toBeVisible()

      await expect(
        page.getByText('Validation failed', { exact: true })
      ).toHaveCount(0)
    }
  )

  test('Receptionist can search existing patients',
    async ({ page }) => {
      await loginAsReceptionist(page)
      await openPatientManagement(page)

      await page.getByPlaceholder(
        /search patient name or phone/i
      ).fill('Rahim')

      await page.getByRole('button', {
        name: 'Search',
        exact: true,
      }).click()

      await expect(
        page.getByText('Rahim Hasan', { exact: true })
          .first()
      ).toBeVisible()
    }
  )

  for (const width of [320, 360, 390, 410, 768, 1440]) {
    test(
      `Patient management responsive at ${width}px`,
      async ({ page }) => {
        await page.setViewportSize({
          width,
          height: 844,
        })

        await loginAsReceptionist(page)
        await openPatientManagement(page)

        await page.evaluate(() => document.fonts.ready)

        await expectNoOverflow(page)
      }
    )
  }

  test('Registration modal opens on mobile',
    async ({ page }) => {
      await page.setViewportSize({
        width: 360,
        height: 800,
      })

      await loginAsReceptionist(page)
      await openPatientManagement(page)

      await page.getByRole('button', {
        name: 'Register patient',
        exact: true,
      }).click()

      await expect(
        page.getByRole('heading', {
          name: 'Register new patient',
        })
      ).toBeVisible()

      await expect(
        page.getByPlaceholder('Enter patient name')
      ).toBeVisible()

      await expectNoOverflow(page)
    }
  )

  test('Booking modal opens on mobile',
    async ({ page }) => {
      await page.setViewportSize({
        width: 390,
        height: 844,
      })

      await loginAsReceptionist(page)
      await openPatientManagement(page)

      await page.getByPlaceholder(
        /search patient name or phone/i
      ).fill('Rahim')

      await page.getByRole('button', {
        name: 'Search',
        exact: true,
      }).click()

      await expect(
        page.getByText('Rahim Hasan', { exact: true })
          .first()
      ).toBeVisible()

      await page.getByRole('button', {
        name: 'Book appointment',
        exact: true,
      }).first().click()

      await expect(
        page.getByRole('heading', {
          name: 'Book patient appointment',
        })
      ).toBeVisible()

      await expect(
        page.getByRole('button', {
          name: 'Confirm appointment',
        })
      ).toBeVisible()

      await expectNoOverflow(page)
    }
  )

  test('Receptionist can sign out', async ({ page }) => {
    await loginAsReceptionist(page)

    const signOut = page.getByRole('button', {
      name: /sign out|logout/i,
    }).first()

    await signOut.click()

    await expect(page).toHaveURL(/\/login/)
  })
})
