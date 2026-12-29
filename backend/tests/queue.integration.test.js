import { cleanupAppointmentActivity } from './helpers/activity-cleanup.js'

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
      await prisma.$transaction(async tx => {
        await cleanupAppointmentActivity(
          tx,
          sessionIds
        )

        await tx.appointment.deleteMany({
          where: {
            sessionId: {
              in: sessionIds,
            },
          },
        })

        await tx.session.deleteMany({
          where: {
            id: {
              in: sessionIds,
            },
          },
        })
      })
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

async function addQueuePatient(
  sessionId,
  status = 'CHECKED_IN'
) {
  const secondPatient =
    await prisma.patient.findFirst({
      where: {
        user: {
          email: 'patient2@mediflow.demo',
        },
      },
    })

  expect(secondPatient).not.toBeNull()

  return prisma.$transaction(async (tx) => {
    const session =
      await tx.session.findUnique({
        where: {
          id: sessionId,
        },
      })

    const appointment =
      await tx.appointment.create({
        data: {
          sessionId,
          patientId: secondPatient.id,
          serial: session.nextSerial,
          status,

          checkedInAt:
            status === 'CHECKED_IN'
              ? new Date()
              : null,
        },
      })

    await tx.session.update({
      where: {
        id: sessionId,
      },

      data: {
        nextSerial: {
          increment: 1,
        },
      },
    })

    return appointment
  })
}

function callNext(role, sessionId) {
  return request(app)
    .post(
      `/api/queue/sessions/${sessionId}/call-next`
    )
    .set(
      'Authorization',
      `Bearer ${tokens[role]}`
    )
}

