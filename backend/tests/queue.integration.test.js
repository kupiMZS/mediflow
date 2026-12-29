import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from 'vitest'

import request from 'supertest'

import app from '../src/app.js'
import prisma from '../src/config/prisma.js'

const tokens = {}
const sessionIds = []

let dhaka
let mymensingh
let doctor
let secondDoctor
let patient

const accounts = {
  patient: [
    'patient@mediflow.demo',
    'DemoPatient123!',
  ],

  reception: [
    'reception@mediflow.demo',
    'DemoReception123!',
  ],

  doctor: [
    'doctor@mediflow.demo',
    'DemoDoctor123!',
  ],

  admin: [
    'admin@mediflow.demo',
    'DemoAdmin123!',
  ],
}

async function login(role) {
  const [email, password] = accounts[role]

  const response = await request(app)
    .post('/api/auth/login')
    .send({
      email,
      password,
    })

  expect(response.status).toBe(200)

  return response.body.token
}

async function fixture({
  crossBranch = false,
  status = 'BOOKED',
  sessionStatus = 'OPEN',
  expired = false,
} = {}) {
  const now = Date.now()

  const session = await prisma.session.create({
    data: {
      doctorId: crossBranch
        ? secondDoctor.id
        : doctor.id,

      branchId: crossBranch
        ? mymensingh.id
        : dhaka.id,

      startsAt: new Date(
        now - 2 * 60 * 60 * 1000
      ),

      endsAt: new Date(
        expired
          ? now - 60 * 60 * 1000
          : now + 2 * 60 * 60 * 1000
      ),

      capacity: 5,
      nextSerial: 2,
      status: sessionStatus,
    },
  })

  sessionIds.push(session.id)

  return prisma.appointment.create({
    data: {
      sessionId: session.id,
      patientId: patient.id,
      serial: 1,
      status,

      checkedInAt:
        status === 'CHECKED_IN'
          ? new Date()
          : null,
    },
  })
}

function checkIn(role, appointmentId) {
  return request(app)
    .patch(
      `/api/queue/appointments/${appointmentId}/check-in`
    )
    .set(
      'Authorization',
      `Bearer ${tokens[role]}`
    )
}

function cancel(role, appointmentId) {
  return request(app)
    .patch(
      `/api/appointments/${appointmentId}/cancel`
    )
    .set(
      'Authorization',
      `Bearer ${tokens[role]}`
    )
}

beforeAll(async () => {
  const url = new URL(
    process.env.DATABASE_URL
  )

  if (
    process.env.NODE_ENV !== 'test' ||
    url.pathname !== '/mediflow_test' ||
    !['localhost', '127.0.0.1']
      .includes(url.hostname)
  ) {
    throw new Error(
      'Unsafe queue test database'
    )
  }

  await prisma.$connect()

  for (const role of Object.keys(accounts)) {
    tokens[role] = await login(role)
  }

  dhaka = await prisma.branch.findUnique({
    where: {
      name: 'Dhaka Branch',
    },
  })

  mymensingh =
    await prisma.branch.findUnique({
      where: {
        name: 'Mymensingh Branch',
      },
    })

  doctor = await prisma.doctor.findFirst({
    where: {
      user: {
        email: 'doctor@mediflow.demo',
      },
    },
  })

  secondDoctor =
    await prisma.doctor.findFirst({
      where: {
        user: {
          email: 'doctor2@mediflow.demo',
        },
      },
    })

  patient = await prisma.patient.findFirst({
    where: {
      user: {
        email: 'patient@mediflow.demo',
      },
    },
  })

  for (const record of [
    dhaka,
    mymensingh,
    doctor,
    secondDoctor,
    patient,
  ]) {
    expect(record).not.toBeNull()
  }
})

afterAll(async () => {
  try {
    if (sessionIds.length > 0) {
      await prisma.$transaction([
        prisma.appointment.deleteMany({
          where: {
            sessionId: {
              in: sessionIds,
            },
          },
        }),

        prisma.session.deleteMany({
          where: {
            id: {
              in: sessionIds,
            },
          },
        }),
      ])
    }

    console.log(
      '[SQA] Queue test fixtures cleaned up'
    )
  } finally {
    await prisma.$disconnect()
  }
})

