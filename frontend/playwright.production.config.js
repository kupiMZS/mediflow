import { defineConfig, devices } from '@playwright/test'
import process from 'node:process'

if (process.env.CONFIRM_PRODUCTION_TEST !== 'mediflow') {
  throw new Error(
    'Production testing requires CONFIRM_PRODUCTION_TEST=mediflow'
  )
}

export default defineConfig({
  testDir: './e2e-production',

  fullyParallel: false,
  workers: 1,
  retries: 0,

  timeout: 120000,

  expect: {
    timeout: 20000,
  },

  reporter: 'list',

  use: {
    baseURL: 'https://mediflow-sandy-eta.vercel.app',
    headless: true,
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    actionTimeout: 20000,
    navigationTimeout: 90000,
  },

  projects: [
    {
      name: 'production-chromium',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],

  outputDir: '/tmp/mediflow-production-test-results',
})