describe('Doctor Call Next integration', () => {
  it('QUE-13: Calls a checked-in patient successfully', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const response = await callNext(
      'doctor',
      appointment.sessionId
    )

    expect(response.status).toBe(200)

    expect(
      response.body.appointment.id
    ).toBe(appointment.id)

    expect(
      response.body.appointment.status
    ).toBe('IN_CONSULTATION')

    expect(
      response.body.appointment.calledAt
    ).toBeTruthy()

    const stored =
      await prisma.appointment.findUnique({
        where: {
          id: appointment.id,
        },
      })

    expect(stored.status).toBe(
      'IN_CONSULTATION'
    )

    expect(stored.calledAt).not.toBeNull()

    expect(stored.checkedInAt).not.toBeNull()
  })

  it('QUE-14: Selects the lowest checked-in serial', async () => {
    const first = await fixture({
      status: 'CHECKED_IN',
    })

    const second = await addQueuePatient(
      first.sessionId
    )

    const response = await callNext(
      'doctor',
      first.sessionId
    )

    expect(response.status).toBe(200)

    expect(
      response.body.appointment.id
    ).toBe(first.id)

    const waiting =
      await prisma.appointment.findUnique({
        where: {
          id: second.id,
        },
      })

    expect(waiting.status).toBe('CHECKED_IN')
  })

  it('QUE-15: Skips patients who have not checked in', async () => {
    const first = await fixture({
      status: 'BOOKED',
    })

    const second = await addQueuePatient(
      first.sessionId
    )

    const response = await callNext(
      'doctor',
      first.sessionId
    )

    expect(response.status).toBe(200)

    expect(
      response.body.appointment.id
    ).toBe(second.id)

    const stored =
      await prisma.appointment.findUnique({
        where: {
          id: first.id,
        },
      })

    expect(stored.status).toBe('BOOKED')
  })

  it('QUE-16: Rejects an empty waiting queue', async () => {
    const appointment = await fixture({
      status: 'BOOKED',
    })

    const response = await callNext(
      'doctor',
      appointment.sessionId
    )

    expect(response.status).toBe(409)

    expect(response.body.code).toBe(
      'QUEUE_EMPTY'
    )
  })

  it('QUE-17: Rejects Call Next during an active consultation', async () => {
    const first = await fixture({
      status: 'IN_CONSULTATION',
    })

    const second = await addQueuePatient(
      first.sessionId
    )

    const response = await callNext(
      'doctor',
      first.sessionId
    )

    expect(response.status).toBe(409)

    expect(response.body.code).toBe(
      'CONSULTATION_IN_PROGRESS'
    )

    const waiting =
      await prisma.appointment.findUnique({
        where: {
          id: second.id,
        },
      })

    expect(waiting.status).toBe('CHECKED_IN')
  })

  it.each([
    'patient',
    'reception',
    'admin',
  ])(
    'QUE-18: Rejects Call Next by %s',
    async (role) => {
      const appointment = await fixture({
        status: 'CHECKED_IN',
      })

      const response = await callNext(
        role,
        appointment.sessionId
      )

      expect(response.status).toBe(403)

      const stored =
        await prisma.appointment.findUnique({
          where: {
            id: appointment.id,
          },
        })

      expect(stored.status).toBe('CHECKED_IN')
      expect(stored.calledAt).toBeNull()
    }
  )

  it('QUE-19: Rejects another doctor’s session', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
      crossBranch: true,
    })

    const response = await callNext(
      'doctor',
      appointment.sessionId
    )

    expect(response.status).toBe(403)

    expect(response.body.code).toBe(
      'QUEUE_ACCESS_DENIED'
    )
  })

  it('QUE-20: Rejects closed sessions', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
      sessionStatus: 'CLOSED',
    })

    const response = await callNext(
      'doctor',
      appointment.sessionId
    )

    expect(response.status).toBe(409)

    expect(response.body.code).toBe(
      'SESSION_NOT_OPEN'
    )
  })

  it('QUE-21: Rejects expired sessions', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
      expired: true,
    })

    const response = await callNext(
      'doctor',
      appointment.sessionId
    )

    expect(response.status).toBe(409)

    expect(response.body.code).toBe(
      'SESSION_EXPIRED'
    )
  })

  it('QUE-22: Rejects sessions that have not started', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const now = Date.now()

    await prisma.session.update({
      where: {
        id: appointment.sessionId,
      },

      data: {
        startsAt: new Date(
          now + 60 * 60 * 1000
        ),

        endsAt: new Date(
          now + 3 * 60 * 60 * 1000
        ),
      },
    })

    const response = await callNext(
      'doctor',
      appointment.sessionId
    )

    expect(response.status).toBe(409)

    expect(response.body.code).toBe(
      'SESSION_NOT_STARTED'
    )
  })

  it('QUE-23: Rejects missing sessions', async () => {
    const response = await callNext(
      'doctor',
      'missing-queue-test-session'
    )

    expect(response.status).toBe(404)

    expect(response.body.code).toBe(
      'SESSION_NOT_FOUND'
    )
  })

  it('QUE-24: Rejects unauthenticated Call Next requests', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const response = await request(app)
      .post(
        `/api/queue/sessions/${appointment.sessionId}/call-next`
      )

    expect(response.status).toBe(401)
  })

  it('QUE-25: Concurrent Call Next cannot activate two patients', async () => {
    const first = await fixture({
      status: 'CHECKED_IN',
    })

    await addQueuePatient(
      first.sessionId
    )

    const responses = await Promise.all([
      callNext('doctor', first.sessionId),
      callNext('doctor', first.sessionId),
    ])

    expect(
      responses
        .map(item => item.status)
        .sort((a, b) => a - b)
    ).toEqual([200, 409])

    const success = responses.find(
      item => item.status === 200
    )

    const rejected = responses.find(
      item => item.status === 409
    )

    expect(
      success.body.appointment.id
    ).toBe(first.id)

    expect(rejected.body.code).toBe(
      'CONSULTATION_IN_PROGRESS'
    )

    const appointments =
      await prisma.appointment.findMany({
        where: {
          sessionId: first.sessionId,
        },

        orderBy: {
          serial: 'asc',
        },
      })

    expect(
      appointments.map(item => item.status)
    ).toEqual([
      'IN_CONSULTATION',
      'CHECKED_IN',
    ])

    console.log(
      '[SQA] Call Next race:',
      '1 active consultation,',
      '1 waiting patient,',
      '0 duplicate active consultations'
    )
  })

  it('QUE-26: Database rejects multiple active consultations', async () => {
    const first = await fixture({
      status: 'IN_CONSULTATION',
    })

    const second = await addQueuePatient(
      first.sessionId
    )

    await expect(
      prisma.appointment.update({
        where: {
          id: second.id,
        },

        data: {
          status: 'IN_CONSULTATION',
          calledAt: new Date(),
        },
      })
    ).rejects.toMatchObject({
      code: 'P2002',
    })

    const activeCount =
      await prisma.appointment.count({
        where: {
          sessionId: first.sessionId,
          status: 'IN_CONSULTATION',
        },
      })

    expect(activeCount).toBe(1)

    console.log(
      '[SQA] Database constraint verified:',
      'multiple active consultations rejected'
    )
  })
})

