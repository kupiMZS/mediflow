import { cleanupAppointmentActivity } from './helpers/activity-cleanup.js'

import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from 'vitest'

import { randomUUID } from 'node:crypto'
import request from 'supertest'

import {
  cleanupAdministrativeActivity,
} from './helpers/activity-cleanup.js'

import app from '../src/app.js'
import prisma from '../src/config/prisma.js'

const runId = randomUUID()

const tokens = {}

const fixtures = {
  sessions: [],
  patients: [],
}

let dhaka
let mymensingh
let doctor
let secondDoctor
let patientA
let patientB

let scheduleOffset = 0

const accounts = {
  admin: [
    'admin@mediflow.demo',
    'DemoAdmin123!',
  ],
  reception: [
    'reception@mediflow.demo',
    'DemoReception123!',
  ],
  doctor: [
    'doctor@mediflow.demo',
    'DemoDoctor123!',
  ],
  patient: [
    'patient@mediflow.demo',
    'DemoPatient123!',
  ],
  patient2: [
    'patient2@mediflow.demo',
    'DemoPatient123!',
  ],
}

async function login(role) {
  const [email, password] = accounts[role]

  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password })

  expect(response.status).toBe(200)
  expect(response.body.token).toBeTypeOf('string')

  return response.body.token
}

function api(role, method, path) {
  return request(app)[method](`/api${path}`)
    .set(
      'Authorization',
      `Bearer ${tokens[role]}`
    )
}

function scheduleData(overrides = {}) {
  scheduleOffset += 1

  const startsAt = new Date(
    Date.now() +
    (90 + scheduleOffset) * 86400000
  )

  const endsAt = new Date(
    startsAt.getTime() + 2 * 3600000
  )

  return {
    branchId: dhaka.id,
    doctorId: doctor.id,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    capacity: 5,
    ...overrides,
  }
}

function rememberSession(response) {
  const id = response.body?.session?.id

  if (id) {
    fixtures.sessions.push(id)
  }
}

async function createSession(overrides = {}) {
  const response = await api(
    'admin',
    'post',
    '/sessions'
  ).send(scheduleData(overrides))

  rememberSession(response)

  expect(response.status).toBe(201)

  return response.body.session
}

function book(role, sessionId, extra = {}) {
  return api(
    role,
    'post',
    '/appointments'
  ).send({
    sessionId,
    ...extra,
  })
}

function cancel(role, appointmentId) {
  return api(
    role,
    'patch',
    `/appointments/${appointmentId}/cancel`
  )
}

async function sessionState(sessionId) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      appointments: {
        orderBy: { serial: 'asc' },
      },
    },
  })

  expect(session).not.toBeNull()

  return session
}

function activeAppointments(session) {
  return session.appointments.filter(
    appointment =>
      appointment.status !== 'CANCELLED'
  )
}

function expectError(response, status, code) {
  expect(response.status).toBe(status)

  if (code) {
    expect(response.body.code).toBe(code)
  }
}

beforeAll(async () => {
  const database = new URL(
    process.env.DATABASE_URL
  )

  if (
    process.env.NODE_ENV !== 'test' ||
    database.pathname !== '/mediflow_test' ||
    !['localhost', '127.0.0.1'].includes(
      database.hostname
    )
  ) {
    throw new Error(
      'Unsafe integration test database'
    )
  }

  await prisma.$connect()

  // Reuse tokens to avoid exceeding login limits.
  for (const role of Object.keys(accounts)) {
    tokens[role] = await login(role)
  }

  dhaka = await prisma.branch.findUnique({
    where: { name: 'Dhaka Branch' },
  })

  mymensingh = await prisma.branch.findUnique({
    where: { name: 'Mymensingh Branch' },
  })

  doctor = await prisma.doctor.findFirst({
    where: {
      user: {
        email: 'doctor@mediflow.demo',
      },
    },
  })

  secondDoctor = await prisma.doctor.findFirst({
    where: {
      user: {
        email: 'doctor2@mediflow.demo',
      },
    },
  })

  patientA = await prisma.patient.findFirst({
    where: {
      user: {
        email: 'patient@mediflow.demo',
      },
    },
  })

  patientB = await prisma.patient.findFirst({
    where: {
      user: {
        email: 'patient2@mediflow.demo',
      },
    },
  })

  for (const fixture of [
    dhaka,
    mymensingh,
    doctor,
    secondDoctor,
    patientA,
    patientB,
  ]) {
    expect(fixture).not.toBeNull()
  }
})

