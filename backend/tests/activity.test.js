import {
  describe,
  it,
  expect,
  vi,
} from 'vitest'

import {
  recordAppointmentActivity,
} from '../src/modules/activity/activity.service.js'

const actor = {
  id: 'authenticated-actor',
  role: 'RECEPTIONIST',
}

function createAppointment(
  status = 'BOOKED'
) {
  return {
    id: 'appointment-001',
    patientId: 'patient-001',
    sessionId: 'session-001',
    serial: 7,
    status,
  }
}

function createTransaction(
  linkedUserId = 'patient-user-001'
) {
  return {
    patient: {
      findUniqueOrThrow: vi.fn()
        .mockResolvedValue({
          userId: linkedUserId,
        }),
    },

    notification: {
      create: vi.fn()
        .mockResolvedValue({
          id: 'notification-001',
        }),
    },

    auditLog: {
      create: vi.fn()
        .mockResolvedValue({
          id: 'audit-001',
        }),
    },
  }
}

describe('Appointment activity service', () => {

  it.each([
    [
      'BOOKED',
      'APPOINTMENT_BOOKED',
      'Appointment confirmed',
    ],
    [
      'CANCELLED',
      'APPOINTMENT_CANCELLED',
      'Appointment cancelled',
    ],
    [
      'CHECKED_IN',
      'PATIENT_CHECKED_IN',
      'Check-in successful',
    ],
    [
      'IN_CONSULTATION',
      'PATIENT_CALLED',
      "It's your turn",
    ],
    [
      'COMPLETED',
      'CONSULTATION_COMPLETED',
      'Consultation completed',
    ],
    [
      'NO_SHOW',
      'APPOINTMENT_NO_SHOW',
      'Appointment status updated',
    ],
  ])(
    'Records %s activity correctly',
    async (status, action, title) => {
      const tx = createTransaction()

      const appointment =
        createAppointment(status)

      const result =
        await recordAppointmentActivity(
          tx,
          appointment,
          actor
        )

      expect(result).toBe(appointment)

      expect(
        tx.patient.findUniqueOrThrow
      ).toHaveBeenCalledWith({
        where: {
          id: appointment.patientId,
        },

        select: {
          userId: true,
        },
      })

      expect(
        tx.auditLog.create
      ).toHaveBeenCalledTimes(1)

      expect(
        tx.auditLog.create
      ).toHaveBeenCalledWith({
        data: {
          actorId: actor.id,
          action,
          entity: 'Appointment',
          entityId: appointment.id,

          details: {
            status,
            sessionId: appointment.sessionId,
            notificationId: expect.any(String),
          },
        },
      })

      expect(
        tx.notification.create
      ).toHaveBeenCalledTimes(1)

      expect(
        tx.notification.create
      ).toHaveBeenCalledWith({
        data: {
          id: expect.any(String),
          userId: 'patient-user-001',
          title,
          message: expect.any(String),
        },
      })

      const notification =
        tx.notification.create
          .mock.calls[0][0].data

      expect(notification.message)
        .toContain('7')

      const audit =
        tx.auditLog.create.mock.calls[0][0].data

      expect(audit.details.notificationId)
        .toBe(notification.id)

      expect(notification.userId)
        .not.toBe(actor.id)
    }
  )

  it(
    'Records audit activity for walk-in patients without accounts',
    async () => {
      const tx = createTransaction(null)

      await recordAppointmentActivity(
        tx,
        createAppointment(),
        actor
      )

      expect(
        tx.auditLog.create
      ).toHaveBeenCalledTimes(1)

      expect(
        tx.notification.create
      ).not.toHaveBeenCalled()
    }
  )

  it(
    'Rejects unsupported appointment statuses',
    async () => {
      const tx = createTransaction()

      await expect(
        recordAppointmentActivity(
          tx,
          createAppointment('INVALID'),
          actor
        )
      ).rejects.toThrow(
        'Unsupported appointment activity'
      )

      expect(
        tx.auditLog.create
      ).not.toHaveBeenCalled()

      expect(
        tx.notification.create
      ).not.toHaveBeenCalled()
    }
  )

  it(
    'Rejects activity without an authenticated actor',
    async () => {
      const tx = createTransaction()

      await expect(
        recordAppointmentActivity(
          tx,
          createAppointment(),
          null
        )
      ).rejects.toThrow(
        'Invalid appointment activity'
      )

      expect(
        tx.auditLog.create
      ).not.toHaveBeenCalled()

      expect(
        tx.notification.create
      ).not.toHaveBeenCalled()
    }
  )

  it(
    'Propagates audit persistence failures',
    async () => {
      const tx = createTransaction()

      tx.auditLog.create.mockRejectedValue(
        new Error('Audit persistence failed')
      )

      await expect(
        recordAppointmentActivity(
          tx,
          createAppointment(),
          actor
        )
      ).rejects.toThrow(
        'Audit persistence failed'
      )

      expect(
        tx.notification.create
      ).not.toHaveBeenCalled()
    }
  )

  it(
    'Propagates notification persistence failures',
    async () => {
      const tx = createTransaction()

      tx.notification.create.mockRejectedValue(
        new Error(
          'Notification persistence failed'
        )
      )

      await expect(
        recordAppointmentActivity(
          tx,
          createAppointment(),
          actor
        )
      ).rejects.toThrow(
        'Notification persistence failed'
      )
    }
  )
})