function complete(role, appointmentId) {
  return request(app)
    .patch(
      `/api/queue/appointments/${appointmentId}/complete`
    )
    .set(
      'Authorization',
      `Bearer ${tokens[role]}`
    )
}

function noShow(role, appointmentId) {
  return request(app)
    .patch(
      `/api/queue/appointments/${appointmentId}/no-show`
    )
    .set(
      'Authorization',
      `Bearer ${tokens[role]}`
    )
}

async function storedAppointment(id) {
  return prisma.appointment.findUnique({
    where: {
      id,
    },
  })
}

describe('Consultation completion integration', () => {
  it('QUE-27: Completes an active consultation', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const called = await callNext(
      'doctor',
      appointment.sessionId
    )

    expect(called.status).toBe(200)

    const response = await complete(
      'doctor',
      appointment.id
    )

    expect(response.status).toBe(200)

    expect(
      response.body.appointment.status
    ).toBe('COMPLETED')

    const stored = await storedAppointment(
      appointment.id
    )

    expect(stored.status).toBe('COMPLETED')
    expect(stored.completedAt).not.toBeNull()
    expect(stored.calledAt).not.toBeNull()
    expect(stored.checkedInAt).not.toBeNull()
  })

  it('QUE-28: Repeated completion preserves the timestamp', async () => {
    const appointment = await fixture({
      status: 'IN_CONSULTATION',
    })

    const first = await complete(
      'doctor',
      appointment.id
    )

    const second = await complete(
      'doctor',
      appointment.id
    )

    expect(first.status).toBe(200)
    expect(second.status).toBe(200)

    expect(
      second.body.appointment.completedAt
    ).toBe(
      first.body.appointment.completedAt
    )
  })

  it.each([
    'patient',
    'reception',
    'admin',
  ])(
    'QUE-29: Rejects completion by %s',
    async (role) => {
      const appointment = await fixture({
        status: 'IN_CONSULTATION',
      })

      const response = await complete(
        role,
        appointment.id
      )

      expect(response.status).toBe(403)

      const stored = await storedAppointment(
        appointment.id
      )

      expect(stored.status).toBe(
        'IN_CONSULTATION'
      )

      expect(stored.completedAt).toBeNull()
    }
  )

  it.each([
    'BOOKED',
    'CHECKED_IN',
    'CANCELLED',
    'NO_SHOW',
  ])(
    'QUE-30: Rejects completion from %s',
    async (status) => {
      const appointment = await fixture({
        status,
      })

      const response = await complete(
        'doctor',
        appointment.id
      )

      expect(response.status).toBe(409)

      expect(response.body.code).toBe(
        'INVALID_STATUS_TRANSITION'
      )
    }
  )

  it('QUE-31: Rejects completion by another doctor', async () => {
    const appointment = await fixture({
      status: 'IN_CONSULTATION',
      crossBranch: true,
    })

    const response = await complete(
      'doctor',
      appointment.id
    )

    expect(response.status).toBe(403)

    expect(response.body.code).toBe(
      'QUEUE_ACCESS_DENIED'
    )
  })

  it('QUE-32: Allows completion after scheduled session end', async () => {
    const appointment = await fixture({
      status: 'IN_CONSULTATION',
      expired: true,
    })

    const response = await complete(
      'doctor',
      appointment.id
    )

    expect(response.status).toBe(200)

    expect(
      response.body.appointment.status
    ).toBe('COMPLETED')
  })

  it('QUE-33: Concurrent completion remains idempotent', async () => {
    const appointment = await fixture({
      status: 'IN_CONSULTATION',
    })

    const responses = await Promise.all([
      complete('doctor', appointment.id),
      complete('doctor', appointment.id),
    ])

    expect(
      responses.map(item => item.status)
    ).toEqual([200, 200])

    expect(
      responses[0].body.appointment.completedAt
    ).toBe(
      responses[1].body.appointment.completedAt
    )
  })

  it('QUE-34: Completion allows the next patient to be called', async () => {
    const first = await fixture({
      status: 'CHECKED_IN',
    })

    const second = await addQueuePatient(
      first.sessionId
    )

    const firstCall = await callNext(
      'doctor',
      first.sessionId
    )

    expect(firstCall.status).toBe(200)

    expect(
      firstCall.body.appointment.id
    ).toBe(first.id)

    const completed = await complete(
      'doctor',
      first.id
    )

    expect(completed.status).toBe(200)

    const secondCall = await callNext(
      'doctor',
      first.sessionId
    )

    expect(secondCall.status).toBe(200)

    expect(
      secondCall.body.appointment.id
    ).toBe(second.id)

    const storedFirst =
      await storedAppointment(first.id)

    const storedSecond =
      await storedAppointment(second.id)

    expect(storedFirst.status).toBe(
      'COMPLETED'
    )

    expect(storedSecond.status).toBe(
      'IN_CONSULTATION'
    )
  })
})

