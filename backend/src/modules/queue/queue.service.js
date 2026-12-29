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