afterAll(async () => {
  try {
    // Delete only records created by this test run.
    await prisma.$transaction(async tx => {
      await cleanupAppointmentActivity(
        tx,
        fixtures.sessions
      )

      await cleanupAdministrativeActivity(
        tx,
        {
          sessionIds: fixtures.sessions,
          patientIds: fixtures.patients,
        }
      )

      await tx.appointment.deleteMany({
        where: {
          sessionId: {
            in: fixtures.sessions,
          },
        },
      })

      await tx.session.deleteMany({
        where: {
          id: {
            in: fixtures.sessions,
          },
        },
      })

      await tx.patient.deleteMany({
        where: {
          id: {
            in: fixtures.patients,
          },
        },
      })
    })

    console.log(
      '[SQA] Integration test fixtures cleaned up'
    )
  } finally {
    await prisma.$disconnect()
  }
})

describe('Patient and branch integration', () => {

  it('INT-01: Receptionist can register a patient',
    async () => {
      const response = await api(
        'reception',
        'post',
        '/patients'
      ).send({
        name: `SQA Patient ${runId}`,
        phone: '01700000001',
        dateOfBirth: '1995-01-01',
      })

      if (response.body?.patient?.id) {
        fixtures.patients.push(
          response.body.patient.id
        )
      }

      expect(response.status).toBe(201)

      const patient = await prisma.patient.findUnique({
        where: {
          id: response.body.patient.id,
        },
      })

      expect(patient.name).toBe(
        `SQA Patient ${runId}`
      )

      expect(patient.userId).toBeNull()
    }
  )

  it('INT-02: Invalid patient information is rejected',
    async () => {
      const response = await api(
        'reception',
        'post',
        '/patients'
      ).send({
        name: 'X',
        phone: 'invalid',
        dateOfBirth: '2099-01-01',
      })

      if (response.body?.patient?.id) {
        fixtures.patients.push(
          response.body.patient.id
        )
      }

      expectError(
        response,
        400,
        'VALIDATION_ERROR'
      )
    }
  )

  it('INT-03: Receptionist can search patients',
    async () => {
      const response = await api(
        'reception',
        'get',
        '/patients'
      ).query({
        q: patientA.name,
      })

      expect(response.status).toBe(200)

      expect(
        response.body.patients.some(
          patient => patient.id === patientA.id
        )
      ).toBe(true)
    }
  )

  it('INT-04: Patient cannot access patient directory',
    async () => {
      const response = await api(
        'patient',
        'get',
        '/patients'
      ).query({
        q: 'Rahim',
      })

      expect(response.status).toBe(403)
    }
  )

  it('INT-05: Receptionist sees only assigned branches',
    async () => {
      const response = await api(
        'reception',
        'get',
        '/branches'
      )

      expect(response.status).toBe(200)

      const ids = response.body.branches.map(
        branch => branch.id
      )

      expect(ids).toContain(dhaka.id)
      expect(ids).not.toContain(mymensingh.id)
    }
  )

})

