export async function cleanupAppointmentActivity(
  tx,
  sessionIds
) {
  const url = new URL(
    process.env.DATABASE_URL
  )

  if (
    url.pathname !== '/mediflow_test' ||
    !['localhost', '127.0.0.1']
      .includes(url.hostname)
  ) {
    throw new Error(
      'Unsafe activity cleanup database'
    )
  }

  if (
    !Array.isArray(sessionIds) ||
    sessionIds.length === 0
  ) {
    return
  }

  const appointments =
    await tx.appointment.findMany({
      where: {
        sessionId: {
          in: sessionIds,
        },
      },

      select: {
        id: true,
      },
    })

  const appointmentIds =
    appointments.map(
      appointment => appointment.id
    )

  if (appointmentIds.length === 0) {
    return
  }

  const auditLogs =
    await tx.auditLog.findMany({
      where: {
        entity: 'Appointment',

        entityId: {
          in: appointmentIds,
        },
      },

      select: {
        id: true,
        details: true,
      },
    })

  const auditIds =
    auditLogs.map(log => log.id)

  const notificationIds =
    auditLogs
      .map(
        log => log.details?.notificationId
      )
      .filter(
        id => typeof id === 'string'
      )

  if (notificationIds.length > 0) {
    await tx.notification.deleteMany({
      where: {
        id: {
          in: notificationIds,
        },
      },
    })
  }

  if (auditIds.length > 0) {
    await tx.auditLog.deleteMany({
      where: {
        id: {
          in: auditIds,
        },
      },
    })
  }
}

export async function cleanupAdministrativeActivity(
  tx,
  { sessionIds = [], patientIds = [] }
) {
  const url = new URL(
    process.env.DATABASE_URL
  )

  if (
    url.pathname !== '/mediflow_test' ||
    !['localhost', '127.0.0.1']
      .includes(url.hostname)
  ) {
    throw new Error(
      'Unsafe administrative activity cleanup database'
    )
  }

  if (sessionIds.length > 0) {
    await tx.auditLog.deleteMany({
      where: {
        action: 'SESSION_CREATED',
        entity: 'Session',
        entityId: {
          in: sessionIds,
        },
      },
    })
  }

  if (patientIds.length > 0) {
    await tx.auditLog.deleteMany({
      where: {
        action: 'PATIENT_REGISTERED',
        entity: 'Patient',
        entityId: {
          in: patientIds,
        },
      },
    })
  }
}
