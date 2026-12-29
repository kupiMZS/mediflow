import { recordAppointmentActivity } from '../activity/activity.service.js'

import { Prisma } from '@prisma/client'

import prisma from '../../config/prisma.js'
import ApiError from '../../utils/ApiError.js'

import {
  APPOINTMENT_STATUS,
  assertTransition,
} from './queue.rules.js'

import {
  lockSession,
  assertQueueAccess,
  assertSessionAvailable,
} from './queue.access.js'

const transactionOptions = {
  isolationLevel:
    Prisma.TransactionIsolationLevel.ReadCommitted,
  maxWait: 5000,
  timeout: 10000,
}

const queueAppointmentInclude = {
  patient: {
    select: {
      id: true,
      name: true,
    },
  },

  session: {
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      status: true,

      branch: {
        select: {
          id: true,
          name: true,
        },
      },

      doctor: {
        select: {
          id: true,
          specialization: true,

          user: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  },
}

async function getLockedAppointment(
  tx,
  appointmentId,
  user
) {
  const reference = await tx.appointment.findUnique({
    where: {
      id: appointmentId,
    },

    select: {
      sessionId: true,
    },
  })

  if (!reference) {
    throw new ApiError(
      404,
      'Appointment not found',
      'APPOINTMENT_NOT_FOUND'
    )
  }

  const session = await lockSession(
    tx,
    reference.sessionId
  )

  await assertQueueAccess(
    tx,
    user,
    session
  )

  const appointment = await tx.appointment.findUnique({
    where: {
      id: appointmentId,
    },

    include: queueAppointmentInclude,
  })

  if (!appointment) {
    throw new ApiError(
      404,
      'Appointment not found',
      'APPOINTMENT_NOT_FOUND'
    )
  }

  return {
    appointment,
    session,
  }
}

export async function checkInAppointment(
  appointmentId,
  user
) {
  if (user.role !== 'RECEPTIONIST') {
    throw new ApiError(
      403,
      'Only receptionists can check in patients',
      'QUEUE_ACCESS_DENIED'
    )
  }

  return prisma.$transaction(
    async (tx) => {
      const {
        appointment,
        session,
      } = await getLockedAppointment(
        tx,
        appointmentId,
        user
      )

      if (
        appointment.status ===
        APPOINTMENT_STATUS.CHECKED_IN
      ) {
        return appointment
      }

      assertSessionAvailable(session)

      assertTransition(
        appointment.status,
        APPOINTMENT_STATUS.CHECKED_IN,
        user.role
      )

      const updatedAppointment = await tx.appointment.update({
        where: {
          id: appointmentId,
        },

        data: {
          status:
            APPOINTMENT_STATUS.CHECKED_IN,

          checkedInAt: new Date(),
        },

        include: queueAppointmentInclude,
      })

      await recordAppointmentActivity(
        tx,
        updatedAppointment,
        user
      )

      return updatedAppointment
    },

    transactionOptions
  )
}

export async function callNextPatient(
  sessionId,
  user
) {
  if (user.role !== 'DOCTOR') {
    throw new ApiError(
      403,
      'Only doctors can call the next patient',
      'QUEUE_ACCESS_DENIED'
    )
  }

  return prisma.$transaction(
    async (tx) => {
      const session = await lockSession(
        tx,
        sessionId
      )

      await assertQueueAccess(
        tx,
        user,
        session
      )

      assertSessionAvailable(session)

      if (session.startsAt > new Date()) {
        throw new ApiError(
          409,
          'Consultation session has not started',
          'SESSION_NOT_STARTED'
        )
      }

      const activeAppointment =
        await tx.appointment.findFirst({
          where: {
            sessionId,
            status:
              APPOINTMENT_STATUS.IN_CONSULTATION,
          },

          select: {
            id: true,
          },
        })

      if (activeAppointment) {
        throw new ApiError(
          409,
          'Complete the current consultation first',
          'CONSULTATION_IN_PROGRESS'
        )
      }

      const nextAppointment =
        await tx.appointment.findFirst({
          where: {
            sessionId,
            status:
              APPOINTMENT_STATUS.CHECKED_IN,
          },

          orderBy: {
            serial: 'asc',
          },
        })

      if (!nextAppointment) {
        throw new ApiError(
          409,
          'No checked-in patients are waiting',
          'QUEUE_EMPTY'
        )
      }

      assertTransition(
        nextAppointment.status,
        APPOINTMENT_STATUS.IN_CONSULTATION,
        user.role
      )

      const updatedAppointment = await tx.appointment.update({
        where: {
          id: nextAppointment.id,
        },

        data: {
          status:
            APPOINTMENT_STATUS.IN_CONSULTATION,

          calledAt: new Date(),
        },

        include: queueAppointmentInclude,
      })

      await recordAppointmentActivity(
        tx,
        updatedAppointment,
        user
      )

      return updatedAppointment
    },

    transactionOptions
  )
}

export async function completeConsultation(
  appointmentId,
  user
) {
  if (user.role !== 'DOCTOR') {
    throw new ApiError(
      403,
      'Only doctors can complete consultations',
      'QUEUE_ACCESS_DENIED'
    )
  }

  return prisma.$transaction(
    async (tx) => {
      const {
        appointment,
      } = await getLockedAppointment(
        tx,
        appointmentId,
        user
      )

      if (
        appointment.status ===
        APPOINTMENT_STATUS.COMPLETED
      ) {
        return appointment
      }

      assertTransition(
        appointment.status,
        APPOINTMENT_STATUS.COMPLETED,
        user.role
      )

      const updatedAppointment = await tx.appointment.update({
        where: {
          id: appointmentId,
        },

        data: {
          status:
            APPOINTMENT_STATUS.COMPLETED,

          completedAt: new Date(),
        },

        include: queueAppointmentInclude,
      })

      await recordAppointmentActivity(
        tx,
        updatedAppointment,
        user
      )

      return updatedAppointment
    },

    transactionOptions
  )
}

export async function markNoShow(
  appointmentId,
  user
) {
  if (
    !['DOCTOR', 'RECEPTIONIST']
      .includes(user.role)
  ) {
    throw new ApiError(
      403,
      'You cannot mark patients as absent',
      'QUEUE_ACCESS_DENIED'
    )
  }

  return prisma.$transaction(
    async (tx) => {
      const {
        appointment,
        session,
      } = await getLockedAppointment(
        tx,
        appointmentId,
        user
      )

      if (
        appointment.status ===
        APPOINTMENT_STATUS.NO_SHOW
      ) {
        return appointment
      }

      if (session.status === 'CANCELLED') {
        throw new ApiError(
          409,
          'The consultation session was cancelled',
          'SESSION_CANCELLED'
        )
      }

      if (session.startsAt > new Date()) {
        throw new ApiError(
          409,
          'Consultation session has not started',
          'SESSION_NOT_STARTED'
        )
      }

      assertTransition(
        appointment.status,
        APPOINTMENT_STATUS.NO_SHOW,
        user.role
      )

      const updatedAppointment = await tx.appointment.update({
        where: {
          id: appointmentId,
        },

        data: {
          status:
            APPOINTMENT_STATUS.NO_SHOW,
        },

        include: queueAppointmentInclude,
      })

      await recordAppointmentActivity(
        tx,
        updatedAppointment,
        user
      )

      return updatedAppointment
    },

    transactionOptions
  )
}

const ESTIMATED_CONSULTATION_MINUTES = 10

export async function getQueuePosition(
  appointmentId,
  user
) {
  if (user.role !== 'PATIENT') {
    throw new ApiError(
      403,
      'Patient queue access required',
      'QUEUE_ACCESS_DENIED'
    )
  }

  return prisma.$transaction(
    async (tx) => {
      const appointment =
        await tx.appointment.findUnique({
          where: {
            id: appointmentId,
          },

          select: {
            id: true,
            serial: true,
            status: true,
            checkedInAt: true,
            calledAt: true,
            completedAt: true,

            patient: {
              select: {
                userId: true,
              },
            },

            session: {
              select: {
                id: true,
                startsAt: true,
                endsAt: true,
                status: true,

                branch: {
                  select: {
                    id: true,
                    name: true,
                  },
                },

                doctor: {
                  select: {
                    specialization: true,

                    user: {
                      select: {
                        name: true,
                        isActive: true,
                      },
                    },
                  },
                },
              },
            },
          },
        })

      if (!appointment) {
        throw new ApiError(
          404,
          'Appointment not found',
          'APPOINTMENT_NOT_FOUND'
        )
      }

      if (
        appointment.patient.userId !== user.id
      ) {
        throw new ApiError(
          403,
          'You cannot access another patient’s queue',
          'QUEUE_ACCESS_DENIED'
        )
      }

      const sessionId = appointment.session.id

      const activeAppointment =
        await tx.appointment.findFirst({
          where: {
            sessionId,
            status: 'IN_CONSULTATION',
          },

          select: {
            id: true,
            serial: true,
          },
        })

      const waitingPatients =
        await tx.appointment.count({
          where: {
            sessionId,
            status: 'CHECKED_IN',
          },
        })

      const now = new Date()

      const queueAvailable =
        appointment.session.status === 'OPEN' &&
        appointment.session.endsAt > now &&
        appointment.session.doctor.user.isActive

      const sessionStarted =
        appointment.session.startsAt <= now

      let patientsAhead = null
      let queuePosition = null
      let estimatedWaitMinutes = null

      if (
        appointment.status === 'CHECKED_IN' &&
        queueAvailable
      ) {
        const earlierPatients =
          await tx.appointment.count({
            where: {
              sessionId,
              status: 'CHECKED_IN',

              serial: {
                lt: appointment.serial,
              },
            },
          })

        const activePatientAhead =
          activeAppointment &&
          activeAppointment.id !== appointment.id
            ? 1
            : 0

        patientsAhead =
          earlierPatients + activePatientAhead

        queuePosition = patientsAhead + 1

        const minutesUntilStart = Math.max(
          0,
          Math.ceil(
            (
              appointment.session.startsAt.getTime() -
              now.getTime()
            ) / 60000
          )
        )

        estimatedWaitMinutes =
          minutesUntilStart +
          patientsAhead *
          ESTIMATED_CONSULTATION_MINUTES
      }

      if (
        appointment.status === 'IN_CONSULTATION'
      ) {
        patientsAhead = 0
        queuePosition = 0
        estimatedWaitMinutes = 0
      }

      return {
        appointmentId: appointment.id,
        serial: appointment.serial,
        status: appointment.status,

        checkedInAt: appointment.checkedInAt,
        calledAt: appointment.calledAt,
        completedAt: appointment.completedAt,

        session: {
          id: sessionId,
          startsAt: appointment.session.startsAt,
          endsAt: appointment.session.endsAt,
          status: appointment.session.status,
          branch: appointment.session.branch,

          doctor: {
            name:
              appointment.session.doctor.user.name,

            specialization:
              appointment.session.doctor.specialization,
          },
        },

        nowServing:
          activeAppointment?.serial ?? null,

        waitingPatients,
        patientsAhead,
        queuePosition,
        estimatedWaitMinutes,

        estimatedConsultationMinutes:
          ESTIMATED_CONSULTATION_MINUTES,

        queueAvailable,
        sessionStarted,
        updatedAt: now.toISOString(),
      }
    },

    {
      ...transactionOptions,

      isolationLevel:
        Prisma.TransactionIsolationLevel.RepeatableRead,
    }
  )
}