describe('Consultation session integration', () => {

  it('INT-06: Admin can create a consultation session',
    async () => {
      const session = await createSession({
        capacity: 10,
      })

      expect(session.status).toBe('OPEN')
      expect(session.capacity).toBe(10)
      expect(session.booked).toBe(0)
      expect(session.available).toBe(10)
      expect(session.nextSerial).toBe(1)

      const stored = await sessionState(session.id)

      expect(stored.capacity).toBe(10)
      expect(stored.appointments).toHaveLength(0)
    }
  )

  it('INT-07: Invalid session capacity is rejected',
    async () => {
      const response = await api(
        'admin',
        'post',
        '/sessions'
      ).send(scheduleData({
        capacity: 0,
      }))

      rememberSession(response)

      expectError(
        response,
        400,
        'VALIDATION_ERROR'
      )
    }
  )

  it('INT-08: Overlapping doctor schedule is rejected',
    async () => {
      const data = scheduleData()

      const first = await api(
        'admin',
        'post',
        '/sessions'
      ).send(data)

      rememberSession(first)

      expect(first.status).toBe(201)

      const second = await api(
        'admin',
        'post',
        '/sessions'
      ).send({
        ...data,
        branchId: mymensingh.id,
      })

      rememberSession(second)

      expectError(
        second,
        409,
        'SESSION_OVERLAP'
      )
    }
  )

  it('INT-09: Concurrent overlapping sessions are prevented',
    async () => {
      const data = scheduleData()

      const responses = await Promise.all([
        api(
          'admin',
          'post',
          '/sessions'
        ).send(data),

        api(
          'admin',
          'post',
          '/sessions'
        ).send({
          ...data,
          branchId: mymensingh.id,
        }),
      ])

      responses.forEach(rememberSession)

      expect(
        responses.map(r => r.status)
          .sort((a, b) => a - b)
      ).toEqual([201, 409])

      const rejected = responses.find(
        response => response.status === 409
      )

      expect(
        rejected.body.code
      ).toBe('SESSION_OVERLAP')

      const count = await prisma.session.count({
        where: {
          doctorId: data.doctorId,
          startsAt: new Date(data.startsAt),
          endsAt: new Date(data.endsAt),
          status: {
            not: 'CANCELLED',
          },
        },
      })

      expect(count).toBe(1)
    }
  )

  it('INT-10: Patient cannot create sessions',
    async () => {
      const response = await api(
        'patient',
        'post',
        '/sessions'
      ).send(scheduleData())

      rememberSession(response)

      expect(response.status).toBe(403)
    }
  )

})

describe('Appointment booking integration', () => {

  it('INT-11: Patient can book an appointment',
    async () => {
      const session = await createSession()

      const response = await book(
        'patient',
        session.id
      )

      expect(response.status).toBe(201)

      const appointment = response.body.appointment

      expect(appointment.patientId).toBe(patientA.id)
      expect(appointment.serial).toBe(1)
      expect(appointment.status).toBe('BOOKED')

      const stored = await sessionState(session.id)

      expect(stored.appointments).toHaveLength(1)
      expect(stored.nextSerial).toBe(2)
    }
  )

  it('INT-12: Duplicate appointment is rejected',
    async () => {
      const session = await createSession()

      const first = await book(
        'patient',
        session.id
      )

      expect(first.status).toBe(201)

      const second = await book(
        'patient',
        session.id
      )

      expectError(
        second,
        409,
        'DUPLICATE_APPOINTMENT'
      )

      const stored = await sessionState(session.id)

      expect(stored.appointments).toHaveLength(1)
      expect(stored.nextSerial).toBe(2)
    }
  )

  it('INT-13: Concurrent duplicate booking is prevented',
    async () => {
      const session = await createSession()

      const responses = await Promise.all([
        book('patient', session.id),
        book('patient', session.id),
      ])

      expect(
        responses.map(r => r.status)
          .sort((a, b) => a - b)
      ).toEqual([201, 409])

      const rejected = responses.find(
        response => response.status === 409
      )

      expect(
        rejected.body.code
      ).toBe('DUPLICATE_APPOINTMENT')

      const stored = await sessionState(session.id)

      expect(stored.appointments).toHaveLength(1)
      expect(stored.nextSerial).toBe(2)
    }
  )

  it('INT-14: Concurrent booking cannot exceed capacity',
    async () => {
      const session = await createSession({
        capacity: 1,
      })

      const responses = await Promise.all([
        book('patient', session.id),
        book('patient2', session.id),
      ])

      expect(
        responses.map(r => r.status)
          .sort((a, b) => a - b)
      ).toEqual([201, 409])

      const rejected = responses.find(
        response => response.status === 409
      )

      expect(
        rejected.body.code
      ).toBe('SESSION_FULL')

      const stored = await sessionState(session.id)

      expect(activeAppointments(stored))
        .toHaveLength(1)

      expect(stored.appointments).toHaveLength(1)
      expect(stored.nextSerial).toBe(2)

      console.log(
        '[SQA] Last-slot race:',
        '1 successful booking,',
        '1 rejected booking,',
        '0 overbookings'
      )
    }
  )

  it('INT-15: Concurrent bookings receive unique serials',
    async () => {
      const session = await createSession({
        capacity: 2,
      })

      const responses = await Promise.all([
        book('patient', session.id),
        book('patient2', session.id),
      ])

      expect(
        responses.map(r => r.status)
      ).toEqual([201, 201])

      const stored = await sessionState(session.id)

      expect(stored.appointments).toHaveLength(2)

      expect(
        stored.appointments.map(
          appointment => appointment.serial
        )
      ).toEqual([1, 2])

      expect(stored.nextSerial).toBe(3)
    }
  )

})

