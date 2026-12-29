import prisma from '../config/prisma.js'
import ApiError from './ApiError.js'

export async function getAssignedBranchIds(
  user,
  db = prisma
) {
  const assignments = await db.staffBranch.findMany({
    where: {
      userId: user.id,
    },
    select: {
      branchId: true,
    },
  })

  return assignments.map(item => item.branchId)
}

export async function assertBranchAccess(
  user,
  branchId,
  db = prisma
) {
  if (user.role === 'ADMIN') {
    return
  }

  if (user.role !== 'RECEPTIONIST') {
    throw new ApiError(
      403,
      'Access denied',
      'ACCESS_DENIED'
    )
  }

  const assignment = await db.staffBranch.findUnique({
    where: {
      userId_branchId: {
        userId: user.id,
        branchId,
      },
    },
  })

  if (!assignment) {
    throw new ApiError(
      403,
      'You are not assigned to this branch',
      'BRANCH_ACCESS_DENIED'
    )
  }
}
