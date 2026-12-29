import { randomUUID } from 'node:crypto'

const appointmentActivities = Object.freeze({
  BOOKED: {
    action: 'APPOINTMENT_BOOKED',
    title: 'Appointment confirmed',
    message: serial =>
      `Your appointment has been booked successfully. Your serial number is ${serial}.`,
  },

  CANCELLED: {
    action: 'APPOINTMENT_CANCELLED',
    title: 'Appointment cancelled',
    message: serial =>
      `Your appointment with serial number ${serial} has been cancelled.`,
  },

  CHECKED_IN: {
    action: 'PATIENT_CHECKED_IN',
    title: 'Check-in successful',
    message: serial =>
      `You have checked in successfully. Your queue serial is ${serial}.`,
  },

  IN_CONSULTATION: {
    action: 'PATIENT_CALLED',
    title: "It's your turn",
    message: serial =>
      `Serial number ${serial} has been called. Please proceed to the consultation room.`,
  },

  COMPLETED: {
    action: 'CONSULTATION_COMPLETED',
    title: 'Consultation completed',
    message: serial =>
      `Your consultation for serial number ${serial} has been completed.`,
  },

  NO_SHOW: {
    action: 'APPOINTMENT_NO_SHOW',
    title: 'Appointment status updated',
    message: serial =>
      `Your appointment with serial number ${serial} has been marked as no-show.`,
  },
})

/**
 * Records an appointment state change.
 *
 * Must be called inside the same database transaction
 * that creates or updates the appointment.
 *
 * Must only be called after a genuine state change,
 * not for an idempotent retry.
 */
export async function recordAppointmentActivity(
  tx,
  appointment,
  actor
) {
  if (
    !Object.hasOwn(
      appointmentActivities,
      appointment.status
    )
  ) {
    throw new Error('Unsupported appointment activity')
  }

  if (
    !actor?.id ||
    !appointment.id ||
    !appointment.patientId ||
    !appointment.sessionId ||
    !Number.isInteger(appointment.serial) ||
    appointment.serial < 1
  ) {
    throw new Error('Invalid appointment activity')
  }

  const activity =
    appointmentActivities[appointment.status]

  const patient =
    await tx.patient.findUniqueOrThrow({
      where: {
        id: appointment.patientId,
      },

      select: {
        userId: true,
      },
    })

  const notificationId =
    patient.userId ? randomUUID() : null

  await tx.auditLog.create({
    data: {
      actorId: actor.id,

      action: activity.action,

      entity: 'Appointment',

      entityId: appointment.id,

      details: {
        status: appointment.status,
        sessionId: appointment.sessionId,

        ...(notificationId
          ? { notificationId }
          : {}),
      },
    },
  })

  // Walk-in patients may not have an online account.
  // Their appointment is audited, but no account
  // notification is created.
  if (patient.userId) {
    await tx.notification.create({
      data: {
        id: notificationId,

        userId: patient.userId,

        title: activity.title,

        message: activity.message(
          appointment.serial
        ),
      },
    })
  }

  return appointment
}

const administrativeActivities = Object.freeze({
  SESSION_CREATED: 'Session',
  PATIENT_REGISTERED: 'Patient',
})

/**
 * Records an administrative operation inside the
 * same transaction as the underlying operation.
 *
 * Patient names, phone numbers, dates of birth
 * and credentials must not be copied into logs.
 */
export async function recordAdministrativeActivity(
  tx,
  activity,
  actor
) {
  if (
    !activity ||
    !Object.hasOwn(
      administrativeActivities,
      activity.action
    )
  ) {
    throw new Error(
      'Unsupported administrative activity'
    )
  }

  if (
    typeof actor?.id !== 'string' ||
    !actor.id.trim() ||
    typeof activity.entityId !== 'string' ||
    !activity.entityId.trim()
  ) {
    throw new Error(
      'Invalid administrative activity'
    )
  }

  return tx.auditLog.create({
    data: {
      actorId: actor.id,

      action: activity.action,

      entity:
        administrativeActivities[activity.action],

      entityId: activity.entityId,
    },
  })
}
