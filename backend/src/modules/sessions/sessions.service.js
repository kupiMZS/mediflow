import prisma from '../../config/prisma.js'
import ApiError from '../../utils/ApiError.js'

import {
  recordAdministrativeActivity,
} from '../activity/activity.service.js'

import {
  assertBranchAccess,
  getAssignedBranchIds,
} from '../../utils/access.js'

const sessionInclude = {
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

  branch: {
    select: {
      id: true,
      name: true,
      address: true,
    },
  },

  _count: {
    select: {
      appointments: {
        where: {
          status: {
            not: 'CANCELLED',
          },
        },
      },
    },
  },
}

function formatSession(session) {
  const { _count, ...data } = session

  const booked = _count.appointments

  return {
    ...data,
    booked,
    available: Math.max(
      0,
      session.capacity - booked
    ),
  }
}

export async function listSessions(filters, user) {
  const where = {}

  if (filters.branchId) {
    where.branchId = filters.branchId
  }

  if (filters.doctorId) {
    where.doctorId = filters.doctorId
  }

  if (filters.status) {
    where.status = filters.status
  }

  if (user.role === 'PATIENT') {
    where.status = 'OPEN'

    where.endsAt = {
      gt: new Date(),
    }

    where.doctor = {
      user: {
        isActive: true,
      },
    }
  }

  if (user.role === 'RECEPTIONIST') {
    if (filters.branchId) {
      await assertBranchAccess(
        user,
        filters.branchId
      )
    } else {
      const branchIds =
        await getAssignedBranchIds(user)

      where.branchId = {
        in: branchIds,
      }
    }
  }

  if (user.role === 'DOCTOR') {
    const doctor = await prisma.doctor.findUnique({
      where: {
        userId: user.id,
      },
    })

    if (!doctor) {
      throw new ApiError(
        404,
        'Doctor profile not found',
        'DOCTOR_NOT_FOUND'
      )
    }

    if (
      filters.doctorId &&
      filters.doctorId !== doctor.id
    ) {
      throw new ApiError(
        403,
        'Access denied',
        'ACCESS_DENIED'
      )
    }

    where.doctorId = doctor.id
  }

  const sessions = await prisma.session.findMany({
    where,
    include: sessionInclude,
    orderBy: {
      startsAt: 'asc',
    },
    take: 100,
  })

  return sessions.map(formatSession)
}

export async function createSession(data, user) {
  return prisma.$transaction(async tx => {
    const lockedDoctors = await tx.$queryRaw`
      SELECT id
      FROM "Doctor"
      WHERE id = ${data.doctorId}
      FOR UPDATE
    `

    if (lockedDoctors.length === 0) {
      throw new ApiError(
        404,
        'Doctor not found',
        'DOCTOR_NOT_FOUND'
      )
    }

    const doctor = await tx.doctor.findUnique({
      where: {
        id: data.doctorId,
      },
      include: {
        user: {
          select: {
            isActive: true,
          },
        },
      },
    })

    if (!doctor?.user.isActive) {
      throw new ApiError(
        409,
        'Doctor account is inactive',
        'DOCTOR_UNAVAILABLE'
      )
    }

    const branch = await tx.branch.findUnique({
      where: {
        id: data.branchId,
      },
    })

    if (!branch) {
      throw new ApiError(
        404,
        'Branch not found',
        'BRANCH_NOT_FOUND'
      )
    }

    const startsAt = new Date(data.startsAt)
    const endsAt = new Date(data.endsAt)

    if (startsAt <= new Date()) {
      throw new ApiError(
        400,
        'Session must start in the future',
        'INVALID_SESSION_TIME'
      )
    }

    const overlapping = await tx.session.findFirst({
      where: {
        doctorId: data.doctorId,

        status: {
          not: 'CANCELLED',
        },

        startsAt: {
          lt: endsAt,
        },

        endsAt: {
          gt: startsAt,
        },
      },
    })

    if (overlapping) {
      throw new ApiError(
        409,
        'Doctor already has an overlapping session',
        'SESSION_OVERLAP'
      )
    }

    const session = await tx.session.create({
      data: {
        doctorId: data.doctorId,
        branchId: data.branchId,
        startsAt,
        endsAt,
        capacity: data.capacity,
      },
      include: sessionInclude,
    })

    await recordAdministrativeActivity(
      tx,
      {
        action: 'SESSION_CREATED',
        entityId: session.id,
      },
      user
    )

    return formatSession(session)
  })
}
