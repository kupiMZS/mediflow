import prisma from '../config/prisma.js'

export async function canAccessSession(
  userId,
  sessionId
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      isActive: true,
    },
  })

  if (!user || !user.isActive) {
    return false
  }

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      branchId: true,
      doctor: {
        select: {
          userId: true,
        },
      },
    },
  })

  if (!session) {
    return false
  }

  switch (user.role) {
    case 'ADMIN':
      return true

    case 'DOCTOR':
      return session.doctor.userId === user.id

    case 'RECEPTIONIST': {
      const assignment =
        await prisma.staffBranch.findUnique({
          where: {
            userId_branchId: {
              userId: user.id,
              branchId: session.branchId,
            },
          },
        })

      return Boolean(assignment)
    }

    case 'PATIENT': {
      const appointment =
        await prisma.appointment.findFirst({
          where: {
            sessionId,
            patient: {
              userId: user.id,
            },
          },
          select: {
            id: true,
          },
        })

      return Boolean(appointment)
    }

    default:
      return false
  }
}
