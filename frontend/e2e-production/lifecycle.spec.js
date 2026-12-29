import { test, expect } from '@playwright/test'
import {
  getProductionAccount,
} from './credentials.js'
import { setTimeout as delay } from 'node:timers/promises'

const FRONTEND_URL = 'https://mediflow-sandy-eta.vercel.app'
const API_URL = 'https://mediflow-6aqj.onrender.com/api'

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

  console.log(
    `[PROD AUTH] ${account.email}: HTTP ${response.status()}`
  )

  expect(
    response.status(),
    `Authentication failed for ${account.email}`
  ).toBe(200)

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

function observeSocketEvents(page) {
  let sessionId = null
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
    setSessionId: (id) => {
      sessionId = id
      events.length = 0
    },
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


function account(role) {
  const accounts = {
    ADMIN: {
      email: 'admin@mediflow.demo',
      role: 'ADMIN',
    },
    PATIENT: {
      email: 'patient@mediflow.demo',
      role: 'PATIENT',
    },
    RECEPTION: {
      email: 'reception@mediflow.demo',
      role: 'RECEPTIONIST',
    },
    DOCTOR: {
      email: 'doctor@mediflow.demo',
      role: 'DOCTOR',
    },
  }

  const selected = accounts[role]

  if (!selected) {
    throw new Error(`Unknown production role: ${role}`)
  }

  return getProductionAccount(
    selected.email,
    selected.role
  )
}

async function api(page, token, endpoint, options = {}) {
  const response = await page.request.fetch(
    `${API_URL}${endpoint}`,
    {
      method: options.method || 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      ...(options.data ? { data: options.data } : {}),
      timeout: 30000,
    }
  )

  expect(
    response.status(),
    `${options.method || 'GET'} ${endpoint}`
  ).toBe(options.expectedStatus || 200)

  return response.json()
}



test('PROD-LIFE-01: Complete production consultation lifecycle',
  async ({ browser }) => {
    test.setTimeout(300000)

    const contexts = []

    try {
      // 1. Warm up the real production backend.

      const health = await fetch(`${API_URL}/health`, {
        signal: AbortSignal.timeout(90000),
      })

      expect(health.status).toBe(200)

      expect(await health.json()).toMatchObject({
        status: 'ok',
        database: 'connected',
      })

      console.log('[PROD] Backend and database healthy')

      // 2. Create four isolated browser contexts.

      for (let i = 0; i < 4; i++) {
        contexts.push(
          await browser.newContext({
            baseURL: FRONTEND_URL,
          })
        )
      }

      const adminPage = await contexts[0].newPage()
      const patientPage = await contexts[1].newPage()
      const receptionPage = await contexts[2].newPage()
      const doctorPage = await contexts[3].newPage()

      // Observe WebSocket connections before authentication.
      const patientObserver = observeSocketEvents(patientPage)
      const receptionObserver = observeSocketEvents(receptionPage)
      const doctorObserver = observeSocketEvents(doctorPage)

      // Validate all credentials exist before authentication.

      const accounts = {
        admin: account('ADMIN'),
        patient: account('PATIENT'),
        reception: account('RECEPTION'),
        doctor: account('DOCTOR'),
      }

      const adminToken = await login(
        adminPage, accounts.admin
      )

      const patientToken = await login(
        patientPage, accounts.patient
      )

      const receptionToken = await login(
        receptionPage, accounts.reception
      )

      const doctorToken = await login(
        doctorPage, accounts.doctor
      )

      console.log('[PROD] Four production roles authenticated')

      // 3. Discover authorized branches and doctor identity.

      const { branches } = await api(
        receptionPage,
        receptionToken,
        '/branches'
      )

      expect(branches.length).toBeGreaterThan(0)

      const branch = branches.find(
        item => item.name === 'Dhaka Branch'
      ) || branches[0]

      const { sessions: doctorSessions } = await api(
        doctorPage,
        doctorToken,
        '/sessions'
      )

      expect(
        doctorSessions.length,
        'Doctor must have an existing session to identify profile'
      ).toBeGreaterThan(0)

      const doctorId = doctorSessions[0].doctorId

      const { sessions: existingSessions } = await api(
        adminPage,
        adminToken,
        `/sessions?doctorId=${encodeURIComponent(doctorId)}`
      )

      // Prevent ambiguous patient queue selection.

      const { appointments: previousAppointments } = await api(
        patientPage,
        patientToken,
        '/appointments'
      )

      const activeAppointments = previousAppointments.filter(
        item => [
          'BOOKED',
          'CHECKED_IN',
          'IN_CONSULTATION',
        ].includes(item.status)
      )

      expect(
        activeAppointments.length,
        'Demo patient must not have another active appointment'
      ).toBe(0)

      // 4. Select a safe production demonstration session.

      const now = Date.now()

      let session = existingSessions.find(item =>
        item.id.startsWith('demo-session-') &&
        item.doctorId === doctorId &&
        item.branchId === branch.id &&
        item.status === 'OPEN' &&
        item.booked === 0 &&
        item.available > 0 &&
        item.nextSerial === 1 &&
        Date.parse(item.startsAt) <= now &&
        Date.parse(item.endsAt) > now + 5 * 60000
      )

      let sessionCreated = false

      if (session) {
        console.log(
          `[PROD] Reusing empty demo session: ${session.id}`
        )
      } else {
        const startsAt = new Date(Date.now() + 60000)

        const endsAt = new Date(
          startsAt.getTime() + 10 * 60000
        )

        const overlaps = existingSessions.some(item =>
          item.status !== 'CANCELLED' &&
          Date.parse(item.startsAt) < endsAt.getTime() &&
          Date.parse(item.endsAt) > startsAt.getTime()
        )

        expect(
          overlaps,
          'No safe immediate session available'
        ).toBe(false)

        const result = await api(
          adminPage,
          adminToken,
          '/sessions',
          {
            method: 'POST',
            expectedStatus: 201,
            data: {
              doctorId,
              branchId: branch.id,
              startsAt: startsAt.toISOString(),
              endsAt: endsAt.toISOString(),
              capacity: 1,
            },
          }
        )

        session = result.session
        sessionCreated = true

        expect(session.id).toBeTruthy()
        expect(session.capacity).toBe(1)

        console.log(
          `[PROD] Session created: ${session.id}`
        )
      }

      const startsAt = new Date(session.startsAt)

      expect(session.booked).toBe(0)

      // 5. Assign the selected session to existing observers.

      patientObserver.setSessionId(session.id)
      receptionObserver.setSessionId(session.id)
      doctorObserver.setSessionId(session.id)

      // 6. Create a real appointment using the patient API.

      const appointment = await bookAppointment(
        patientPage,
        patientToken,
        session.id
      )

      expect(appointment.serial).toBe(1)

      console.log(
        `[PROD] Appointment booked: ${appointment.id}`
      )

      // Wait for the legitimate session start time.

      const wait = Math.max(
        0,
        startsAt.getTime() - Date.now() + 2000
      )

      if (wait > 0) {
        console.log(
          `[PROD] Waiting ${Math.ceil(wait / 1000)} seconds`
        )

        await delay(wait)
      }

      // 7. Open the patient queue.

      const tracker = await openPatientQueue(patientPage)

      await expect(tracker).toContainText(
        'Please check in with reception'
      )

      // 8. Open receptionist and doctor session views.

      await receptionPage.getByRole('link', {
        name: /manage appointments/i,
      }).click()

      await receptionPage.getByLabel(
        'Consultation session'
      ).selectOption(session.id)

      await expectLive(receptionPage)

      await doctorPage.getByRole('link', {
        name: /open doctor queue/i,
      }).click()

      await doctorPage.getByLabel(
        'Consultation session'
      ).selectOption(session.id)

      await expectLive(doctorPage)

      for (const observer of [
        patientObserver,
        receptionObserver,
        doctorObserver,
      ]) {
        await expect.poll(
          observer.ready,
          { timeout: 20000 }
        ).toBe(true)
      }

      console.log('[PROD] Three live queue connections ready')

      // The selected demonstration session was initially empty.

      const patientCard = receptionPage.locator(
        'article'
      ).filter({
        has: receptionPage.getByRole('button', {
          name: 'Check in',
          exact: true,
        }),
      })

      await expect(patientCard).toHaveCount(1)

      // Use a stable locator after the Check in button disappears.

      const patientName = await patientCard.getByRole(
        'heading'
      ).first().innerText()

      const stableCard = receptionPage.locator(
        'article'
      ).filter({
        has: receptionPage.getByRole('heading', {
          name: patientName,
          exact: true,
        }),
      })

      const consultation = doctorPage.locator(
        'section'
      ).filter({
        has: doctorPage.getByRole('heading', {
          name: 'Current consultation',
          exact: true,
        }),
      })

      const waiting = doctorPage.locator(
        'section'
      ).filter({
        has: doctorPage.getByRole('heading', {
          name: 'Waiting patients',
          exact: true,
        }),
      })

      // 9. Receptionist checks in the patient.

      let patientCount = patientObserver.events.length
      let doctorCount = doctorObserver.events.length

      await stableCard.getByRole('button', {
        name: 'Check in',
        exact: true,
      }).click()

      await confirmMutation({
        page: receptionPage,
        method: 'PATCH',
        endpoint: `/appointments/${appointment.id}/check-in`,
        dialogName: 'Confirm patient check-in',
        buttonName: 'Confirm check-in',
      })

      await expectSocketEvent(
        patientObserver, patientCount
      )

      await expectSocketEvent(
        doctorObserver, doctorCount
      )

      await expect(tracker).toContainText(
        'You are next in the waiting queue'
      )

      await expect(waiting).toContainText(patientName)

      await expect(stableCard).toContainText('CHECKED IN')

      console.log('[PROD] Check-in and realtime updates verified')

      // 10. Doctor calls the next patient.

      patientCount = patientObserver.events.length

      let receptionCount =
        receptionObserver.events.length

      await doctorPage.getByRole('button', {
        name: 'Call next patient',
        exact: true,
      }).click()

      await confirmMutation({
        page: doctorPage,
        method: 'POST',
        endpoint: `/sessions/${session.id}/call-next`,
        dialogName: 'Call next patient',
        buttonName: 'Confirm',
      })

      await expectSocketEvent(
        patientObserver, patientCount
      )

      await expectSocketEvent(
        receptionObserver, receptionCount
      )

      await expect(consultation).toContainText(patientName)

      await expect(tracker).toContainText(
        'Your consultation is in progress.'
      )

      await expect(stableCard).toContainText(
        'IN CONSULTATION'
      )

      console.log('[PROD] Call Next and realtime updates verified')

      // 11. Complete the consultation.

      patientCount = patientObserver.events.length

      receptionCount =
        receptionObserver.events.length

      await consultation.getByRole('button', {
        name: 'Complete consultation',
        exact: true,
      }).click()

      await confirmMutation({
        page: doctorPage,
        method: 'PATCH',
        endpoint: `/appointments/${appointment.id}/complete`,
        dialogName: 'Complete consultation',
        buttonName: 'Confirm',
      })

      await expectSocketEvent(
        patientObserver, patientCount
      )

      await expectSocketEvent(
        receptionObserver, receptionCount
      )

      await expect(tracker).toContainText(
        'Your consultation has been completed.'
      )

      await expect(stableCard).toContainText('COMPLETED')

      await expect(consultation).toContainText(
        'No active consultation'
      )

      console.log('[PROD] Consultation completed successfully')

      // 12. Independently retrieve the persistent appointment.

      const { appointments } = await api(
        patientPage,
        patientToken,
        '/appointments'
      )

      const stored = appointments.find(
        item => item.id === appointment.id
      )

      expect(stored).toBeTruthy()
      expect(stored.status).toBe('COMPLETED')
      expect(stored.serial).toBe(1)

      console.log('[PROD] Persistent appointment verified via API')

      // 13. Verify persistent patient notifications.

      const notificationResponse = await api(
        patientPage,
        patientToken,
        '/notifications?page=1&limit=100&status=all'
      )

      const notifications = notificationResponse.notifications

      expect(Array.isArray(notifications)).toBe(true)

      const expectedNotifications = [
        {
          title: 'Appointment confirmed',
          message: /serial number 1/i,
        },
        {
          title: 'Check-in successful',
          message: /serial 1/i,
        },
        {
          title: "It's your turn",
          message: /serial number 1/i,
        },
        {
          title: 'Consultation completed',
          message: /serial number 1/i,
        },
      ]

      for (const expected of expectedNotifications) {
        const notification = notifications.find(
          item =>
            item.title === expected.title &&
            expected.message.test(item.message)
        )

        expect(
          notification,
          `Persistent notification: ${expected.title}`
        ).toBeTruthy()

        expect(notification.id).toBeTruthy()
        expect(notification.createdAt).toBeTruthy()
      }

      console.log(
        '[PROD] Four persistent patient notifications verified'
      )

      // 14. Verify administrator audit records.

      const auditEvents = [
        ...(sessionCreated
          ? [['SESSION_CREATED', session.id]]
          : []),
        ['APPOINTMENT_BOOKED', appointment.id],
        ['PATIENT_CHECKED_IN', appointment.id],
        ['PATIENT_CALLED', appointment.id],
        ['CONSULTATION_COMPLETED', appointment.id],
      ]

      for (const [action, entityId] of auditEvents) {
        const auditResponse = await api(
          adminPage,
          adminToken,
          `/audit-logs?page=1&limit=100&action=${action}`
        )

        const logs = auditResponse.logs

        expect(
          Array.isArray(logs),
          `Audit API returned logs for ${action}`
        ).toBe(true)

        const record = logs.find(
          item =>
            item.action === action &&
            item.entityId === entityId
        )

        expect(
          record,
          `Audit event: ${action}`
        ).toBeTruthy()

        expect(record.id).toBeTruthy()
        expect(record.actorId).toBeTruthy()
        expect(record.createdAt).toBeTruthy()
      }

      console.log('[PROD] Administrator audit records verified')

      console.log(
        '[PROD] PASS: Complete production consultation lifecycle'
      )

    } finally {
      await Promise.allSettled(
        contexts.map(context => context.close())
      )

      console.log(
        '[PROD] Browser contexts closed; demonstration records retained'
      )
    }
  }
)
