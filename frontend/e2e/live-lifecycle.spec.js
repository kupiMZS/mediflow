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

  return JSON.parse(output.trim().split('\n').at(-1))
}

async function login(page, account) {
  await page.goto(`${FRONTEND_URL}/login`)

  await page.locator('input[type="email"]')
    .fill(account.email)

  await page.locator('input[type="password"]')
    .fill(account.password)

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

  await expect(page).toHaveURL(/\/dashboard/)

  const data = await response.json()

  return data.token
}

async function bookAppointment(page, token, sessionId) {
  const response = await page.request.post(
    `${API_URL}/appointments`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      data: {
        sessionId,
      },
    }
  )

  expect(
    response.status(),
    `Booking API returned ${response.status()}`
  ).toBe(201)

  const data = await response.json()

  expect(data.appointment.status).toBe('BOOKED')

  return data.appointment
}

function observeSocketEvents(page, sessionId) {
  const events = []
  let websocketReady = false

  page.on('websocket', socket => {
    if (!socket.url().includes('/socket.io/')) {
      return
    }

    socket.on('framesent', ({ payload }) => {
      const frame = String(payload)

      if (
        frame === '5' ||
        frame.includes('"queue:subscribe"')
      ) {
        websocketReady = true
      }
    })

    socket.on('framereceived', ({ payload }) => {
      const frame = String(payload)
      const start = frame.indexOf('["queue:updated"')

      if (start === -1) return

      websocketReady = true

      try {
        const [, event] = JSON.parse(
          frame.slice(start)
        )

        if (event.sessionId === sessionId) {
          events.push(event)
        }
      } catch {
        // Ignore non-event transport frames.
      }
    })
  })

  return {
    events,
    ready: () => websocketReady,
  }
}

async function expectSocketEvent(observer, previousCount) {
  await expect.poll(
    () => observer.events.length,
    {
      timeout: 10000,
      message: 'Wait for a genuine queue:updated WebSocket event',
    }
  ).toBeGreaterThan(previousCount)

  const event = observer.events[previousCount]

  expect(Object.keys(event).sort()).toEqual([
    'sessionId',
    'updatedAt',
  ])

  expect(
    Number.isFinite(Date.parse(event.updatedAt))
  ).toBe(true)
}

async function expectLive(page) {
  await expect(
    page.getByTestId('realtime-status')
  ).toHaveText(
    'Live updates connected',
    { timeout: 15000 }
  )
}

async function openPatientQueue(page) {
  await page.getByRole('link', {
    name: /my appointments/i,
  }).click()

  await page.getByRole('button', {
    name: 'Track queue',
    exact: true,
  }).click()

  const tracker = page.getByRole('region', {
    name: 'Queue tracker',
    exact: true,
  })

  await expect(
    tracker.getByText('Your appointment serial', {
      exact: true,
    })
  ).toBeVisible()

  await expectLive(page)

  return tracker
}

async function confirmMutation({
  page,
  method,
  endpoint,
  dialogName,
  buttonName,
}) {
  const dialog = page.getByRole('dialog', {
    name: dialogName,
    exact: true,
  })

  await expect(dialog).toBeVisible()

  const responsePromise = page.waitForResponse(
    response =>
      response.url().endsWith(endpoint) &&
      response.request().method() === method
  )

  await dialog.getByRole('button', {
    name: buttonName,
    exact: true,
  }).click()

  const response = await responsePromise

  expect(
    response.status(),
    `${method} ${endpoint} returned ${response.status()}`
  ).toBe(200)

  await expect(dialog).toHaveCount(0)

  return response.json()
}