describe('No-show management integration', () => {
  it.each([
    'BOOKED',
    'CHECKED_IN',
  ])(
    'QUE-35: Receptionist marks %s patient as no-show',
    async (status) => {
      const appointment = await fixture({
        status,
      })

      const response = await noShow(
        'reception',
        appointment.id
      )

      expect(response.status).toBe(200)

      expect(
        response.body.appointment.status
      ).toBe('NO_SHOW')

      const stored =
        await storedAppointment(
          appointment.id
        )

      expect(stored.status).toBe('NO_SHOW')
    }
  )

  it('QUE-36: Doctor marks checked-in patient as no-show', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const response = await noShow(
      'doctor',
      appointment.id
    )

    expect(response.status).toBe(200)

    expect(
      response.body.appointment.status
    ).toBe('NO_SHOW')
  })

  it('QUE-37: Doctor cannot mark a booked patient as no-show', async () => {
    const appointment = await fixture()

    const response = await noShow(
      'doctor',
      appointment.id
    )

    expect(response.status).toBe(403)

    expect(response.body.code).toBe(
      'QUEUE_ACCESS_DENIED'
    )
  })

  it.each([
    'patient',
    'admin',
  ])(
    'QUE-38: Rejects no-show operation by %s',
    async (role) => {
      const appointment = await fixture()

      const response = await noShow(
        role,
        appointment.id
      )

      expect(response.status).toBe(403)
    }
  )

  it('QUE-39: Rejects cross-branch no-show operation', async () => {
    const appointment = await fixture({
      crossBranch: true,
    })

    const response = await noShow(
      'reception',
      appointment.id
    )

    expect(response.status).toBe(403)

    expect(response.body.code).toBe(
      'BRANCH_ACCESS_DENIED'
    )
  })

  it('QUE-40: Rejects no-show by another doctor', async () => {
    const appointment = await fixture({
      crossBranch: true,
      status: 'CHECKED_IN',
    })

    const response = await noShow(
      'doctor',
      appointment.id
    )

    expect(response.status).toBe(403)
  })

  it.each([
    'COMPLETED',
    'CANCELLED',
    'IN_CONSULTATION',
  ])(
    'QUE-41: Rejects no-show from %s',
    async (status) => {
      const appointment = await fixture({
        status,
      })

      const response = await noShow(
        'reception',
        appointment.id
      )

      expect(response.status).toBe(409)

      expect(response.body.code).toBe(
        'INVALID_STATUS_TRANSITION'
      )
    }
  )

  it('QUE-42: Repeated no-show remains idempotent', async () => {
    const appointment = await fixture()

    const first = await noShow(
      'reception',
      appointment.id
    )

    const second = await noShow(
      'reception',
      appointment.id
    )

    expect(first.status).toBe(200)
    expect(second.status).toBe(200)

    expect(
      first.body.appointment.updatedAt
    ).toBe(
      second.body.appointment.updatedAt
    )
  })

  it('QUE-43: Rejects no-show before session starts', async () => {
    const appointment = await fixture()

    const now = Date.now()

    await prisma.session.update({
      where: {
        id: appointment.sessionId,
      },

      data: {
        startsAt: new Date(
          now + 60 * 60 * 1000
        ),

        endsAt: new Date(
          now + 3 * 60 * 60 * 1000
        ),
      },
    })

    const response = await noShow(
      'reception',
      appointment.id
    )

    expect(response.status).toBe(409)

    expect(response.body.code).toBe(
      'SESSION_NOT_STARTED'
    )
  })

  it('QUE-44: Allows no-show after session expires', async () => {
    const appointment = await fixture({
      expired: true,
    })

    const response = await noShow(
      'reception',
      appointment.id
    )

    expect(response.status).toBe(200)

    expect(
      response.body.appointment.status
    ).toBe('NO_SHOW')
  })

  it('QUE-45: Call Next skips no-show patients', async () => {
    const first = await fixture({
      status: 'CHECKED_IN',
    })

    const second = await addQueuePatient(
      first.sessionId
    )

    const absent = await noShow(
      'reception',
      first.id
    )

    expect(absent.status).toBe(200)

    const called = await callNext(
      'doctor',
      first.sessionId
    )

    expect(called.status).toBe(200)

    expect(
      called.body.appointment.id
    ).toBe(second.id)
  })

  it('QUE-46: Concurrent Call Next and no-show cannot both succeed', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const responses = await Promise.all([
      callNext(
        'doctor',
        appointment.sessionId
      ),

      noShow(
        'reception',
        appointment.id
      ),
    ])

    expect(
      responses
        .map(item => item.status)
        .sort((a, b) => a - b)
    ).toEqual([200, 409])

    const stored = await storedAppointment(
      appointment.id
    )

    expect([
      'IN_CONSULTATION',
      'NO_SHOW',
    ]).toContain(stored.status)

    if (stored.status === 'IN_CONSULTATION') {
      expect(responses[0].status).toBe(200)
      expect(responses[1].status).toBe(409)
    } else {
      expect(responses[0].status).toBe(409)
      expect(responses[1].status).toBe(200)
    }

    console.log(
      '[SQA] Call Next/no-show race:',
      'one successful operation,',
      'one rejected operation'
    )
  })

  it('QUE-47: Rejects no-show for cancelled sessions', async () => {
    const appointment = await fixture({
      sessionStatus: 'CANCELLED',
    })

    const response = await noShow(
      'reception',
      appointment.id
    )

    expect(response.status).toBe(409)

    expect(response.body.code).toBe(
      'SESSION_CANCELLED'
    )
  })
})

