import { ErrorModel } from '@/base/errors/error-model'
import { NestFastifyApplication } from '@nestjs/platform-fastify'
import { Pool } from 'pg'
import request from 'supertest'

import {
  cookieValue,
  createApp,
  createPool,
  Fixtures,
  PASSWORD,
} from './e2e-fixtures'

describe('AuthController (e2e)', () => {
  let app: NestFastifyApplication
  let pool: Pool
  let fixtures: Fixtures
  let user: { id: string; email: string }

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    user = await fixtures.user('login')
    app = await createApp()
  })

  afterAll(async () => {
    await app?.close()
    await fixtures?.cleanup()
    await pool?.end()
  })

  it('/auth/login (POST) inicia sesión y deja las cookies', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email.toUpperCase(), password: PASSWORD })
      .expect(201)

    expect(response.body).toMatchObject({
      id: user.id,
      email: user.email,
      roleId: null,
      condominiumId: null,
    })
    expect(cookieValue(response, 'accessToken')).toEqual(expect.any(String))
    expect(cookieValue(response, 'refreshToken')).toEqual(expect.any(String))
  })

  it('/auth/login (POST) rechaza una contraseña incorrecta', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password: 'Otra*Clave123' })

    expect(response.status).toBeGreaterThanOrEqual(400)
    expect(cookieValue(response, 'accessToken')).toBeUndefined()
  })

  it('/auth/login (POST) validation error', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'invalid-email', password: '' })
      .expect(422)

    const body = response.body as ErrorModel
    expect(body.type).toBe('validation')
    expect(body.code).toBe('Schema.ValidationError')
    expect(body.message).toBe('Errores de validación:')
    expect(body.traceId).toEqual(expect.any(String))
    expect(body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'email',
          message: 'El email no es válido.',
        }),
        expect.objectContaining({ property: 'password' }),
      ]),
    )
  })

  it('rechaza las peticiones privadas sin token', async () => {
    const response = await request(app.getHttpServer()).get('/units/mine')

    expect(response.status).toBe(401)
  })
})
