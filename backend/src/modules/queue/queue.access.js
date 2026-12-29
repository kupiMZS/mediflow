import ApiError from '../../utils/ApiError.js'

import {
  assertBranchAccess,
} from '../../utils/access.js'

export async function lockSession(tx, sessionId) {
  const rows = await tx.$queryRaw`
    SELECT id
    FROM "Session"
    WHERE id = ${sessionId}
    FOR UPDATE
  `

  if (rows.length === 0) {
    throw new ApiError(
      404,
      'Consultation session not found',
      'SESSION_NOT_FOUND'
    )
  }

  return tx.session.findUnique({
    where: {
      id: sessionId,
    },
    include: {
      doctor: {
        select: {
          userId: true,
          user: {
            select: {
              isActive: true,
            },
          },
        },
      },
    },
  })
}

export async function assertQueueAccess(
  tx,
  user,
  session
) {
  if (user.role === 'RECEPTIONIST') {
    await assertBranchAccess(
      user,
      session.branchId,
      tx
    )

    return
  }

  if (user.role === 'DOCTOR') {
    if (session.doctor.userId !== user.id) {
      throw new ApiError(
        403,
        'You cannot manage another doctor’s queue',
        'QUEUE_ACCESS_DENIED'
      )
    }

    return
  }

  throw new ApiError(
    403,
    'Queue management access denied',
    'QUEUE_ACCESS_DENIED'
  )
}

export function assertSessionAvailable(session) {
  if (session.status !== 'OPEN') {
    throw new ApiError(
      409,
      'Consultation session is not open',
      'SESSION_NOT_OPEN'
    )
  }

  if (session.endsAt <= new Date()) {
    throw new ApiError(
      409,
      'Consultation session has ended',
      'SESSION_EXPIRED'
    )
  }

  if (!session.doctor.user.isActive) {
    throw new ApiError(
      409,
      'The assigned doctor is unavailable',
      'DOCTOR_UNAVAILABLE'
    )
  }
}
