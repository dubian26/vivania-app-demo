import { NestFastifyApplication } from '@nestjs/platform-fastify'
import jwt from 'jsonwebtoken'
import { Pool } from 'pg'
import request from 'supertest'

import {
  cookieValue,
  createApp,
  createPool,
  FixtureCondominium,
  Fixtures,
  PASSWORD,
  ROLE_CONDOMINIUM_ADMIN,
  ROLE_OWNER,
} from './e2e-fixtures'

/**
 * F0-14: isolation between condominiums (tenants) through the real API
 * and Postgres. A user of one condominium cannot read or change data of
 * another, and the condominium carried in the JWT is validated again on
 * every request against the current membership.
 */
describe('Aislamiento entre copropiedades (e2e)', () => {
  let app: NestFastifyApplication
  let pool: Pool
  let fixtures: Fixtures

  let alpha: FixtureCondominium
  let beta: FixtureCondominium
  let adminAlpha: { id: string; email: string }
  let adminBeta: { id: string; email: string }
  let dual: { id: string; email: string }
  let outsider: { id: string; email: string }
  let adminBetaMembership: string
  let betaResident: string

  const server = () => app.getHttpServer()

  async function login(email: string): Promise<string> {
    const response = await request(server())
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(201)
    const token = cookieValue(response, 'accessToken')
    if (!token) throw new Error('El login no devolvió accessToken')
    return token
  }

  async function switchTo(
    token: string,
    condominiumId: string,
  ): Promise<string> {
    const response = await request(server())
      .post('/auth/switch-condominium')
      .set('Authorization', `Bearer ${token}`)
      .send({ condominiumId })
      .expect(200)
    const next = cookieValue(response, 'accessToken')
    if (!next) throw new Error('El cambio no devolvió accessToken')
    return next
  }

  // Domain and permission errors share the GlobalExceptionFilter contract:
  // 422 with the error code in the body.
  function expectError(response: request.Response, code: string) {
    expect(response.status).toBe(422)
    expect(response.body).toMatchObject({ code })
  }

  function get(token: string, url: string) {
    return request(server())
      .get(url)
      .set('Authorization', `Bearer ${token}`)
  }

  async function unitRow(id: string) {
    const result = await pool.query(
      'SELECT "number", "active", "coefficient" FROM "Units" WHERE "id" = $1',
      [id],
    )
    return result.rows[0] as {
      number: string
      active: boolean
      coefficient: string
    }
  }

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)

    alpha = await fixtures.condominium('ALFA', 4)
    beta = await fixtures.condominium('BETA', 2)

    adminAlpha = await fixtures.user('admin-alfa')
    adminBeta = await fixtures.user('admin-beta')
    dual = await fixtures.user('dual')
    outsider = await fixtures.user('sin-membresia')

    await fixtures.membership(
      adminAlpha.id,
      alpha.id,
      ROLE_CONDOMINIUM_ADMIN,
    )
    adminBetaMembership = await fixtures.membership(
      adminBeta.id,
      beta.id,
      ROLE_CONDOMINIUM_ADMIN,
    )
    // Like José in the seed: administers one condominium and owns a unit
    // in the other one.
    await fixtures.membership(dual.id, alpha.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(dual.id, beta.id, ROLE_OWNER)
    betaResident = await fixtures.owner(dual.id, beta.units[0].id)

    await pool.query(
      'UPDATE "Condominiums" SET "quorum_percent" = 45 WHERE "id" = $1',
      [alpha.id],
    )

    app = await createApp()
  })

  afterAll(async () => {
    await app?.close()
    await fixtures?.cleanup()
    await pool?.end()
  })

  describe('lecturas', () => {
    it('cada administrador solo ve las unidades propias', async () => {
      const tokenAlpha = await login(adminAlpha.email)
      const tokenBeta = await login(adminBeta.email)

      const alphaUnits = await get(tokenAlpha, '/units/search?skip=0&take=100')
        .expect(200)
      const betaUnits = await get(tokenBeta, '/units/search?skip=0&take=100')
        .expect(200)

      const alphaBody = alphaUnits.body as { data: { id: string }[] }
      const betaBody = betaUnits.body as { data: { id: string }[] }
      const alphaIds = alphaBody.data.map((unit) => unit.id)
      const betaIds = betaBody.data.map((unit) => unit.id)
      const expectedAlpha = alpha.units.map((unit) => unit.id)
      const expectedBeta = beta.units.map((unit) => unit.id)

      expect(alphaIds.sort()).toEqual(expectedAlpha.sort())
      expect(betaIds.sort()).toEqual(expectedBeta.sort())
    })

    it('resumen y reglamento son los de la copropiedad activa', async () => {
      const tokenBeta = await login(adminBeta.email)

      const summary = await get(tokenBeta, '/units/summary').expect(200)
      const summaryBody = summary.body as { activeUnits: number }
      expect(summaryBody.activeUnits).toBe(beta.units.length)

      const rules = await get(tokenBeta, '/condominiums/current/rules')
        .expect(200)
      // Alpha has a different quorum (beforeAll): Beta keeps the default.
      const rulesBody = rules.body as { quorumPercent: number }
      expect(rulesBody.quorumPercent).toBe(50)
    })

    it('no lista las personas de una unidad de otra copropiedad', async () => {
      const tokenAlpha = await login(adminAlpha.email)
      const foreignUnit = beta.units[0].id

      const response = await get(tokenAlpha, `/units/${foreignUnit}/residents`)
      expectError(response, 'Unit.NotExists')
    })

    it('un administrador no ve los miembros de otra copropiedad', async () => {
      const tokenAlpha = await login(adminAlpha.email)

      const response = await get(tokenAlpha, `/condominiums/${beta.id}/members`)
      expectError(response, 'Auth.NoAutorizado')
    })
  })

  describe('escrituras', () => {
    it('no edita una unidad de otra copropiedad', async () => {
      const tokenAlpha = await login(adminAlpha.email)
      const target = beta.units[1]
      const before = await unitRow(target.id)

      const response = await request(server())
        .put('/units')
        .set('Authorization', `Bearer ${tokenAlpha}`)
        .send({ id: target.id, number: 'HACKED', coefficient: 1 })
      expectError(response, 'Unit.NotExists')

      expect(await unitRow(target.id)).toEqual(before)
    })

    it('no inactiva una unidad de otra copropiedad', async () => {
      const tokenAlpha = await login(adminAlpha.email)
      const target = beta.units[1]

      const response = await request(server())
        .delete(`/units/${target.id}`)
        .set('Authorization', `Bearer ${tokenAlpha}`)
      expectError(response, 'Unit.NotExists')

      const row = await unitRow(target.id)
      expect(row.active).toBe(true)
    })

    it('no vincula ni desvincula personas en otra copropiedad', async () => {
      const tokenAlpha = await login(adminAlpha.email)
      const target = beta.units[0].id

      const add = await request(server())
        .post(`/units/${target}/residents`)
        .set('Authorization', `Bearer ${tokenAlpha}`)
        .send({
          email: outsider.email,
          firstName: 'E2E',
          lastName: 'Intruso',
          relation: 'TENANT',
        })
      expectError(add, 'Unit.NotExists')

      const end = await request(server())
        .patch(`/units/${target}/residents/${betaResident}/end`)
        .set('Authorization', `Bearer ${tokenAlpha}`)
        .send({ endDate: new Date().toISOString().slice(0, 10) })
      expectError(end, 'Unit.NotExists')

      const links = await pool.query(
        'SELECT "end_date" FROM "UnitResidents" WHERE "unitId" = $1',
        [target],
      )
      expect(links.rows).toEqual([{ end_date: null }])
    })

    it('cambiar el reglamento no afecta a otra copropiedad', async () => {
      const tokenBeta = await login(adminBeta.email)
      const rules = {
        quorumPercent: 60,
        qualifiedMajorityPercent: 80,
        maxProxiesPerPerson: 2,
        votingBasis: 'UNIT',
        delinquentCanVote: false,
        ordinaryNoticeDays: 20,
        extraordinaryNoticeDays: 8,
      }

      await request(server())
        .put('/condominiums/current/rules')
        .set('Authorization', `Bearer ${tokenBeta}`)
        .send(rules)
        .expect(200)

      const result = await pool.query(
        `SELECT "id", "quorum_percent"::float AS quorum
         FROM "Condominiums" WHERE "id" = ANY($1)`,
        [[alpha.id, beta.id]],
      )
      const rows = result.rows as { id: string; quorum: number }[]
      const byId = new Map(rows.map((row) => [row.id, row.quorum]))
      expect(byId.get(beta.id)).toBe(60)
      expect(byId.get(alpha.id)).toBe(45)
    })

    it('no gestiona miembros de otra copropiedad', async () => {
      const tokenAlpha = await login(adminAlpha.email)

      const response = await request(server())
        .put(`/condominiums/${beta.id}/members/${adminBetaMembership}`)
        .set('Authorization', `Bearer ${tokenAlpha}`)
        .send({ roleId: ROLE_OWNER, active: false })
      expectError(response, 'Auth.NoAutorizado')

      const membership = await pool.query(
        'SELECT "roleId", "active" FROM "Memberships" WHERE "id" = $1',
        [adminBetaMembership],
      )
      expect(membership.rows).toEqual([
        { roleId: ROLE_CONDOMINIUM_ADMIN, active: true },
      ])
    })
  })

  describe('copropiedad en el token', () => {
    it('no permite cambiar a una copropiedad sin membresía', async () => {
      const tokenAlpha = await login(adminAlpha.email)

      const response = await request(server())
        .post('/auth/switch-condominium')
        .set('Authorization', `Bearer ${tokenAlpha}`)
        .send({ condominiumId: beta.id })
      expectError(response, 'Condominium.AccessDenied')
      expect(cookieValue(response, 'accessToken')).toBeUndefined()
    })

    it('ignora un token firmado con una copropiedad ajena', async () => {
      // Even with a valid signature (e.g. a leaked secret or an old
      // token), the guard checks the membership again.
      const secret = process.env.JWT_SECRET as string
      const forged = jwt.sign(
        {
          id: adminAlpha.id,
          email: adminAlpha.email,
          firstName: 'E2E',
          lastName: 'admin-alfa',
          roleId: null,
          condominiumId: beta.id,
          condominiumName: beta.name,
        },
        secret,
        { expiresIn: '5m', issuer: process.env.JWT_EMISOR },
      )

      const response = await get(forged, '/units/search?skip=0&take=100')
      expect(response.body).toMatchObject({
        code: 'Condominium.NotSelected',
      })
    })

    it('una persona ve datos y permisos distintos en cada una', async () => {
      const first = await login(dual.email)
      const inAlpha = await switchTo(first, alpha.id)

      const alphaUnits = await get(inAlpha, '/units/search?skip=0&take=100')
        .expect(200)
      const alphaBody = alphaUnits.body as { data: unknown[] }
      expect(alphaBody.data).toHaveLength(alpha.units.length)

      const inBeta = await switchTo(inAlpha, beta.id)

      // As an owner in Beta: no unit administration...
      const search = await get(inBeta, '/units/search?skip=0&take=100')
      expectError(search, 'Auth.NoAutorizado')

      // ...but sees their own unit there, and only that one.
      const mine = await get(inBeta, '/units/mine').expect(200)
      const mineBody = mine.body as { units: { id: string }[] }
      const mineIds = mineBody.units.map((unit) => unit.id)
      expect(mineIds).toEqual([beta.units[0].id])

      const permissions = async (token: string) => {
        const response = await get(token, '/permissions/me').expect(200)
        const items = response.body as { path: string }[]
        return items.map((item) => item.path)
      }
      const alphaPaths = await permissions(inAlpha)
      const betaPaths = await permissions(inBeta)
      expect(alphaPaths).toContain('/unidades/editar')
      expect(betaPaths).not.toContain('/unidades/editar')
      expect(betaPaths).toContain('/mis-unidades/acceso')
    })

    it('al inactivar la membresía la sesión pierde el acceso', async () => {
      const tokenBeta = await login(adminBeta.email)
      await get(tokenBeta, '/units/summary').expect(200)

      await pool.query(
        'UPDATE "Memberships" SET "active" = false WHERE "id" = $1',
        [adminBetaMembership],
      )
      try {
        const response = await get(tokenBeta, '/units/summary')
        expect(response.body).toMatchObject({
          code: 'Condominium.NotSelected',
        })
      } finally {
        await pool.query(
          'UPDATE "Memberships" SET "active" = true WHERE "id" = $1',
          [adminBetaMembership],
        )
      }
    })

    it('sin membresía no se leen datos de ninguna copropiedad', async () => {
      const token = await login(outsider.email)

      const units = await get(token, '/units/search?skip=0&take=100')
      expect(units.body).toMatchObject({ code: 'Condominium.NotSelected' })

      const condominiums = await get(token, '/auth/condominiums').expect(200)
      expect(condominiums.body).toEqual([])
    })
  })
})
