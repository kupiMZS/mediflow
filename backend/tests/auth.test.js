import {
  describe,
  it,
  expect,
  afterAll,
} from 'vitest'

import request from 'supertest'

import app from '../src/app.js'
import prisma from '../src/config/prisma.js'

afterAll(async () => {
  await prisma.$disconnect()
})

async function login(email, password) {
  return request(app)
    .post('/api/auth/login')
    .send({ email, password })
}

async function authenticatedLogin(email, password) {
  const response = await login(email, password)

  expect(response.status).toBe(200)
  expect(response.body.token).toBeTypeOf('string')

  return response.body.token
}

describe('MediFlow Authentication', () => {

  it('TC-01: connects to PostgreSQL successfully', async () => {
    const response = await request(app)
      .get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body.database).toBe('connected')
  })

  it('TC-02: allows valid patient login', async () => {
    const response = await login(
      'patient@mediflow.demo',
      'DemoPatient123!'
    )

    expect(response.status).toBe(200)
    expect(response.body.token).toBeTypeOf('string')
    expect(response.body.user.role).toBe('PATIENT')
  })

  it('TC-03: does not expose password hashes', async () => {
    const response = await login(
      'patient@mediflow.demo',
      'DemoPatient123!'
    )

    expect(response.status).toBe(200)
    expect(response.body.user.passwordHash).toBeUndefined()
    expect(response.body.passwordHash).toBeUndefined()
  })

  it('TC-04: rejects incorrect passwords', async () => {
    const response = await login(
      'patient@mediflow.demo',
      'wrong-password'
    )

    expect(response.status).toBe(401)
  })

  it('TC-05: rejects invalid email input', async () => {
    const response = await login(
      'invalid-email',
      'password'
    )

    expect(response.status).toBe(400)
  })

  it('TC-06: rejects unauthenticated access', async () => {
    const response = await request(app)
      .get('/api/auth/me')

    expect(response.status).toBe(401)
  })

  it('TC-07: rejects invalid JWT tokens', async () => {
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid-token')

    expect(response.status).toBe(401)
  })

  it('TC-08: returns authenticated user profile', async () => {
    const token = await authenticatedLogin(
      'patient@mediflow.demo',
      'DemoPatient123!'
    )

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(200)
    expect(response.body.user.role).toBe('PATIENT')
    expect(response.body.user.email).toBe(
      'patient@mediflow.demo'
    )
  })

})

describe('MediFlow Role-Based Authorization', () => {

  it('TC-09: prevents patient access to admin APIs', async () => {
    const token = await authenticatedLogin(
      'patient@mediflow.demo',
      'DemoPatient123!'
    )

    const response = await request(app)
      .get('/api/admin/check')
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(403)
  })

  it('TC-10: allows admin access to admin APIs', async () => {
    const token = await authenticatedLogin(
      'admin@mediflow.demo',
      'DemoAdmin123!'
    )

    const response = await request(app)
      .get('/api/admin/check')
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(200)
  })

  it('TC-11: allows doctor access to doctor APIs', async () => {
    const token = await authenticatedLogin(
      'doctor@mediflow.demo',
      'DemoDoctor123!'
    )

    const response = await request(app)
      .get('/api/doctor/check')
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(200)
  })

  it('TC-12: allows receptionist access to reception APIs', async () => {
    const token = await authenticatedLogin(
      'reception@mediflow.demo',
      'DemoReception123!'
    )

    const response = await request(app)
      .get('/api/reception/check')
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(200)
  })

  it('TC-13: prevents receptionist access to doctor APIs', async () => {
    const token = await authenticatedLogin(
      'reception@mediflow.demo',
      'DemoReception123!'
    )

    const response = await request(app)
      .get('/api/doctor/check')
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(403)
  })

})
