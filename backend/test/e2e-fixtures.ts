import { AppModule } from '@/infrastructure/api/app.module'
import cookie from '@fastify/cookie'
import multipart from '@fastify/multipart'
import { Test } from '@nestjs/testing'
import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import request from 'supertest'

import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify'

/**
 * Helpers for the e2e suites. They run against a real Postgres with the
 * migrations applied (`DATABASE_URL`); every suite creates its own data
 * with a unique suffix and deletes it at the end, so the seed stays as is
 * and the suites can run again on the same database.
 */

export const ROLE_CONDOMINIUM_ADMIN = 'a0000000-0000-4000-8000-000000000003'
export const ROLE_OWNER = 'a0000000-0000-4000-8000-000000000004'
export const PASSWORD = 'E2e*Test123'

// The guard and the token builder read these on every request.
process.env.JWT_SECRET ??= 'e2e-secret'
process.env.JWT_EMISOR ??= 'vivania-e2e'

export async function createApp(): Promise<NestFastifyApplication> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile()

  const app = moduleFixture.createNestApplication<NestFastifyApplication>(
    new FastifyAdapter(),
  )
  await app.register(cookie as never)
  await app.register(multipart as never)
  await app.init()
  await app.getHttpAdapter().getInstance().ready()
  return app
}

export function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    const message =
      'Las pruebas e2e necesitan DATABASE_URL apuntando a un Postgres ' +
      'con las migraciones aplicadas (pnpm prisma migrate deploy).'
    throw new Error(message)
  }
  return new Pool({ connectionString })
}

export interface FixtureUnit {
  id: string
  number: string
}

export interface FixtureCondominium {
  id: string
  name: string
  units: FixtureUnit[]
}

/** Inserts tenant data directly, like the seed migrations do. */
export class Fixtures {
  readonly suffix = randomUUID().slice(0, 8)
  private readonly userIds: string[] = []
  private readonly condominiumIds: string[] = []
  private passwordHash = ''

  constructor(private readonly pool: Pool) { }

  async condominium(
    label: string,
    unitCount: number,
  ): Promise<FixtureCondominium> {
    const id = randomUUID()
    const name = `E2E ${label} ${this.suffix}`
    const taxId = `E2E-${label}-${this.suffix}`
    await this.pool.query(
      `INSERT INTO "Condominiums"
        ("id", "name", "tax_id", "address", "city", "active", "updated_at")
       VALUES ($1, $2, $3, 'Calle 1 # 2-3', 'Bogotá', true, NOW())`,
      [id, name, taxId],
    )
    this.condominiumIds.push(id)

    const units: FixtureUnit[] = []
    const coefficient = 100 / unitCount
    for (let index = 1; index <= unitCount; index++) {
      const unitId = randomUUID()
      const number = `${label}-${index}`
      await this.pool.query(
        `INSERT INTO "Units"
          ("id", "condominiumId", "type", "tower", "number", "area",
           "coefficient", "active", "updated_at")
         VALUES ($1, $2, 'APARTMENT', '', $3, 50, $4, true, NOW())`,
        [unitId, id, number, coefficient.toFixed(6)],
      )
      units.push({ id: unitId, number })
    }

    return { id, name, units }
  }

  async user(label: string): Promise<{ id: string; email: string }> {
    if (!this.passwordHash) this.passwordHash = await bcrypt.hash(PASSWORD, 4)

    const id = randomUUID()
    const email = `e2e.${label}.${this.suffix}@vivania.test`
    await this.pool.query(
      `INSERT INTO "Users"
        ("id", "email", "password", "firstName", "lastName", "active",
         "email_verified", "updated_at")
       VALUES ($1, $2, $3, 'E2E', $4, true, true, NOW())`,
      [id, email, this.passwordHash, label],
    )
    this.userIds.push(id)
    return { id, email }
  }

  async membership(
    userId: string,
    condominiumId: string,
    roleId: string,
  ): Promise<string> {
    const id = randomUUID()
    await this.pool.query(
      `INSERT INTO "Memberships"
        ("id", "userId", "condominiumId", "roleId", "active", "updated_at")
       VALUES ($1, $2, $3, $4, true, NOW())`,
      [id, userId, condominiumId, roleId],
    )
    return id
  }

  async owner(userId: string, unitId: string): Promise<string> {
    const id = randomUUID()
    await this.pool.query(
      `INSERT INTO "UnitResidents"
        ("id", "unitId", "userId", "relation", "start_date", "updated_at")
       VALUES ($1, $2, $3, 'OWNER', CURRENT_DATE, NOW())`,
      [id, unitId, userId],
    )
    return id
  }

  async cleanup(): Promise<void> {
    const condominiums = this.condominiumIds
    const users = this.userIds
    await this.pool.query(
      `DELETE FROM "UnitResidents" WHERE "unitId" IN
        (SELECT "id" FROM "Units" WHERE "condominiumId" = ANY($1))
       OR "userId" = ANY($2)`,
      [condominiums, users],
    )
    await this.pool.query(
      `DELETE FROM "Memberships"
       WHERE "condominiumId" = ANY($1) OR "userId" = ANY($2)`,
      [condominiums, users],
    )
    await this.pool.query(
      'DELETE FROM "Units" WHERE "condominiumId" = ANY($1)',
      [condominiums],
    )
    await this.pool.query(
      'DELETE FROM "Condominiums" WHERE "id" = ANY($1)',
      [condominiums],
    )
    await this.pool.query(
      'DELETE FROM "VerifyCodes" WHERE "userId" = ANY($1)',
      [users],
    )
    await this.pool.query('DELETE FROM "Users" WHERE "id" = ANY($1)', [
      users,
    ])
  }
}

/** Reads a cookie value from a response's Set-Cookie headers. */
export function cookieValue(
  response: request.Response,
  name: string,
): string | undefined {
  const header = response.headers['set-cookie'] as unknown
  const cookies = Array.isArray(header) ? (header as string[]) : []
  const prefix = `${name}=`
  const match = cookies.find((item) => item.startsWith(prefix))
  if (!match) return undefined

  const pair = match.split(';')[0]
  return pair.slice(prefix.length)
}