describe('Appointment cancellation integration', () => {

  it('INT-16: Cancellation releases capacity',
    async () => {
      const session = await createSession({
        capacity: 1,
      })

      const first = await book(
        'patient',
        session.id
      )

      expect(first.status).toBe(201)

      const full = await book(
        'patient2',
        session.id
      )

      expectError(full, 409, 'SESSION_FULL')

      const cancelled = await cancel(
        'patient',
        first.body.appointment.id
      )

      expect(cancelled.status).toBe(200)

      expect(
        cancelled.body.appointment.status
      ).toBe('CANCELLED')

      const second = await book(
        'patient2',
        session.id
      )

      expect(second.status).toBe(201)

      const stored = await sessionState(session.id)

      expect(activeAppointments(stored))
        .toHaveLength(1)

      expect(stored.appointments).toHaveLength(2)
    }
  )

  it('INT-17: Cancelled appointment serial is not reused',
    async () => {
      const session = await createSession({
        capacity: 1,
      })

      const first = await book(
        'patient',
        session.id
      )

      expect(first.status).toBe(201)
      expect(first.body.appointment.serial).toBe(1)

      const cancelled = await cancel(
        'patient',
        first.body.appointment.id
      )

      expect(cancelled.status).toBe(200)

      const second = await book(
        'patient2',
        session.id
      )

      expect(second.status).toBe(201)
      expect(second.body.appointment.serial).toBe(2)

      const stored = await sessionState(session.id)

      expect(stored.nextSerial).toBe(3)

      expect(
        stored.appointments.map(a => a.serial)
      ).toEqual([1, 2])
    }
  )

  it('INT-18: Repeated cancellation is harmless',
    async () => {
      const session = await createSession()

      const booked = await book(
        'patient',
        session.id
      )

      expect(booked.status).toBe(201)

      const id = booked.body.appointment.id

      const responses = await Promise.all([
        cancel('patient', id),
        cancel('patient', id),
      ])

      expect(
        responses.map(r => r.status)
      ).toEqual([200, 200])

      for (const response of responses) {
        expect(
          response.body.appointment.status
        ).toBe('CANCELLED')
      }

      const stored = await sessionState(session.id)

      expect(stored.appointments).toHaveLength(1)

      expect(activeAppointments(stored))
        .toHaveLength(0)

      expect(stored.nextSerial).toBe(2)
    }
  )

  it('INT-19: Patient cannot cancel another appointment',
    async () => {
      const session = await createSession()

      const booked = await book(
        'patient',
        session.id
      )

      expect(booked.status).toBe(201)

      const response = await cancel(
        'patient2',
        booked.body.appointment.id
      )

      expectError(
        response,
        403,
        'ACCESS_DENIED'
      )

      const stored = await sessionState(session.id)

      expect(
        stored.appointments[0].status
      ).toBe('BOOKED')
    }
  )

})

