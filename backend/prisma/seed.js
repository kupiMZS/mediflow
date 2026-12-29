import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function createUser(name, email, password, role) {
  const passwordHash = await bcrypt.hash(password, 12)

  return prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name,
      email,
      passwordHash,
      role,
    },
  })
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Development seeding is forbidden in production. Use seed:production.'
    )
  }

  const dhaka = await prisma.branch.upsert({
    where: { name: 'Dhaka Branch' },
    update: {},
    create: {
      name: 'Dhaka Branch',
      address: 'Fictional Medical Road, Dhaka',
    },
  })

  const mymensingh = await prisma.branch.upsert({
    where: { name: 'Mymensingh Branch' },
    update: {},
    create: {
      name: 'Mymensingh Branch',
      address: 'Fictional Health Avenue, Mymensingh',
    },
  })

  await createUser(
    'Demo Administrator',
    'admin@mediflow.demo',
    'DemoAdmin123!',
    'ADMIN'
  )

  const doctorUser = await createUser(
    'Dr. Ahmed Rahman',
    'doctor@mediflow.demo',
    'DemoDoctor123!',
    'DOCTOR'
  )

  const doctorUser2 = await createUser(
    'Dr. Sarah Karim',
    'doctor2@mediflow.demo',
    'DemoDoctor123!',
    'DOCTOR'
  )

  const receptionist = await createUser(
    'Nusrat Jahan',
    'reception@mediflow.demo',
    'DemoReception123!',
    'RECEPTIONIST'
  )

  const patientUser = await createUser(
    'Rahim Hasan',
    'patient@mediflow.demo',
    'DemoPatient123!',
    'PATIENT'
  )

  const patientUser2 = await createUser(
    'Karim Hossain',
    'patient2@mediflow.demo',
    'DemoPatient123!',
    'PATIENT'
  )

  const doctor = await prisma.doctor.upsert({
    where: { userId: doctorUser.id },
    update: {},
    create: {
      userId: doctorUser.id,
      specialization: 'Internal Medicine',
    },
  })

  const doctor2 = await prisma.doctor.upsert({
    where: { userId: doctorUser2.id },
    update: {},
    create: {
      userId: doctorUser2.id,
      specialization: 'Cardiology',
    },
  })

  await prisma.patient.upsert({
    where: { userId: patientUser.id },
    update: {},
    create: {
      userId: patientUser.id,
      name: 'Rahim Hasan',
      phone: 'DEMO-0001',
      dateOfBirth: new Date('1995-06-15'),
    },
  })

  await prisma.patient.upsert({
    where: { userId: patientUser2.id },
    update: {},
    create: {
      userId: patientUser2.id,
      name: 'Karim Hossain',
      phone: 'DEMO-0002',
      dateOfBirth: new Date('1998-03-10'),
    },
  })

  await prisma.staffBranch.upsert({
    where: {
      userId_branchId: {
        userId: receptionist.id,
        branchId: dhaka.id,
      },
    },
    update: {},
    create: {
      userId: receptionist.id,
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

    await prisma.session.upsert({
      where: { id: session.id },
      update: {},
      create: {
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

  console.log('Demo data created successfully')
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
