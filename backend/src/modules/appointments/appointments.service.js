import { recordAppointmentActivity } from '../activity/activity.service.js'

import prisma from '../../config/prisma.js'
import ApiError from '../../utils/ApiError.js'

import {
  assertBranchAccess,
  getAssignedBranchIds,
} from '../../utils/access.js'

const appointmentInclude = {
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
          address: true,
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

export async function createAppointment(data, user) {
  return prisma.$transaction(async tx => {
    let patientId

    // Resolve patient identity securely.
    if (user.role === 'PATIENT') {
      const patient = await tx.patient.findUnique({
        where: {
          userId: user.id,
        },
      })

      if (!patient) {
        throw new ApiError(
          404,
          'Patient profile not found',
          'PATIENT_NOT_FOUND'
        )
      }

      if (
        data.patientId &&
        data.patientId !== patient.id
      ) {
        throw new ApiError(
          403,
          'You cannot book for another patient',
          'ACCESS_DENIED'
        )
      }

      patientId = patient.id
    } else if (
      ['ADMIN', 'RECEPTIONIST'].includes(user.role)
    ) {
      if (!data.patientId) {
        throw new ApiError(
          400,
          'Patient ID is required',
          'PATIENT_REQUIRED'
        )
      }

      patientId = data.patientId
    } else {
      throw new ApiError(
        403,
        'Access denied',
        'ACCESS_DENIED'
      )
    }

    // Lock the session until this transaction finishes.
    const lockedSessions = await tx.$queryRaw`
      SELECT id
      FROM "Session"
      WHERE id = ${data.sessionId}
      FOR UPDATE
    `

    if (lockedSessions.length === 0) {
      throw new ApiError(
        404,
        'Session not found',
        'SESSION_NOT_FOUND'
      )
    }

    // Read the latest session state after locking.
    const session = await tx.session.findUnique({
      where: {
        id: data.sessionId,
      },
      include: {
        doctor: {
          include: {
            user: {
              select: {
                isActive: true,
              },
            },
          },
        },
      },
    })

    // Enforce branch-level access.
    if (user.role === 'RECEPTIONIST') {
      await assertBranchAccess(
        user,
        session.branchId,
        tx
      )
    }

    // Confirm that the patient exists.
    const patient = await tx.patient.findUnique({
      where: {
        id: patientId,
      },
    })

    if (!patient) {
      throw new ApiError(
        404,
        'Patient not found',
        'PATIENT_NOT_FOUND'
      )
    }

    // Prevent duplicate appointments.
    const existing = await tx.appointment.findUnique({
      where: {
        sessionId_patientId: {
          sessionId: session.id,
          patientId,
        },
      },
    })

    if (existing) {
      throw new ApiError(
        409,
        'Patient already has an appointment in this session',
        'DUPLICATE_APPOINTMENT'
      )
    }

    if (session.status !== 'OPEN') {
      throw new ApiError(
        409,
        'This session is not open for booking',
        'SESSION_NOT_OPEN'
      )
    }

    if (session.endsAt <= new Date()) {
      throw new ApiError(
        409,
        'This session has expired',
        'SESSION_EXPIRED'
      )
    }

    if (!session.doctor.user.isActive) {
      throw new ApiError(
        409,
        'Doctor is unavailable',
        'DOCTOR_UNAVAILABLE'
      )
    }

    // Count appointments occupying session capacity.
    const booked = await tx.appointment.count({
      where: {
        sessionId: session.id,
        status: {
          not: 'CANCELLED',
        },
      },
    })

    if (booked >= session.capacity) {
      throw new ApiError(
        409,
        'This session is fully booked',
        'SESSION_FULL'
      )
    }

    // Allocate the next unique serial.
    const appointment = await tx.appointment.create({
      data: {
        patientId,
        sessionId: session.id,
        serial: session.nextSerial,
        status: 'BOOKED',
      },
      include: appointmentInclude,
    })

    // Advance the serial only after successful creation.
    await tx.session.update({
      where: {
        id: session.id,
      },
      data: {
        nextSerial: {
          increment: 1,
        },
      },
    })

    await recordAppointmentActivity(
      tx,
      appointment,
      user
    )

    return appointment
  }, {
    isolationLevel: 'ReadCommitted',
    maxWait: 5000,
    timeout: 10000,
  })
}

export async function listAppointments(filters, user) {
  const where = {}

  if (filters.sessionId) {
    where.sessionId = filters.sessionId
  }

  if (filters.status) {
    where.status = filters.status
  }

  if (user.role === 'PATIENT') {
    where.patient = {
      userId: user.id,
    }
  } else if (user.role === 'RECEPTIONIST') {
    const branchIds = await getAssignedBranchIds(user)

    where.session = {
      branchId: {
        in: branchIds,
      },
    }
  } else if (user.role === 'DOCTOR') {
    where.session = {
      doctor: {
        userId: user.id,
      },
    }
  } else if (user.role !== 'ADMIN') {
    throw new ApiError(
      403,
      'Access denied',
      'ACCESS_DENIED'
    )
  }

  return prisma.appointment.findMany({
    where,
    include: appointmentInclude,
    orderBy: [
      {
        session: {
          startsAt: 'asc',
        },
      },
      {
        serial: 'asc',
      },
    ],
    take: 200,
  })
}

export async function cancelAppointment(id, user) {
  return prisma.$transaction(async tx => {
    const reference = await tx.appointment.findUnique({
      where: {
        id,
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

    // Use the same session lock as booking.
    await tx.$queryRaw`
      SELECT id
      FROM "Session"
      WHERE id = ${reference.sessionId}
      FOR UPDATE
    `

    const appointment = await tx.appointment.findUnique({
      where: {
        id,
      },
      include: {
        patient: true,
        session: true,
      },
    })

    if (!appointment) {
      throw new ApiError(
        404,
        'Appointment not found',
        'APPOINTMENT_NOT_FOUND'
      )
    }

    if (user.role === 'PATIENT') {
      if (appointment.patient.userId !== user.id) {
        throw new ApiError(
          403,
          'Access denied',
          'ACCESS_DENIED'
        )
      }
    } else if (user.role === 'RECEPTIONIST') {
      await assertBranchAccess(
        user,
        appointment.session.branchId,
        tx
      )
    } else if (user.role !== 'ADMIN') {
      throw new ApiError(
        403,
        'Access denied',
        'ACCESS_DENIED'
      )
    }

    // Repeated cancellation requests are harmless.
    if (appointment.status === 'CANCELLED') {
      return tx.appointment.findUnique({
        where: { id },
        include: appointmentInclude,
      })
    }

    if (
      appointment.session.status !== 'OPEN' ||
      appointment.session.endsAt <= new Date()
    ) {
      throw new ApiError(
        409,
        'This session is no longer active',
        'SESSION_UNAVAILABLE'
      )
    }

    if (appointment.status !== 'BOOKED') {
      throw new ApiError(
        409,
        'Only booked appointments can be cancelled',
        'INVALID_APPOINTMENT_STATUS'
      )
    }

    const updatedAppointment = await tx.appointment.update({
      where: {
        id,
      },
      data: {
        status: 'CANCELLED',
      },
      include: appointmentInclude,
    })

    await recordAppointmentActivity(
      tx,
      updatedAppointment,
      user
    )

    return updatedAppointment
  }, {
    isolationLevel: 'ReadCommitted',
    maxWait: 5000,
    timeout: 10000,
  })
}