describe('Appointment authorization integration', () => {

  it('INT-20: Patient cannot impersonate another patient',
    async () => {
      const session = await createSession()

      const response = await book(
        'patient',
        session.id,
        {
          patientId: patientB.id,
        }
      )

      expectError(
        response,
        403,
        'ACCESS_DENIED'
      )

      const stored = await sessionState(session.id)

      expect(stored.appointments).toHaveLength(0)
      expect(stored.nextSerial).toBe(1)
    }
  )

  it('INT-21: Receptionist cannot book in another branch',
    async () => {
      const session = await createSession({
        branchId: mymensingh.id,
        doctorId: secondDoctor.id,
      })

      const response = await book(
        'reception',
        session.id,
        {
          patientId: patientA.id,
        }
      )

      expectError(
        response,
        403,
        'BRANCH_ACCESS_DENIED'
      )

      const stored = await sessionState(session.id)

      expect(stored.appointments).toHaveLength(0)
    }
  )

  it('INT-22: Doctor cannot create appointments',
    async () => {
      const session = await createSession()

      const response = await book(
        'doctor',
        session.id,
        {
          patientId: patientA.id,
        }
      )

      expect(response.status).toBe(403)

      const stored = await sessionState(session.id)

      expect(stored.appointments).toHaveLength(0)
    }
  )

  it('INT-23: Patient can only list own appointments',
    async () => {
      const session = await createSession()

      const first = await book(
        'patient',
        session.id
      )

      const second = await book(
        'patient2',
        session.id
      )

      expect(first.status).toBe(201)
      expect(second.status).toBe(201)

      const response = await api(
        'patient',
        'get',
        '/appointments'
      ).query({
        sessionId: session.id,
      })

      expect(response.status).toBe(200)

      expect(
        response.body.appointments
      ).toHaveLength(1)

      expect(
        response.body.appointments[0].patientId
      ).toBe(patientA.id)
    }
  )

  it('INT-24: Receptionist cannot list another branch',
    async () => {
      const session = await createSession({
        branchId: mymensingh.id,
        doctorId: secondDoctor.id,
      })

      const booked = await book(
        'patient',
        session.id
      )

      expect(booked.status).toBe(201)

      const response = await api(
        'reception',
        'get',
        '/appointments'
      ).query({
        sessionId: session.id,
      })

      expect(response.status).toBe(200)

      expect(
        response.body.appointments
      ).toHaveLength(0)
    }
  )

  it('INT-25: Closed sessions reject new bookings',
    async () => {
      const session = await createSession()

      // Establish a closed-session test fixture.
      await prisma.session.update({
        where: {
          id: session.id,
        },
        data: {
          status: 'CLOSED',
        },
      })

      const response = await book(
        'patient',
        session.id
      )

      expectError(
        response,
        409,
        'SESSION_NOT_OPEN'
      )

      const stored = await sessionState(session.id)

      expect(stored.appointments).toHaveLength(0)
      expect(stored.nextSerial).toBe(1)
    }
  )

})

