import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  vi,
} from 'vitest'

import { randomUUID } from 'node:crypto'
import request from 'supertest'

import app from '../src/app.js'
import prisma from '../src/config/prisma.js'

import {
  createAppointment,
} from '../src/modules/appointments/appointments.service.js'

import * as activityService
  from '../src/modules/activity/activity.service.js'

import {
  cleanupAppointmentActivity,
} from './helpers/activity-cleanup.js'

const tokens = {}
const users = {}
const sessionIds = []
const temporaryPatients = []
const attemptedNotificationIds = []

let branch
let doctor
let patient

let scheduleOffset = 0

const accounts = {
  patient: [
    'patient@mediflow.demo',
    'DemoPatient123!',
  ],

  patient2: [
    'patient2@mediflow.demo',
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
}

async function login(role) {
  const [email, password] = accounts[role]

  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password })

  expect(response.status).toBe(200)

  return response.body.token
}

function api(role, method, path) {
  return request(app)[method](`/api${path}`)
    .set(
      'Authorization',
      `Bearer ${tokens[role]}`
    )
}

async function createSession() {
  scheduleOffset += 1

  const startsAt = new Date(
    Date.now() +
    (120 + scheduleOffset) * 86400000
  )

  const session = await prisma.session.create({
    data: {
      branchId: branch.id,
      doctorId: doctor.id,
      startsAt,

      endsAt: new Date(
        startsAt.getTime() + 7200000
      ),

      capacity: 5,
      nextSerial: 1,
      status: 'OPEN',
    },
  })

  sessionIds.push(session.id)

  return session
}

async function activateSession(sessionId) {
  const now = Date.now()

  await prisma.session.update({
    where: {
      id: sessionId,
    },

    data: {
      startsAt: new Date(now - 3600000),
      endsAt: new Date(now + 3600000),
    },
  })
}

async function book(sessionId) {
  const response = await api(
    'patient',
    'post',
    '/appointments'
  ).send({
    sessionId,
  })

  expect(response.status).toBe(201)

  return response.body.appointment
}

function checkIn(appointmentId, role = 'reception') {
  return api(
    role,
    'patch',
    `/queue/appointments/${appointmentId}/check-in`
  )
}

function cancel(appointmentId) {
  return api(
    'patient',
    'patch',
    `/appointments/${appointmentId}/cancel`
  )
}

function callNext(sessionId) {
  return api(
    'doctor',
    'post',
    `/queue/sessions/${sessionId}/call-next`
  )
}

function complete(appointmentId) {
  return api(
    'doctor',
    'patch',
    `/queue/appointments/${appointmentId}/complete`
  )
}

function noShow(appointmentId) {
  return api(
    'reception',
    'patch',
    `/queue/appointments/${appointmentId}/no-show`
  )
}

async function prepare(status = 'BOOKED') {
  const session = await createSession()

  const appointment = await book(session.id)

  if (status === 'BOOKED') {
    return appointment
  }

  if (status === 'CANCELLED') {
    expect(
      (await cancel(appointment.id)).status
    ).toBe(200)

    return appointment
  }

  await activateSession(session.id)

  if (status === 'NO_SHOW') {
    expect(
      (await noShow(appointment.id)).status
    ).toBe(200)

    return appointment
  }

  expect(
    (await checkIn(appointment.id)).status
  ).toBe(200)

  if (status === 'CHECKED_IN') {
    return appointment
  }

  expect(
    (await callNext(session.id)).status
  ).toBe(200)

  if (status === 'IN_CONSULTATION') {
    return appointment
  }

  expect(
    (await complete(appointment.id)).status
  ).toBe(200)

  return appointment
}

async function getActivities(appointmentId) {
  return prisma.auditLog.findMany({
    where: {
      entity: 'Appointment',
      entityId: appointmentId,
    },
  })
}

async function getNotificationCount(userId) {
  return prisma.notification.count({
    where: { userId },
  })
}

async function expectActivity(
  appointment,
  action,
  actorRole,
  status,
  title
) {
  const records =
    await prisma.auditLog.findMany({
      where: {
        entity: 'Appointment',
        entityId: appointment.id,
        action,
      },
    })

  expect(records).toHaveLength(1)

  const audit = records[0]

  expect(audit.actorId)
    .toBe(users[actorRole].id)

  expect(audit.details.status)
    .toBe(status)

  expect(audit.details.sessionId)
    .toBe(appointment.sessionId)

  expect(audit.details.notificationId)
    .toBeTypeOf('string')

  const notification =
    await prisma.notification.findUnique({
      where: {
        id: audit.details.notificationId,
      },
    })

  expect(notification).not.toBeNull()

  expect(notification.userId)
    .toBe(users.patient.id)

  expect(notification.title)
    .toBe(title)

  expect(notification.message)
    .toContain(String(appointment.serial))

  expect(notification.readAt).toBeNull()

  return {
    audit,
    notification,
  }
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
      'Unsafe activity test database'
    )
  }

  await prisma.$connect()

  for (const role of Object.keys(accounts)) {
    tokens[role] = await login(role)

    users[role] =
      await prisma.user.findUniqueOrThrow({
        where: {
          email: accounts[role][0],
        },

        select: {
          id: true,
          role: true,
          name: true,
          email: true,
          isActive: true,
        },
      })
  }

  branch =
    await prisma.branch.findUniqueOrThrow({
      where: {
        name: 'Dhaka Branch',
      },
    })

  doctor =
    await prisma.doctor.findUniqueOrThrow({
      where: {
        userId: users.doctor.id,
      },
    })

  patient =
    await prisma.patient.findUniqueOrThrow({
      where: {
        userId: users.patient.id,
      },
    })
})