describe('Receptionist check-in integration', () => {
  it('QUE-01: Successfully checks in a booked patient', async () => {
    const appointment = await fixture()

    const response = await checkIn(
      'reception',
      appointment.id
    )

    expect(response.status).toBe(200)

    expect(
      response.body.appointment.status
    ).toBe('CHECKED_IN')

    expect(
      response.body.appointment.checkedInAt
    ).toBeTruthy()

    const stored =
      await prisma.appointment.findUnique({
        where: {
          id: appointment.id,
        },
      })

    expect(stored.status).toBe('CHECKED_IN')

    expect(stored.checkedInAt).not.toBeNull()

    expect(stored.serial).toBe(
      appointment.serial
    )
  })

  it('QUE-02: Repeated check-in preserves the timestamp', async () => {
    const appointment = await fixture()

    const first = await checkIn(
      'reception',
      appointment.id
    )

    const second = await checkIn(
      'reception',
      appointment.id
    )

    expect(first.status).toBe(200)
    expect(second.status).toBe(200)

    expect(
      second.body.appointment.checkedInAt
    ).toBe(
      first.body.appointment.checkedInAt
    )
  })

  it.each([
    'patient',
    'doctor',
    'admin',
  ])(
    'QUE-03: Rejects check-in by %s',
    async (role) => {
      const appointment = await fixture()

      const response = await checkIn(
        role,
        appointment.id
      )

      expect(response.status).toBe(403)

      const stored =
        await prisma.appointment.findUnique({
          where: {
            id: appointment.id,
          },
        })

      expect(stored.status).toBe('BOOKED')
      expect(stored.checkedInAt).toBeNull()
    }
  )

  it('QUE-04: Rejects cross-branch check-in', async () => {
    const appointment = await fixture({
      crossBranch: true,
    })

    const response = await checkIn(
      'reception',
      appointment.id
    )

    expect(response.status).toBe(403)

    expect(response.body.code).toBe(
      'BRANCH_ACCESS_DENIED'
    )
  })

  it.each([
    'CANCELLED',
    'COMPLETED',
    'NO_SHOW',
    'IN_CONSULTATION',
  ])(
    'QUE-05: Rejects check-in from %s',
    async (status) => {
      const appointment = await fixture({
        status,
      })

      const response = await checkIn(
        'reception',
        appointment.id
      )

      expect(response.status).toBe(409)

      expect(response.body.code).toBe(
        'INVALID_STATUS_TRANSITION'
      )
    }
  )

  it('QUE-06: Rejects closed sessions', async () => {
    const appointment = await fixture({
      sessionStatus: 'CLOSED',
    })

    const response = await checkIn(
      'reception',
      appointment.id
    )

    expect(response.status).toBe(409)

    expect(response.body.code).toBe(
      'SESSION_NOT_OPEN'
    )
  })

  it('QUE-07: Rejects expired sessions', async () => {
    const appointment = await fixture({
      expired: true,
    })

    const response = await checkIn(
      'reception',
      appointment.id
    )

    expect(response.status).toBe(409)

    expect(response.body.code).toBe(
      'SESSION_EXPIRED'
    )
  })

  it('QUE-08: Rejects invalid appointment IDs', async () => {
    const response = await checkIn(
      'reception',
      'invalid-id'
    )

    expect(response.status).toBe(400)

    expect(response.body.code).toBe(
      'VALIDATION_ERROR'
    )
  })

  it('QUE-09: Rejects missing appointments', async () => {
    const response = await checkIn(
      'reception',
      '00000000-0000-4000-8000-000000000000'
    )

    expect(response.status).toBe(404)

    expect(response.body.code).toBe(
      'APPOINTMENT_NOT_FOUND'
    )
  })

  it('QUE-10: Rejects unauthenticated requests', async () => {
    const appointment = await fixture()

    const response = await request(app)
      .patch(
        `/api/queue/appointments/${appointment.id}/check-in`
      )

    expect(response.status).toBe(401)
  })

  it('QUE-11: Concurrent check-in remains idempotent', async () => {
    const appointment = await fixture()

    const responses = await Promise.all([
      checkIn('reception', appointment.id),
      checkIn('reception', appointment.id),
    ])

    expect(
      responses.map(item => item.status)
    ).toEqual([200, 200])

    expect(
      responses[0].body.appointment.checkedInAt
    ).toBe(
      responses[1].body.appointment.checkedInAt
    )
  })

  it('QUE-12: Concurrent cancellation and check-in cannot both succeed', async () => {
    const appointment = await fixture()

    const responses = await Promise.all([
      checkIn('reception', appointment.id),
      cancel('patient', appointment.id),
    ])

    expect(
      responses
        .map(item => item.status)
        .sort((a, b) => a - b)
    ).toEqual([200, 409])

    const stored =
      await prisma.appointment.findUnique({
        where: {
          id: appointment.id,
        },
      })

    expect([
      'CHECKED_IN',
      'CANCELLED',
    ]).toContain(stored.status)

    if (stored.status === 'CHECKED_IN') {
      expect(responses[0].status).toBe(200)
      expect(stored.checkedInAt).not.toBeNull()
    } else {
      expect(responses[1].status).toBe(200)
      expect(stored.checkedInAt).toBeNull()
    }

    console.log(
      '[SQA] Check-in/cancellation race:',
      'one successful operation,',
      'one rejected operation'
    )
  })
})