describe('Administrative activity integration', () => {

  async function getActor(role) {
    return prisma.user.findUniqueOrThrow({
      where: {
        email: accounts[role][0],
      },
    })
  }

  function registrationData() {
    const digits = randomUUID()
      .replace(/\D/g, '')
      .padEnd(8, '0')
      .slice(0, 8)

    return {
      name: `SQA Patient ${randomUUID()}`,
      phone: `018${digits}`,
      dateOfBirth: '1995-01-01',
    }
  }

  it('ACTADM-01: Session creation generates an audit record',
    async () => {
      const actor = await getActor('admin')

      const response = await api(
        'admin',
        'post',
        '/sessions'
      ).send(scheduleData())

      rememberSession(response)

      expect(response.status).toBe(201)

      const logs = await prisma.auditLog.findMany({
        where: {
          action: 'SESSION_CREATED',
          entity: 'Session',
          entityId: response.body.session.id,
        },
      })

      expect(logs).toHaveLength(1)
      expect(logs[0].actorId).toBe(actor.id)
      expect(logs[0].details).toBeNull()

      console.log(
        '[SQA] Session creation audit verified'
      )
    }
  )

  it.each([
    ['ACTADM-02', 'reception'],
    ['ACTADM-03', 'admin'],
  ])(
    '%s: Patient registration by %s generates a private audit record',
    async (_id, role) => {
      const actor = await getActor(role)
      const data = registrationData()

      const response = await api(
        role,
        'post',
        '/patients'
      ).send(data)

      if (response.body?.patient?.id) {
        fixtures.patients.push(
          response.body.patient.id
        )
      }

      expect(response.status).toBe(201)

      const logs = await prisma.auditLog.findMany({
        where: {
          action: 'PATIENT_REGISTERED',
          entity: 'Patient',
          entityId: response.body.patient.id,
        },
      })

      expect(logs).toHaveLength(1)
      expect(logs[0].actorId).toBe(actor.id)
      expect(logs[0].details).toBeNull()

      const serialized = JSON.stringify(logs[0])

      expect(serialized).not.toContain(data.name)
      expect(serialized).not.toContain(data.phone)
      expect(serialized).not.toContain(
        data.dateOfBirth
      )

      console.log(
        '[SQA] Patient registration audit verified'
      )
    }
  )

  it.each([
    [
      'ACTADM-04',
      'reception',
      '/sessions',
      'SESSION_CREATED',
    ],
    [
      'ACTADM-05',
      'patient',
      '/patients',
      'PATIENT_REGISTERED',
    ],
  ])(
    '%s: Unauthorized operation generates no audit record',
    async (_id, role, endpoint, action) => {
      const actor = await getActor(role)

      const where = {
        actorId: actor.id,
        action,
      }

      const before = await prisma.auditLog.count({
        where,
      })

      const data =
        endpoint === '/sessions'
          ? scheduleData()
          : registrationData()

      const response = await api(
        role,
        'post',
        endpoint
      ).send(data)

      rememberSession(response)

      if (response.body?.patient?.id) {
        fixtures.patients.push(
          response.body.patient.id
        )
      }

      expect(response.status).toBe(403)

      const after = await prisma.auditLog.count({
        where,
      })

      expect(after).toBe(before)
    }
  )

  it('ACTADM-06: Audit failure rolls back session creation',
    async () => {
      const { createSession } =
        await import(
          '../src/modules/sessions/sessions.service.js'
        )

      const data = scheduleData()

      const actor = {
        id: randomUUID(),
        role: 'ADMIN',
      }

      const where = {
        doctorId: data.doctorId,
        branchId: data.branchId,
        startsAt: new Date(data.startsAt),
      }

      try {
        await expect(
          createSession(data, actor)
        ).rejects.toMatchObject({
          code: 'P2003',
        })

        expect(
          await prisma.session.count({ where })
        ).toBe(0)

        console.log(
          '[SQA] Session creation rollback verified'
        )

      } finally {
        const remaining =
          await prisma.session.findMany({
            where,
            select: { id: true },
          })

        fixtures.sessions.push(
          ...remaining.map(item => item.id)
        )
      }
    }
  )

  it('ACTADM-07: Audit failure rolls back patient registration',
    async () => {
      const { createPatient } =
        await import(
          '../src/modules/patients/patients.service.js'
        )

      const data = registrationData()

      const actor = {
        id: randomUUID(),
        role: 'ADMIN',
      }

      const where = {
        name: data.name,
        phone: data.phone,
      }

      try {
        await expect(
          createPatient(data, actor)
        ).rejects.toMatchObject({
          code: 'P2003',
        })

        expect(
          await prisma.patient.count({ where })
        ).toBe(0)

        console.log(
          '[SQA] Patient registration rollback verified'
        )

      } finally {
        const remaining =
          await prisma.patient.findMany({
            where,
            select: { id: true },
          })

        fixtures.patients.push(
          ...remaining.map(item => item.id)
        )
      }
    }
  )

})