test.describe('Database-backed realtime lifecycle', () => {
  test('LIFE-01: Three users complete a live consultation lifecycle',
    async ({ browser }) => {
      test.setTimeout(90000)

      const runId = randomUUID()

      const contexts = []

      try {
        const data = fixture('create', runId)

        for (let index = 0; index < 3; index++) {
          contexts.push(
            await browser.newContext({
              baseURL: FRONTEND_URL,
            })
          )
        }

        const patientPage =
          await contexts[0].newPage()

        const receptionPage =
          await contexts[1].newPage()

        const doctorPage =
          await contexts[2].newPage()

        const patientObserver = observeSocketEvents(
          patientPage,
          data.sessionId
        )

        const receptionObserver = observeSocketEvents(
          receptionPage,
          data.sessionId
        )

        const doctorObserver = observeSocketEvents(
          doctorPage,
          data.sessionId
        )

        // Step 1: Authenticate three independent users.
        const patientToken = await login(
          patientPage,
          data.accounts.patient
        )

        await login(
          receptionPage,
          data.accounts.reception
        )

        await login(
          doctorPage,
          data.accounts.doctor
        )

        // Step 2: Perform a genuine patient booking.
        const appointment = await bookAppointment(
          patientPage,
          patientToken,
          data.sessionId
        )

        expect(appointment.serial).toBe(1)

        console.log(
          '[SQA] Real patient booking created'
        )

        // Make the scheduled session eligible for Call Next.
        fixture('activate', runId)

        // Step 3: Open all three authorized session views.
        const tracker = await openPatientQueue(
          patientPage
        )

        await expect(tracker).toContainText(
          'Please check in with reception'
        )

        await receptionPage.getByRole('link', {
          name: /manage appointments/i,
        }).click()

        await receptionPage.getByLabel(
          'Consultation session'
        ).selectOption(data.sessionId)

        await expectLive(receptionPage)

        await doctorPage.getByRole('link', {
          name: /open doctor queue/i,
        }).click()

        await expect(
          doctorPage.getByLabel(
            'Consultation session'
          )
        ).toHaveValue(data.sessionId)

        await expectLive(doctorPage)

        for (const observer of [
          patientObserver,
          receptionObserver,
          doctorObserver,
        ]) {
          await expect.poll(
            observer.ready,
            { timeout: 15000 }
          ).toBe(true)
        }

        const patientCard =
          receptionPage.locator('article').filter({
            has: receptionPage.getByRole('heading', {
              name: 'SQA Live Patient',
              exact: true,
            }),
          })

        const consultation =
          doctorPage.locator('section').filter({
            has: doctorPage.getByRole('heading', {
              name: 'Current consultation',
              exact: true,
            }),
          })

        const waiting =
          doctorPage.locator('section').filter({
            has: doctorPage.getByRole('heading', {
              name: 'Waiting patients',
              exact: true,
            }),
          })

        // Step 4: Receptionist checks the patient in.
        const patientEventsBeforeCheckIn =
          patientObserver.events.length

        const doctorEventsBeforeCheckIn =
          doctorObserver.events.length

        await patientCard.getByRole('button', {
          name: 'Check in',
          exact: true,
        }).click()

        await confirmMutation({
          page: receptionPage,
          method: 'PATCH',
          endpoint:
            `/appointments/${appointment.id}/check-in`,
          dialogName: 'Confirm patient check-in',
          buttonName: 'Confirm check-in',
        })

        await expectSocketEvent(
          patientObserver,
          patientEventsBeforeCheckIn
        )

        await expectSocketEvent(
          doctorObserver,
          doctorEventsBeforeCheckIn
        )

        await expect(tracker).toContainText(
          'You are next in the waiting queue'
        )

        await expect(waiting).toContainText(
          'SQA Live Patient'
        )

        await expect(patientCard).toContainText(
          'CHECKED IN'
        )

        console.log(
          '[SQA] Check-in reached patient and doctor automatically'
        )

        // Step 5: Doctor calls the next patient.
        const patientEventsBeforeCall =
          patientObserver.events.length

        const receptionEventsBeforeCall =
          receptionObserver.events.length

        await doctorPage.getByRole('button', {
          name: 'Call next patient',
          exact: true,
        }).click()

        await confirmMutation({
          page: doctorPage,
          method: 'POST',
          endpoint:
            `/sessions/${data.sessionId}/call-next`,
          dialogName: 'Call next patient',
          buttonName: 'Confirm',
        })

        await expectSocketEvent(
          patientObserver,
          patientEventsBeforeCall
        )

        await expectSocketEvent(
          receptionObserver,
          receptionEventsBeforeCall
        )

        await expect(consultation).toContainText(
          'SQA Live Patient'
        )

        await expect(tracker).toContainText(
          'Your consultation is in progress.'
        )

        await expect(patientCard).toContainText(
          'IN CONSULTATION'
        )

        console.log(
          '[SQA] Call Next reached patient and receptionist automatically'
        )

        // Step 6: Doctor completes the consultation.
        const patientEventsBeforeComplete =
          patientObserver.events.length

        const receptionEventsBeforeComplete =
          receptionObserver.events.length

        await consultation.getByRole('button', {
          name: 'Complete consultation',
          exact: true,
        }).click()

        await confirmMutation({
          page: doctorPage,
          method: 'PATCH',
          endpoint:
            `/appointments/${appointment.id}/complete`,
          dialogName: 'Complete consultation',
          buttonName: 'Confirm',
        })

        await expectSocketEvent(
          patientObserver,
          patientEventsBeforeComplete
        )

        await expectSocketEvent(
          receptionObserver,
          receptionEventsBeforeComplete
        )

        await expect(tracker).toContainText(
          'Your consultation has been completed.'
        )

        await expect(patientCard).toContainText(
          'COMPLETED'
        )

        await expect(consultation).toContainText(
          'No active consultation'
        )

        console.log(
          '[SQA] Completion reached patient and receptionist automatically'
        )

        // Step 7: Independently verify PostgreSQL.
        const stored = fixture('verify', runId)

        expect(stored.appointments).toHaveLength(1)

        const record = stored.appointments[0]

        expect(record.id).toBe(appointment.id)
        expect(record.patientId).toBe(data.patientId)
        expect(record.serial).toBe(1)
        expect(record.status).toBe('COMPLETED')

        expect(record.checkedInAt).toBeTruthy()
        expect(record.calledAt).toBeTruthy()
        expect(record.completedAt).toBeTruthy()

        expect(Date.parse(record.checkedInAt))
          .toBeLessThanOrEqual(
            Date.parse(record.calledAt)
          )

        expect(Date.parse(record.calledAt))
          .toBeLessThanOrEqual(
            Date.parse(record.completedAt)
          )

        expect(stored.nextSerial).toBe(2)

        console.log(
          '[SQA] Final PostgreSQL state verified'
        )
      } finally {
        try {
          await Promise.allSettled(
            contexts.map(context => context.close())
          )
        } finally {
          fixture('cleanup', runId)

          console.log(
            '[SQA] Lifecycle fixtures cleaned up'
          )
        }
      }
    }
  )
})

