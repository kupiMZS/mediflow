import prisma from '../../config/prisma.js'
import ApiError from '../../utils/ApiError.js'

import {
  recordAdministrativeActivity,
} from '../activity/activity.service.js'
import { getAssignedBranchIds } from '../../utils/access.js'

const patientSelect = {
  id: true,
  name: true,
  phone: true,
  dateOfBirth: true,
  createdAt: true,
}

async function assertPatientDirectoryAccess(user) {
  if (user.role === 'ADMIN') {
    return
  }

  if (user.role === 'RECEPTIONIST') {
    const branchIds = await getAssignedBranchIds(user)

    if (branchIds.length > 0) {
      return
    }
  }

  throw new ApiError(
    403,
    'Patient directory access denied',
    'ACCESS_DENIED'
  )
}

export async function createPatient(data, user) {
  await assertPatientDirectoryAccess(user)

  return prisma.$transaction(async tx => {
    const patient = await tx.patient.create({
      data: {
        name: data.name,
        phone: data.phone,
        dateOfBirth: new Date(data.dateOfBirth),
      },
      select: patientSelect,
    })

    await recordAdministrativeActivity(
      tx,
      {
        action: 'PATIENT_REGISTERED',
        entityId: patient.id,
      },
      user
    )

    return patient
  })
}

export async function searchPatients(query, user) {
  await assertPatientDirectoryAccess(user)

  return prisma.patient.findMany({
    where: {
      OR: [
        {
          name: {
            contains: query,
            mode: 'insensitive',
          },
        },
        {
          phone: {
            contains: query,
          },
        },
      ],
    },
    select: patientSelect,
    orderBy: {
      name: 'asc',
    },
    take: 20,
  })
}

export async function getOwnPatientProfile(userId) {
  const patient = await prisma.patient.findUnique({
    where: {
      userId,
    },
    select: patientSelect,
  })

  if (!patient) {
    throw new ApiError(
      404,
      'Patient profile not found',
      'PATIENT_NOT_FOUND'
    )
  }

  return patient
}
