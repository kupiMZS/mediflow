import ApiError from '../../utils/ApiError.js'

export const APPOINTMENT_STATUS = Object.freeze({
  BOOKED: 'BOOKED',
  CHECKED_IN: 'CHECKED_IN',
  IN_CONSULTATION: 'IN_CONSULTATION',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  NO_SHOW: 'NO_SHOW',
})

const transitions = {
  BOOKED: {
    CHECKED_IN: ['RECEPTIONIST'],
    CANCELLED: [
      'PATIENT',
      'RECEPTIONIST',
      'ADMIN',
    ],
    NO_SHOW: ['RECEPTIONIST'],
  },

  CHECKED_IN: {
    IN_CONSULTATION: ['DOCTOR'],
    NO_SHOW: [
      'DOCTOR',
      'RECEPTIONIST',
    ],
  },

  IN_CONSULTATION: {
    COMPLETED: ['DOCTOR'],
  },

  COMPLETED: {},

  CANCELLED: {},

  NO_SHOW: {},
}

export function isTerminalStatus(status) {
  return [
    APPOINTMENT_STATUS.COMPLETED,
    APPOINTMENT_STATUS.CANCELLED,
    APPOINTMENT_STATUS.NO_SHOW,
  ].includes(status)
}

export function canTransition(
  currentStatus,
  nextStatus,
  role
) {
  const allowedRoles =
    transitions[currentStatus]?.[nextStatus]

  return (
    Array.isArray(allowedRoles) &&
    allowedRoles.includes(role)
  )
}

export function assertTransition(
  currentStatus,
  nextStatus,
  role
) {
  const allowedRoles =
    transitions[currentStatus]?.[nextStatus]

  if (!Array.isArray(allowedRoles)) {
    throw new ApiError(
      409,
      `Cannot change appointment from ${currentStatus} to ${nextStatus}`,
      'INVALID_STATUS_TRANSITION'
    )
  }

  if (!allowedRoles.includes(role)) {
    throw new ApiError(
      403,
      'You are not authorized to perform this action',
      'QUEUE_ACCESS_DENIED'
    )
  }
}
