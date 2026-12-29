import { test, expect } from '@playwright/test'

test.describe('Public landing page', () => {

  test.use({ reducedMotion: 'reduce' })

  test('renders the public landing page', async ({ page }) => {
    await page.goto('/')

    await expect(page).toHaveURL(/\/$/)

    await expect(
      page.getByRole('heading', { level: 1 })
    ).toContainText('Healthcare')

    await expect(
      page.getByRole('heading', {
        name: 'Everything works together.',
      })
    ).toBeVisible()
  })

  test('navigates from landing page to login', async ({ page }) => {
    await page.goto('/')

    await page.getByRole('link', {
      name: 'Get started',
      exact: true,
    }).first().click()

    await expect(page).toHaveURL(/\/login$/)

    await expect(
      page.getByLabel('Email address')
    ).toBeVisible()

    await expect(
      page.getByLabel('Password', { exact: true })
    ).toBeVisible()
  })

  test('supports returning from login to landing', async ({ page }) => {
    await page.goto('/login')

    await page.getByRole('link', {
      name: 'Back to MediFlow',
    }).click()

    await expect(page).toHaveURL(/\/$/)
  })

  test('switches between all four workspace previews', async ({ page }) => {
    await page.goto('/')

    for (const role of [
      'Patient',
      'Receptionist',
      'Doctor',
      'Administrator',
    ]) {
      await page.getByRole('button', {
        name: role,
        exact: true,
      }).click()

      const image = page.getByRole('img', {
        name: `${role} workspace screenshot`,
      })

      await expect(image).toBeVisible()

      await expect.poll(
        () => image.evaluate(
          (element) => element.complete && element.naturalWidth > 0
        )
      ).toBe(true)
    }
  })

  test('supports mobile navigation', async ({ page }) => {
    await page.setViewportSize({
      width: 390,
      height: 844,
    })

    await page.goto('/')

    await page.getByRole('button', {
      name: 'Open menu',
    }).click()

    await expect(
      page.getByRole('navigation', {
        name: 'Mobile navigation',
      })
    ).toBeVisible()

    await page.getByRole('button', {
      name: 'Close menu',
    }).click()

    await expect(
      page.getByRole('navigation', {
        name: 'Mobile navigation',
      })
    ).toHaveCount(0)
  })

  test('avoids horizontal overflow on mobile', async ({ page }) => {
    await page.setViewportSize({
      width: 375,
      height: 812,
    })

    await page.goto('/')

    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth >
      window.innerWidth
    )

    expect(overflow).toBe(false)
  })

  test('respects reduced motion preferences', async ({ page }) => {
    await page.goto('/')

    await expect(
      page.locator('.mf-intro')
    ).toBeHidden()
  })

})

test('PROD-LANDING-08: displays current verification statistics',
  async ({ page }) => {
    await page.goto('/')

    await expect(
      page.getByRole('heading', { level: 1 })
    ).toContainText('Healthcare')

    await expect(
      page.getByText('403', { exact: true }).first()
    ).toBeVisible()

    await expect(
      page.getByText('463', { exact: true }).first()
    ).toBeVisible()

    await expect(
      page.getByText(
        '403 regression tests + 60 previously verified checks. Verified baseline: 29 December 2026.',
        { exact: true }
      )
    ).toBeVisible()
  }
)

test('PROD-LANDING-09: direct login route survives reload',
  async ({ page }) => {
    const response = await page.goto('/login')

    expect(response.status()).toBe(200)

    await expect(
      page.getByLabel('Email address')
    ).toBeVisible()

    await page.reload()

    await expect(
      page.getByLabel('Email address')
    ).toBeVisible()

    await expect(page).toHaveURL(/\/login$/)
  }
)

test('PROD-LANDING-10: production backend and database are healthy',
  async ({ request }) => {
    const response = await request.get(
      'https://mediflow-6aqj.onrender.com/api/health',
      { timeout: 90000 }
    )

    expect(response.status()).toBe(200)

    expect(await response.json()).toMatchObject({
      status: 'ok',
      database: 'connected',
    })
  }
)
