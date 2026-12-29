import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  canTransition,
  assertTransition,
  isTerminalStatus,
} from '../src/modules/queue/queue.rules.js'

describe('Queue state transition rules', () => {
  it.each([
    [
      'BOOKED',
      'CHECKED_IN',
      'RECEPTIONIST',
    ],
    [
      'CHECKED_IN',
      'IN_CONSULTATION',
      'DOCTOR',
    ],
    [
      'IN_CONSULTATION',
      'COMPLETED',
      'DOCTOR',
    ],
    [
      'BOOKED',
      'CANCELLED',
      'PATIENT',
    ],
    [
      'BOOKED',
      'CANCELLED',
      'RECEPTIONIST',
    ],
    [
      'BOOKED',
      'CANCELLED',
      'ADMIN',
    ],
    [
      'BOOKED',
      'NO_SHOW',
      'RECEPTIONIST',
    ],
    [
      'CHECKED_IN',
      'NO_SHOW',
      'DOCTOR',
    ],
    [
      'CHECKED_IN',
      'NO_SHOW',
      'RECEPTIONIST',
    ],
  ])(
    'Allows %s -> %s for %s',
    (current, next, role) => {
      expect(
        canTransition(current, next, role)
      ).toBe(true)

      expect(() =>
        assertTransition(current, next, role)
      ).not.toThrow()
    }
  )

  it.each([
    [
      'BOOKED',
      'CHECKED_IN',
      'PATIENT',
    ],
    [
      'BOOKED',
      'CHECKED_IN',
      'DOCTOR',
    ],
    [
      'CHECKED_IN',
      'IN_CONSULTATION',
      'RECEPTIONIST',
    ],
    [
      'IN_CONSULTATION',
      'COMPLETED',
      'PATIENT',
    ],
    [
      'IN_CONSULTATION',
      'COMPLETED',
      'ADMIN',
    ],
  ])(
    'Rejects unauthorized %s -> %s for %s',
    (current, next, role) => {
      expect(
        canTransition(current, next, role)
      ).toBe(false)

      expect(() =>
        assertTransition(current, next, role)
      ).toThrow(
        expect.objectContaining({
          status: 403,
          code: 'QUEUE_ACCESS_DENIED',
        })
      )
    }
  )

  it.each([
    [
      'BOOKED',
      'IN_CONSULTATION',
      'DOCTOR',
    ],
    [
      'BOOKED',
      'COMPLETED',
      'DOCTOR',
    ],
    [
      'CHECKED_IN',
      'COMPLETED',
      'DOCTOR',
    ],
    [
      'COMPLETED',
      'BOOKED',
      'ADMIN',
    ],
    [
      'CANCELLED',
      'CHECKED_IN',
      'RECEPTIONIST',
    ],
    [
      'NO_SHOW',
      'IN_CONSULTATION',
      'DOCTOR',
    ],
    [
      'IN_CONSULTATION',
      'CANCELLED',
      'PATIENT',
    ],
    [
      'CHECKED_IN',
      'BOOKED',
      'RECEPTIONIST',
    ],
    [
      'BOOKED',
      'BOOKED',
      'PATIENT',
    ],
  ])(
    'Rejects invalid transition %s -> %s for %s',
    (current, next, role) => {
      expect(
        canTransition(current, next, role)
      ).toBe(false)

      expect(() =>
        assertTransition(current, next, role)
      ).toThrow(
        expect.objectContaining({
          status: 409,
          code: 'INVALID_STATUS_TRANSITION',
        })
      )
    }
  )

  it.each([
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW',
  ])(
    'Recognizes %s as a terminal state',
    (status) => {
      expect(
        isTerminalStatus(status)
      ).toBe(true)
    }
  )

  it.each([
    'BOOKED',
    'CHECKED_IN',
    'IN_CONSULTATION',
  ])(
    'Recognizes %s as a non-terminal state',
    (status) => {
      expect(
        isTerminalStatus(status)
      ).toBe(false)
    }
  )
})
