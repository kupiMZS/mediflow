import dotenv from 'dotenv'
import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'

dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
  quiet: true,
})

const testUrl = process.env.TEST_DATABASE_URL

if (!testUrl) {
  throw new Error('TEST_DATABASE_URL is required')
}

const url = new URL(testUrl)

if (
  url.pathname !== '/mediflow_test' ||
  !['localhost', '127.0.0.1'].includes(url.hostname) ||
  testUrl === process.env.DATABASE_URL
) {
  throw new Error('Unsafe E2E database target')
}

process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = testUrl

const [operation, runId] = process.argv.slice(2)

if (
  !runId ||
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(runId)
) {
  throw new Error('A valid E2E fixture UUID is required')
}

const prisma = new PrismaClient()

const branchName = `SQA Live ${runId}`

const emails = {
  patient: `sqa-live-${runId}-patient@mediflow.demo`,
  reception: `sqa-live-${runId}-reception@mediflow.demo`,
  doctor: `sqa-live-${runId}-doctor@mediflow.demo`,
}

async function assertDatabase() {
  const rows = await prisma.$queryRaw`
    SELECT current_database() AS name
  `

  if (rows[0]?.name !== 'mediflow_test') {
    throw new Error('Fixture database verification failed')
  }
}

async function findSession(client) {
  const branch = await client.branch.findUnique({
    where: { name: branchName },
  })

  if (!branch) {
    throw new Error('E2E fixture branch not found')
  }

  const sessions = await client.session.findMany({
    where: {
      branchId: branch.id,
    },
  })

  if (sessions.length !== 1) {
    throw new Error('Expected exactly one fixture session')
  }

  return sessions[0]
}

async function createFixture() {
  const password = `SQA-${randomUUID()}!`
  const passwordHash = await bcrypt.hash(password, 10)

  return prisma.$transaction(async tx => {
    const branch = await tx.branch.create({
      data: {
        name: branchName,
        address: 'Fictional E2E testing address',
      },
    })

    const patientUser = await tx.user.create({
      data: {
        name: 'SQA Live Patient',
        email: emails.patient,
        passwordHash,
        role: 'PATIENT',
      },
    })

    const patient = await tx.patient.create({
      data: {
        userId: patientUser.id,
        name: 'SQA Live Patient',
        phone: '01700000000',
        dateOfBirth: new Date('2000-01-01'),
      },
    })

    const receptionist = await tx.user.create({
      data: {
        name: 'SQA Live Receptionist',
        email: emails.reception,
        passwordHash,
        role: 'RECEPTIONIST',
      },
    })

    await tx.staffBranch.create({
      data: {
        userId: receptionist.id,
        branchId: branch.id,
      },
    })

    const doctorUser = await tx.user.create({
      data: {
        name: 'Dr. SQA Live',
        email: emails.doctor,
        passwordHash,
        role: 'DOCTOR',
      },
    })

    const doctor = await tx.doctor.create({
      data: {
        userId: doctorUser.id,
        specialization: 'Internal Medicine',
      },
    })

    const now = Date.now()

    const session = await tx.session.create({
      data: {
        doctorId: doctor.id,
        branchId: branch.id,
        startsAt: new Date(now + 3600000),
        endsAt: new Date(now + 10800000),
        capacity: 5,
        nextSerial: 1,
        status: 'OPEN',
      },
    })

    return {
      runId,
      branchId: branch.id,
      sessionId: session.id,
      patientId: patient.id,

      accounts: {
        patient: {
          email: emails.patient,
          password,
        },
        reception: {
          email: emails.reception,
          password,
        },
        doctor: {
          email: emails.doctor,
          password,
        },
      },
    }
  })
}

async function activateSession() {
  const session = await findSession(prisma)

  await prisma.session.update({
    where: {
      id: session.id,
    },
    data: {
      startsAt: new Date(Date.now() - 60000),
    },
  })

  return { activated: true }
}

async function verifyFixture() {
  const session = await findSession(prisma)

  const appointments = await prisma.appointment.findMany({
    where: {
      sessionId: session.id,
    },
    select: {
      id: true,
      patientId: true,
      serial: true,
      status: true,
      checkedInAt: true,
      calledAt: true,
      completedAt: true,
    },
  })

  return {
    appointments,
    nextSerial: session.nextSerial,
    capacity: session.capacity,
  }
}

async function cleanupFixture() {
  await prisma.$transaction(async tx => {
    const branch = await tx.branch.findUnique({
      where: { name: branchName },
    })

    if (!branch) return

    const users = await tx.user.findMany({
      where: {
        email: {
          in: Object.values(emails),
        },
      },
      select: { id: true },
    })

    const userIds = users.map(user => user.id)

    await tx.appointment.deleteMany({
      where: {
        session: {
          branchId: branch.id,
        },
      },
    })

    await tx.session.deleteMany({
      where: {
        branchId: branch.id,
      },
    })

    await tx.staffBranch.deleteMany({
      where: {
        branchId: branch.id,
        userId: { in: userIds },
      },
    })

    await tx.notification.deleteMany({
      where: {
        userId: { in: userIds },
      },
    })

    await tx.auditLog.deleteMany({
      where: {
        actorId: { in: userIds },
      },
    })

    await tx.patient.deleteMany({
      where: {
        userId: { in: userIds },
      },
    })

    await tx.doctor.deleteMany({
      where: {
        userId: { in: userIds },
      },
    })

    await tx.user.deleteMany({
      where: {
        id: { in: userIds },
      },
    })

    await tx.branch.delete({
      where: {
        id: branch.id,
      },
    })
  })

  return { cleaned: true }
}

try {
  await assertDatabase()

  const operations = {
    create: createFixture,
    activate: activateSession,
    verify: verifyFixture,
    cleanup: cleanupFixture,
  }

  const handler = operations[operation]

  if (!handler) {
    throw new Error('Unknown E2E fixture operation')
  }

  const result = await handler()

  console.log(JSON.stringify(result))
} finally {
  await prisma.$disconnect()
}
