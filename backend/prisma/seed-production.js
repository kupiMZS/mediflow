import dotenv from 'dotenv'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import {
  readFileSync,
  writeFileSync,
  existsSync,
} from 'node:fs'

const config = dotenv.parse(
  readFileSync('.env.production')
)

if (
  config.NODE_ENV !== 'production' ||
  process.env.CONFIRM_PRODUCTION_SEED !== 'mediflow'
) {
  throw new Error('Production seeding not authorized')
}

const direct = new URL(config.DIRECT_DATABASE_URL)

if (
  !['postgresql:', 'postgres:'].includes(direct.protocol) ||
  direct.hostname !==
    'ep-silent-king-brlmhb28.c-6.ap-southeast-1.aws.neon.tech' ||
  direct.pathname !== '/neondb' ||
  !['require', 'verify-ca', 'verify-full'].includes(
    direct.searchParams.get('sslmode')
  )
) {
  throw new Error('Unexpected production database target')
}

const credentialsFile = '.env.production.demo-credentials'

const accounts = [
  {
    name: 'Demo Administrator',
    email: 'admin@mediflow.demo',
    role: 'ADMIN',
  },
  {
    name: 'Demo Doctor One',
    email: 'doctor@mediflow.demo',
    role: 'DOCTOR',
  },
  {
    name: 'Demo Doctor Two',
    email: 'doctor2@mediflow.demo',
    role: 'DOCTOR',
  },
  {
    name: 'Demo Receptionist',
    email: 'reception@mediflow.demo',
    role: 'RECEPTIONIST',
  },
  {
    name: 'Demo Patient One',
    email: 'patient@mediflow.demo',
    role: 'PATIENT',
  },
  {
    name: 'Demo Patient Two',
    email: 'patient2@mediflow.demo',
    role: 'PATIENT',
  },
]

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: config.DIRECT_DATABASE_URL,
    },
  },
})

async function main() {
  const rows = await prisma.$queryRaw`
    SELECT current_database() AS name
  `

  if (rows[0].name !== 'neondb') {
    throw new Error('Database identity verification failed')
  }

  if (existsSync(credentialsFile)) {
    throw new Error(
      'Credentials file already exists. Refusing to overwrite it.'
    )
  }

  const existingUsers = await prisma.user.count()

  if (existingUsers !== 0) {
    throw new Error(
      'Database already contains users. Seeding refused.'
    )
  }

  const credentials = await Promise.all(
    accounts.map(async (account) => {
      const password = randomBytes(24).toString('hex')

      return {
        ...account,
        password,
        passwordHash: await bcrypt.hash(password, 12),
      }
    })
  )

  writeFileSync(
    credentialsFile,
    credentials.map((account) =>
      [
        `Role: ${account.role}`,
        `Email: ${account.email}`,
        `Password: ${account.password}`,
      ].join('\n')
    ).join('\n\n') + '\n',
    {
      mode: 0o600,
      flag: 'wx',
    }
  )

  console.log('PASS: Private credentials file created')

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      LOCK TABLE "User" IN SHARE ROW EXCLUSIVE MODE
    `

    const counts = await Promise.all([
      tx.user.count(),
      tx.branch.count(),
      tx.doctor.count(),
      tx.patient.count(),
      tx.staffBranch.count(),
      tx.session.count(),
      tx.appointment.count(),
      tx.notification.count(),
      tx.auditLog.count(),
    ])

    if (counts.some((count) => count !== 0)) {
      throw new Error(
        'Application database is not empty. Seeding refused.'
      )
    }

    const users = {}

    for (const account of credentials) {
      users[account.email] = await tx.user.create({
        data: {
          name: account.name,
          email: account.email,
          role: account.role,
          passwordHash: account.passwordHash,
        },
      })
    }

    const dhaka = await tx.branch.create({
      data: {
        name: 'Dhaka Branch',
        address: 'Fictional Medical Road, Dhaka',
      },
    })

    const mymensingh = await tx.branch.create({
      data: {
        name: 'Mymensingh Branch',
        address: 'Fictional Health Avenue, Mymensingh',
      },
    })

    const doctor = await tx.doctor.create({
      data: {
        userId: users['doctor@mediflow.demo'].id,
        specialization: 'Internal Medicine',
      },
    })

    const doctor2 = await tx.doctor.create({
      data: {
        userId: users['doctor2@mediflow.demo'].id,
        specialization: 'Cardiology',
      },
    })

    await tx.patient.create({
      data: {
        userId: users['patient@mediflow.demo'].id,
        name: 'Demo Patient One',
        phone: 'DEMO-0001',
        dateOfBirth: new Date('1995-06-15'),
      },
    })

    await tx.patient.create({
      data: {
        userId: users['patient2@mediflow.demo'].id,
        name: 'Demo Patient Two',
        phone: 'DEMO-0002',
        dateOfBirth: new Date('1998-03-10'),
      },
    })

    await tx.staffBranch.create({
      data: {
        userId: users['reception@mediflow.demo'].id,
        branchId: dhaka.id,
      },
    })

    const sessions = [
      {
        id: 'demo-session-001',
        doctorId: doctor.id,
        branchId: dhaka.id,
        capacity: 20,
        offset: 1,
      },
      {
        id: 'demo-session-002',
        doctorId: doctor.id,
        branchId: dhaka.id,
        capacity: 15,
        offset: 25,
      },
      {
        id: 'demo-session-003',
        doctorId: doctor2.id,
        branchId: mymensingh.id,
        capacity: 10,
        offset: 2,
      },
    ]

    for (const session of sessions) {
      const startsAt = new Date(
        Date.now() + session.offset * 60 * 60 * 1000
      )

      const endsAt = new Date(
        startsAt.getTime() + 3 * 60 * 60 * 1000
      )

      await tx.session.create({
        data: {
          id: session.id,
          doctorId: session.doctorId,
          branchId: session.branchId,
          capacity: session.capacity,
          startsAt,
          endsAt,
          status: 'OPEN',
        },
      })
    }
  }, {
    maxWait: 15000,
    timeout: 60000,
    isolationLevel: 'Serializable',
  })

  console.log('PASS: Production seed transaction committed')
  console.log('Users: 6')
  console.log('Branches: 2')
  console.log('Doctors: 2')
  console.log('Patients: 2')
  console.log('Staff assignments: 1')
  console.log('Consultation sessions: 3')
  console.log(`Credentials saved privately to ${credentialsFile}`)
}

main()
  .catch((error) => {
    console.error('FAIL: Production seeding did not complete')
    console.error('Error type:', error.name)
    console.error('Error code:', error.code || 'N/A')
    console.error(
      'Do not delete the credentials file or retry before checking database state.'
    )
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
