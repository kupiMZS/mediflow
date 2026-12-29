import { test, expect } from '@playwright/test'

const viewports = [
  { name: 'Small mobile', width: 320, height: 568 },
  { name: 'Android', width: 360, height: 800 },
  { name: 'iPhone', width: 390, height: 844 },
  { name: 'Large mobile', width: 410, height: 900 },
  { name: 'Tablet', width: 768, height: 1024 },
  { name: 'Desktop', width: 1440, height: 900 },
]

async function expectNoOverflow(page) {
  await expect.poll(async () => {
    return page.evaluate(() => {
      return document.documentElement.scrollWidth
        - window.innerWidth
    })
  }).toBeLessThanOrEqual(1)
}

for (const viewport of viewports) {
  test(
    `Login page responsive at ${viewport.width}px`,
    async ({ page }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      })

      await page.goto('/login')

      await expect(
        page.locator('input[type="email"]')
      ).toBeVisible()

      await expect(
        page.locator('input[type="password"]')
      ).toBeVisible()

      await page.evaluate(() => document.fonts.ready)

      await expectNoOverflow(page)
    }
  )
}