afterAll(async () => {
  try {
    await prisma.$transaction(async tx => {
      await cleanupAppointmentActivity(
        tx,
        sessionIds
      )

      if (attemptedNotificationIds.length > 0) {
        await tx.notification.deleteMany({
          where: {
            id: {
              in: attemptedNotificationIds,
            },
          },
        })
      }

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

      await tx.patient.deleteMany({
        where: {
          id: {
            in: temporaryPatients,
          },
        },
      })
    })

    console.log(
      '[SQA] Activity fixtures cleaned up'
    )
  } finally {
    await prisma.$disconnect()
  }
})

describe('Transactional appointment activities', () => {

  it(
    'ACT-01: Booking persists notification and audit',
    async () => {
      const appointment = await prepare()

      await expectActivity(
        appointment,
        'APPOINTMENT_BOOKED',
        'patient',
        'BOOKED',
        'Appointment confirmed'
      )
    }
  )

  it(
    'ACT-02: Cancellation persists notification and audit',
    async () => {
      const appointment =
        await prepare('CANCELLED')

      await expectActivity(
        appointment,
        'APPOINTMENT_CANCELLED',
        'patient',
        'CANCELLED',
        'Appointment cancelled'
      )
    }
  )

  it(
    'ACT-03: Check-in persists notification and audit',
    async () => {
      const appointment =
        await prepare('CHECKED_IN')

      await expectActivity(
        appointment,
        'PATIENT_CHECKED_IN',
        'reception',
        'CHECKED_IN',
        'Check-in successful'
      )
    }
  )

  it(
    'ACT-04: Call Next persists notification and audit',
    async () => {
      const appointment =
        await prepare('IN_CONSULTATION')

      await expectActivity(
        appointment,
        'PATIENT_CALLED',
        'doctor',
        'IN_CONSULTATION',
        "It's your turn"
      )
    }
  )

  it(
    'ACT-05: Completion persists notification and audit',
    async () => {
      const appointment =
        await prepare('COMPLETED')

      await expectActivity(
        appointment,
        'CONSULTATION_COMPLETED',
        'doctor',
        'COMPLETED',
        'Consultation completed'
      )

      expect(
        await getActivities(appointment.id)
      ).toHaveLength(4)
    }
  )

  it(
    'ACT-06: No-show persists notification and audit',
    async () => {
      const appointment =
        await prepare('NO_SHOW')

      await expectActivity(
        appointment,
        'APPOINTMENT_NO_SHOW',
        'reception',
        'NO_SHOW',
        'Appointment status updated'
      )
    }
  )

  it(
    'ACT-07: Idempotent retries do not duplicate activity',
    async () => {
      const scenarios = [
        ['CANCELLED', cancel],
        ['CHECKED_IN', checkIn],
        ['COMPLETED', complete],
        ['NO_SHOW', noShow],
      ]

      for (const [status, operation] of scenarios) {
        const appointment =
          await prepare(status)

        const before =
          await getActivities(appointment.id)

        const notificationsBefore =
          await getNotificationCount(
            users.patient.id
          )

        const response =
          await operation(appointment.id)

        expect(response.status).toBe(200)

        const after =
          await getActivities(appointment.id)

        expect(after).toHaveLength(
          before.length
        )

        expect(
          await getNotificationCount(
            users.patient.id
          )
        ).toBe(notificationsBefore)
      }

      console.log(
        '[SQA] Idempotent retries produced no duplicate activities'
      )
    }
  )

  it(
    'ACT-08: Rejected operations create no activity',
    async () => {
      const appointment = await prepare()

      const notificationsBefore =
        await getNotificationCount(
          users.patient.id
        )

      const response =
        await checkIn(
          appointment.id,
          'patient2'
        )

      expect(response.status).toBe(403)

      expect(
        await getActivities(appointment.id)
      ).toHaveLength(1)

      expect(
        await getNotificationCount(
          users.patient.id
        )
      ).toBe(notificationsBefore)

      const stored =
        await prisma.appointment.findUnique({
          where: {
            id: appointment.id,
          },
        })

      expect(stored.status).toBe('BOOKED')
    }
  )

  it.each([
    ['ACT-09', 'audit'],
    ['ACT-10', 'notification'],
  ])(
    '%s: Rolls back booking after %s persistence failure',
    async (testId, failingRecord) => {
      const session = await createSession()

      const original =
        activityService.recordAppointmentActivity

      let attemptedAppointmentId
      let attemptedNotificationId

      const missingUserId = randomUUID()

      const spy = vi.spyOn(
        activityService,
        'recordAppointmentActivity'
      ).mockImplementationOnce(
        async (tx, appointment, actor) => {
          attemptedAppointmentId =
            appointment.id

          const transaction = {
            patient: tx.patient,

            auditLog: {
              create: args => {
                attemptedNotificationId =
                  args.data.details.notificationId

                attemptedNotificationIds.push(
                  attemptedNotificationId
                )

                return tx.auditLog.create({
                  ...args,

                  data: {
                    ...args.data,

                    actorId:
                      failingRecord === 'audit'
                        ? missingUserId
                        : args.data.actorId,
                  },
                })
              },
            },

            notification: {
              create: args =>
                tx.notification.create({
                  ...args,

                  data: {
                    ...args.data,

                    userId:
                      failingRecord === 'notification'
                        ? missingUserId
                        : args.data.userId,
                  },
                }),
            },
          }

          return original(
            transaction,
            appointment,
            actor
          )
        }
      )

      try {
        await expect(
          createAppointment(
            {
              sessionId: session.id,
            },
            users.patient
          )
        ).rejects.toMatchObject({
          code: 'P2003',
        })

        expect(spy).toHaveBeenCalledTimes(1)
      } finally {
        spy.mockRestore()
      }

      expect(attemptedAppointmentId)
        .toBeTypeOf('string')

      expect(attemptedNotificationId)
        .toBeTypeOf('string')

      const stored =
        await prisma.session.findUnique({
          where: {
            id: session.id,
          },

          include: {
            appointments: true,
          },
        })

      expect(stored.appointments)
        .toHaveLength(0)

      expect(stored.nextSerial).toBe(1)

      expect(
        await getActivities(
          attemptedAppointmentId
        )
      ).toHaveLength(0)

      expect(
        await prisma.notification.findUnique({
          where: {
            id: attemptedNotificationId,
          },
        })
      ).toBeNull()

      console.log(
        `[SQA] ${testId}: Database rollback verified for ${failingRecord} failure`
      )
    }
  )

  it(
    'ACT-11: Walk-in booking creates audit without account notification',
    async () => {
      const session = await createSession()

      const walkIn =
        await prisma.patient.create({
          data: {
            name: 'SQA Activity Walk-in',
            phone: '01000000000',
            dateOfBirth: new Date(
              '1990-01-01T00:00:00.000Z'
            ),
          },
        })

      temporaryPatients.push(walkIn.id)

      expect(walkIn.userId).toBeNull()

      const response =
        await api(
          'reception',
          'post',
          '/appointments'
        ).send({
          sessionId: session.id,
          patientId: walkIn.id,
        })

      expect(response.status).toBe(201)

      const records =
        await getActivities(
          response.body.appointment.id
        )

      expect(records).toHaveLength(1)

      expect(records[0].action)
        .toBe('APPOINTMENT_BOOKED')

      expect(records[0].actorId)
        .toBe(users.reception.id)

      expect(
        records[0].details.notificationId
      ).toBeUndefined()
    }
  )

  it(
    'ACT-12: Concurrent operations record only the successful transition',
    async () => {
      const appointment = await prepare()

      await activateSession(
        appointment.sessionId
      )

      const notificationsBefore =
        await getNotificationCount(
          users.patient.id
        )

      const results = await Promise.all([
        checkIn(appointment.id),
        cancel(appointment.id),
      ])

      expect(
        results
          .map(response => response.status)
          .sort((a, b) => a - b)
      ).toEqual([200, 409])

      const records =
        await getActivities(appointment.id)

      expect(records).toHaveLength(2)

      const transition = records.find(
        record =>
          record.action !== 'APPOINTMENT_BOOKED'
      )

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

      expect(transition.details.status)
        .toBe(stored.status)

      const notification =
        await prisma.notification.findUnique({
          where: {
            id: transition.details.notificationId,
          },
        })

      expect(notification).not.toBeNull()

      expect(notification.userId)
        .toBe(users.patient.id)

      expect(
        await getNotificationCount(
          users.patient.id
        )
      ).toBe(notificationsBefore + 1)

      console.log(
        '[SQA] Concurrent transition: one success, one rejection, one activity'
      )
    }
  )
})