test('LIFE-02: Patient reconnects and recovers a missed queue update',
  async ({ browser }) => {
    test.setTimeout(90000)

    const runId = randomUUID()
    const contexts = []

    try {
      const data = fixture('create', runId)

      contexts.push(
        await browser.newContext({
          baseURL: FRONTEND_URL,
        })
      )

      contexts.push(
        await browser.newContext({
          baseURL: FRONTEND_URL,
        })
      )

      const patientPage = await contexts[0].newPage()
      const receptionPage = await contexts[1].newPage()

      let socketNetworkBlocked = false

      const connections = []

      const queueTransportIds = new Set()

      // Interrupt Socket.IO HTTP polling while retaining
      // normal REST API connectivity.
      await patientPage.route(
        /\/socket\.io\//,
        route => {
          if (socketNetworkBlocked) {
            return route.abort()
          }

          const request = route.request()

          if (
            request.method() === 'POST' &&
            request.postData()?.includes('"queue:subscribe"')
          ) {
            const sid = new URL(
              request.url()
            ).searchParams.get('sid')

            if (sid) {
              queueTransportIds.add(sid)
            }
          }

          return route.continue()
        }
      )

      // Proxy the actual WebSocket connection so we can
      // deliberately interrupt and restore its transport.
      await patientPage.routeWebSocket(
        /\/socket\.io\//,
        client => {
          if (socketNetworkBlocked) {
            client.close({
              code: 1001,
              reason: 'SQA transport unavailable',
            })

            return
          }

          const server = client.connectToServer()

          const connection = {
            client,
            server,
            sid: new URL(
              client.url()
            ).searchParams.get('sid'),
            upgraded: false,
            queueSubscription: false,
          }

          connections.push(connection)

          client.onMessage(message => {
            const frame = String(message)

            if (frame === '5') {
              connection.upgraded = true
            }

            if (
              frame.includes('"queue:subscribe"')
            ) {
              connection.queueSubscription = true

              if (connection.sid) {
                queueTransportIds.add(connection.sid)
              }
            }

            server.send(message)
          })

          server.onMessage(message => {
            client.send(message)
          })
        }
      )

      const patientToken = await login(
        patientPage,
        data.accounts.patient
      )

      const receptionToken = await login(
        receptionPage,
        data.accounts.reception
      )

      const appointment = await bookAppointment(
        patientPage,
        patientToken,
        data.sessionId
      )

      fixture('activate', runId)

      const tracker = await openPatientQueue(
        patientPage
      )

      await expect(tracker).toContainText(
        'Please check in with reception'
      )

      await expect.poll(() =>
        connections.some(connection =>
          connection.upgraded &&
          (
            connection.queueSubscription ||
            queueTransportIds.has(connection.sid)
          )
        ),
        {
          timeout: 15000,
          message:
            'Wait for the actual queue WebSocket upgrade',
        }
      ).toBe(true)

      console.log(
        '[SQA] Queue WebSocket identified independently of notification socket'
      )

      // Disconnect the patient's active socket.
      socketNetworkBlocked = true

      for (const connection of connections) {
        await connection.client.close({
          code: 1001,
          reason: 'SQA temporary transport interruption',
        })
      }

      await expect(
        patientPage.getByTestId('realtime-status')
      ).toHaveText(
        /Offline|unavailable/,
        { timeout: 15000 }
      )

      console.log(
        '[SQA] Patient realtime connection interrupted'
      )

      // This operation is committed while the patient
      // cannot receive the realtime notification.
      const checkIn = await receptionPage.request.patch(
        `${API_URL}/queue/appointments/${appointment.id}/check-in`,
        {
          headers: {
            Authorization: `Bearer ${receptionToken}`,
          },
        }
      )

      expect(checkIn.status()).toBe(200)

      const checkedIn = await checkIn.json()

      expect(
        checkedIn.appointment.status
      ).toBe('CHECKED_IN')

      await expect(tracker).toContainText(
        'Please check in with reception'
      )

      console.log(
        '[SQA] Check-in committed during socket interruption'
      )

      // Restore the real network transport without
      // refreshing the page or clicking Refresh queue.
      const connectionCount = connections.length

      socketNetworkBlocked = false

      await expectLive(patientPage)

      await expect.poll(
        () => connections.length,
        { timeout: 15000 }
      ).toBeGreaterThan(connectionCount)

      await expect(tracker).toContainText(
        'You are next in the waiting queue'
      )

      const stored = fixture('verify', runId)

      expect(stored.appointments).toHaveLength(1)

      expect(
        stored.appointments[0].status
      ).toBe('CHECKED_IN')

      console.log(
        '[SQA] Reconnection and automatic missed-update recovery verified'
      )
    } finally {
      try {
        await Promise.allSettled(
          contexts.map(context => context.close())
        )
      } finally {
        fixture('cleanup', runId)

        console.log(
          '[SQA] Reconnection fixtures cleaned up'
        )
      }
    }
  }
)
