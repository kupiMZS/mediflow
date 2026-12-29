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

      return tx.appointment.update({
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

      return tx.appointment.update({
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

      return tx.appointment.update({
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

      return tx.appointment.update({
        where: {
          id: appointmentId,
        },

        data: {
          status:
            APPOINTMENT_STATUS.NO_SHOW,
        },

        include: queueAppointmentInclude,
      })
    },

    transactionOptions
  )
}