describe('Complete appointment lifecycle', () => {
  it('QUE-48: BOOKED to CHECKED_IN to IN_CONSULTATION to COMPLETED', async () => {
    const appointment = await fixture()

    expect(appointment.status).toBe('BOOKED')

    const checkedIn = await checkIn(
      'reception',
      appointment.id
    )

    expect(checkedIn.status).toBe(200)

    expect(
      checkedIn.body.appointment.status
    ).toBe('CHECKED_IN')

    const called = await callNext(
      'doctor',
      appointment.sessionId
    )

    expect(called.status).toBe(200)

    expect(
      called.body.appointment.status
    ).toBe('IN_CONSULTATION')

    const completed = await complete(
      'doctor',
      appointment.id
    )

    expect(completed.status).toBe(200)

    const stored = await storedAppointment(
      appointment.id
    )

    expect(stored.status).toBe('COMPLETED')

    expect(stored.checkedInAt).not.toBeNull()
    expect(stored.calledAt).not.toBeNull()
    expect(stored.completedAt).not.toBeNull()

    expect(
      stored.calledAt.getTime()
    ).toBeGreaterThanOrEqual(
      stored.checkedInAt.getTime()
    )

    expect(
      stored.completedAt.getTime()
    ).toBeGreaterThanOrEqual(
      stored.calledAt.getTime()
    )

    console.log(
      '[SQA] Full appointment lifecycle verified'
    )
  })
})

function queuePosition(role, appointmentId) {
  return request(app)
    .get(
      `/api/queue/appointments/${appointmentId}/position`
    )
    .set(
      'Authorization',
      `Bearer ${tokens[role]}`
    )
}

describe('Patient queue position integration', () => {
  it('QUE-49: Returns the patient’s own queue information', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const response = await queuePosition(
      'patient',
      appointment.id
    )

    expect(response.status).toBe(200)

    const queue = response.body.queue

    expect(queue.appointmentId).toBe(
      appointment.id
    )

    expect(queue.serial).toBe(1)
    expect(queue.status).toBe('CHECKED_IN')
    expect(queue.nowServing).toBeNull()
    expect(queue.waitingPatients).toBe(1)
    expect(queue.patientsAhead).toBe(0)
    expect(queue.queuePosition).toBe(1)
    expect(queue.estimatedWaitMinutes).toBe(0)
    expect(queue.queueAvailable).toBe(true)
    expect(queue.sessionStarted).toBe(true)
  })

  it('QUE-50: Counts an active consultation ahead', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const second = await addQueuePatient(
      appointment.sessionId
    )

    await prisma.appointment.update({
      where: {
        id: second.id,
      },

      data: {
        status: 'IN_CONSULTATION',
        calledAt: new Date(),
      },
    })

    const response = await queuePosition(
      'patient',
      appointment.id
    )

    expect(response.status).toBe(200)

    const queue = response.body.queue

    expect(queue.nowServing).toBe(second.serial)
    expect(queue.patientsAhead).toBe(1)
    expect(queue.queuePosition).toBe(2)
    expect(queue.estimatedWaitMinutes).toBe(10)
  })

  it('QUE-51: Counts lower-serial waiting patients', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const second = await addQueuePatient(
      appointment.sessionId
    )

    await prisma.$transaction([
      prisma.appointment.update({
        where: {
          id: appointment.id,
        },

        data: {
          serial: 3,
        },
      }),

      prisma.appointment.update({
        where: {
          id: second.id,
        },

        data: {
          serial: 1,
        },
      }),

      prisma.session.update({
        where: {
          id: appointment.sessionId,
        },

        data: {
          nextSerial: 4,
        },
      }),
    ])

    const response = await queuePosition(
      'patient',
      appointment.id
    )

    expect(response.status).toBe(200)

    expect(
      response.body.queue.patientsAhead
    ).toBe(1)

    expect(
      response.body.queue.queuePosition
    ).toBe(2)

    expect(
      response.body.queue.waitingPatients
    ).toBe(2)
  })

  it.each([
    'BOOKED',
    'CANCELLED',
    'COMPLETED',
    'NO_SHOW',
  ])(
    'QUE-52: Excludes %s patients from the waiting queue',
    async (status) => {
      const appointment = await fixture({
        status: 'CHECKED_IN',
      })

      await addQueuePatient(
        appointment.sessionId,
        status
      )

      const response = await queuePosition(
        'patient',
        appointment.id
      )

      expect(response.status).toBe(200)

      expect(
        response.body.queue.waitingPatients
      ).toBe(1)

      expect(
        response.body.queue.patientsAhead
      ).toBe(0)
    }
  )

  it('QUE-53: Does not count higher-serial waiting patients ahead', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    await addQueuePatient(
      appointment.sessionId
    )

    const response = await queuePosition(
      'patient',
      appointment.id
    )

    expect(response.status).toBe(200)

    expect(
      response.body.queue.waitingPatients
    ).toBe(2)

    expect(
      response.body.queue.patientsAhead
    ).toBe(0)
  })

  it.each([
    'BOOKED',
    'CANCELLED',
    'COMPLETED',
    'NO_SHOW',
  ])(
    'QUE-54: Returns no waiting estimate for %s appointments',
    async (status) => {
      const appointment = await fixture({
        status,
      })

      const response = await queuePosition(
        'patient',
        appointment.id
      )

      expect(response.status).toBe(200)

      const queue = response.body.queue

      expect(queue.status).toBe(status)
      expect(queue.patientsAhead).toBeNull()
      expect(queue.queuePosition).toBeNull()
      expect(queue.estimatedWaitMinutes).toBeNull()
    }
  )

  it('QUE-55: Returns zero waiting time during consultation', async () => {
    const appointment = await fixture({
      status: 'IN_CONSULTATION',
    })

    const response = await queuePosition(
      'patient',
      appointment.id
    )

    expect(response.status).toBe(200)

    const queue = response.body.queue

    expect(queue.nowServing).toBe(
      appointment.serial
    )

    expect(queue.patientsAhead).toBe(0)
    expect(queue.queuePosition).toBe(0)
    expect(queue.estimatedWaitMinutes).toBe(0)
  })

  it('QUE-56: Prevents access to another patient’s appointment', async () => {
    const appointment = await fixture()

    const second = await addQueuePatient(
      appointment.sessionId
    )

    const response = await queuePosition(
      'patient',
      second.id
    )

    expect(response.status).toBe(403)

    expect(response.body.code).toBe(
      'QUEUE_ACCESS_DENIED'
    )

    expect(response.body.queue).toBeUndefined()
  })

  it.each([
    'doctor',
    'reception',
    'admin',
  ])(
    'QUE-57: Rejects patient queue access by %s',
    async (role) => {
      const appointment = await fixture()

      const response = await queuePosition(
        role,
        appointment.id
      )

      expect(response.status).toBe(403)
    }
  )

  it('QUE-58: Does not expose other patients’ private information', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const second = await addQueuePatient(
      appointment.sessionId
    )

    const secondPatient =
      await prisma.patient.findUnique({
        where: {
          id: second.patientId,
        },
      })

    const response = await queuePosition(
      'patient',
      appointment.id
    )

    expect(response.status).toBe(200)

    const payload = JSON.stringify(
      response.body
    )

    expect(payload).not.toContain(second.id)

    expect(payload).not.toContain(
      second.patientId
    )

    expect(payload).not.toContain(
      secondPatient.name
    )

    expect(payload).not.toContain(
      secondPatient.phone
    )

    expect(
      response.body.queue.patient
    ).toBeUndefined()
  })

  it('QUE-59: Rejects invalid appointment IDs', async () => {
    const response = await queuePosition(
      'patient',
      'invalid-id'
    )

    expect(response.status).toBe(400)

    expect(response.body.code).toBe(
      'VALIDATION_ERROR'
    )
  })

  it('QUE-60: Rejects missing appointments', async () => {
    const response = await queuePosition(
      'patient',
      '00000000-0000-4000-8000-000000000000'
    )

    expect(response.status).toBe(404)

    expect(response.body.code).toBe(
      'APPOINTMENT_NOT_FOUND'
    )
  })

  it('QUE-61: Rejects unauthenticated requests', async () => {
    const appointment = await fixture()

    const response = await request(app)
      .get(
        `/api/queue/appointments/${appointment.id}/position`
      )

    expect(response.status).toBe(401)
  })

  it('QUE-62: Updates the queue position after consultation completion', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const second = await addQueuePatient(
      appointment.sessionId
    )

    await prisma.appointment.update({
      where: {
        id: second.id,
      },

      data: {
        status: 'IN_CONSULTATION',
        calledAt: new Date(),
      },
    })

    const before = await queuePosition(
      'patient',
      appointment.id
    )

    expect(before.status).toBe(200)

    expect(
      before.body.queue.patientsAhead
    ).toBe(1)

    const completed = await complete(
      'doctor',
      second.id
    )

    expect(completed.status).toBe(200)

    const after = await queuePosition(
      'patient',
      appointment.id
    )

    expect(after.status).toBe(200)

    expect(
      after.body.queue.patientsAhead
    ).toBe(0)

    expect(
      after.body.queue.nowServing
    ).toBeNull()

    expect(
      after.body.queue.estimatedWaitMinutes
    ).toBe(0)

    console.log(
      '[SQA] Queue position recalculated after completion'
    )
  })

  it('QUE-63: Updates the patient’s status after Call Next', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const called = await callNext(
      'doctor',
      appointment.sessionId
    )

    expect(called.status).toBe(200)

    const response = await queuePosition(
      'patient',
      appointment.id
    )

    expect(response.status).toBe(200)

    expect(
      response.body.queue.status
    ).toBe('IN_CONSULTATION')

    expect(
      response.body.queue.nowServing
    ).toBe(appointment.serial)
  })

  it('QUE-64: Suppresses waiting estimates for expired sessions', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
      expired: true,
    })

    const response = await queuePosition(
      'patient',
      appointment.id
    )

    expect(response.status).toBe(200)

    const queue = response.body.queue

    expect(queue.queueAvailable).toBe(false)
    expect(queue.queuePosition).toBeNull()
    expect(queue.estimatedWaitMinutes).toBeNull()
  })

  it.each([
    'CLOSED',
    'CANCELLED',
  ])(
    'QUE-65: Suppresses estimates for %s sessions',
    async (sessionStatus) => {
      const appointment = await fixture({
        status: 'CHECKED_IN',
        sessionStatus,
      })

      const response = await queuePosition(
        'patient',
        appointment.id
      )

      expect(response.status).toBe(200)

      expect(
        response.body.queue.queueAvailable
      ).toBe(false)

      expect(
        response.body.queue.estimatedWaitMinutes
      ).toBeNull()
    }
  )

  it('QUE-66: Includes time until a future session starts', async () => {
    const appointment = await fixture({
      status: 'CHECKED_IN',
    })

    const now = Date.now()

    await prisma.session.update({
      where: {
        id: appointment.sessionId,
      },

      data: {
        startsAt: new Date(now + 3600000),
        endsAt: new Date(now + 10800000),
      },
    })

    const response = await queuePosition(
      'patient',
      appointment.id
    )

    expect(response.status).toBe(200)

    const queue = response.body.queue

    expect(queue.sessionStarted).toBe(false)
    expect(queue.patientsAhead).toBe(0)

    expect(
      queue.estimatedWaitMinutes
    ).toBeGreaterThanOrEqual(59)

    expect(
      queue.estimatedWaitMinutes
    ).toBeLessThanOrEqual(60)
  })
})
