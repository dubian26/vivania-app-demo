import { NestFastifyApplication } from '@nestjs/platform-fastify'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Pool } from 'pg'
import request from 'supertest'
import { AttendeeQrService } from '@/application/assembly/attendee-qr.service'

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

const ROLE_MODERATOR = 'a0000000-0000-4000-8000-000000000007'

interface AssemblyBody {
  id: string
  status: string
  type: string
  location: string
  scheduledAt: string
  convenedAt: string | null
}

/**
 * F2-01/F2-02: an assembly is created as a draft, edited while it is a
 * draft and convened; other condominiums and roles without permission
 * cannot touch it.
 */
describe('Asambleas (e2e)', () => {
  let app: NestFastifyApplication
  let pool: Pool
  let fixtures: Fixtures

  let alpha: FixtureCondominium
  let beta: FixtureCondominium
  let adminAlpha: { id: string; email: string }
  let adminBeta: { id: string; email: string }
  let owner: { id: string; email: string }
  let moderator: { id: string; email: string }

  const server = () => app.getHttpServer()

  async function tokenFor(email: string, condominiumId: string) {
    const login = await request(server())
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(201)
    const token = cookieValue(login, 'accessToken')
    const switched = await request(server())
      .post('/auth/switch-condominium')
      .set('Authorization', `Bearer ${token}`)
      .send({ condominiumId })
      .expect(200)
    const next = cookieValue(switched, 'accessToken')
    if (!next) throw new Error('El cambio no devolvió accessToken')
    return next
  }

  function expectError(response: request.Response, code: string) {
    expect(response.status).toBe(422)
    expect(response.body).toMatchObject({ code })
  }

  const send = (
    method: 'get' | 'post' | 'put' | 'delete',
    token: string,
    url: string,
  ) => request(server())[method](url).set('Authorization', `Bearer ${token}`)

  const payload = {
    type: 'ORDINARY',
    date: '2099-03-15',
    time: '19:00',
    location: 'Salón comunal',
  }

  const storageDir = mkdtempSync(join(tmpdir(), 'vivania-e2e-'))

  beforeAll(async () => {
    process.env.FILE_STORAGE_DIR = storageDir
    pool = createPool()
    fixtures = new Fixtures(pool)
    alpha = await fixtures.condominium('ASA', 2)
    beta = await fixtures.condominium('ASB', 2)

    adminAlpha = await fixtures.user('asm-admin-a')
    adminBeta = await fixtures.user('asm-admin-b')
    owner = await fixtures.user('asm-owner')
    moderator = await fixtures.user('asm-moderador')
    await fixtures.membership(adminAlpha.id, alpha.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(adminBeta.id, beta.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(owner.id, alpha.id, ROLE_OWNER)
    await fixtures.membership(moderator.id, alpha.id, ROLE_MODERATOR)

    app = await createApp()
  })

  afterAll(async () => {
    await app?.close()
    await fixtures?.cleanup()
    await pool?.end()
    rmSync(storageDir, { recursive: true, force: true })
  })

  it('crea, edita y convoca una asamblea', async () => {
    const token = await tokenFor(adminAlpha.email, alpha.id)

    const created = await send('post', token, '/assemblies')
      .send(payload)
      .expect(201)
    const id = (created.body as { id: string }).id

    const edited = { ...payload, id, type: 'EXTRAORDINARY', time: '18:30' }
    await send('put', token, '/assemblies').send(edited).expect(200)

    const detail = await send('get', token, `/assemblies/${id}`).expect(200)
    const body = detail.body as AssemblyBody
    expect(body).toMatchObject({
      status: 'DRAFT',
      type: 'EXTRAORDINARY',
      location: 'Salón comunal',
    })
    // 18:30 in Colombia (UTC-5).
    expect(body.scheduledAt).toBe('2099-03-15T23:30:00.000Z')

    await send('post', token, `/assemblies/${id}/convene`).expect(200)
    const list = await send('get', token, '/assemblies/search?skip=0&take=10')
      .expect(200)
    const listBody = list.body as { totalRows: number; data: AssemblyBody[] }
    expect(listBody.totalRows).toBe(1)
    expect(listBody.data[0].status).toBe('CONVENED')
    expect(listBody.data[0].convenedAt).not.toBeNull()

    // A convened assembly keeps what was announced.
    const late = await send('put', token, '/assemblies').send(edited)
    expectError(late, 'Assembly.NotDraft')
    const again = await send('post', token, `/assemblies/${id}/convene`)
    expectError(again, 'Assembly.InvalidTransition')
  })

  it('aísla las asambleas entre copropiedades', async () => {
    const tokenAlpha = await tokenFor(adminAlpha.email, alpha.id)
    const tokenBeta = await tokenFor(adminBeta.email, beta.id)
    const created = await send('post', tokenAlpha, '/assemblies')
      .send(payload)
      .expect(201)
    const id = (created.body as { id: string }).id

    const read = await send('get', tokenBeta, `/assemblies/${id}`)
    expectError(read, 'Assembly.NotExists')
    const write = await send('put', tokenBeta, '/assemblies').send({
      ...payload,
      id,
      location: 'Otro lugar',
    })
    expectError(write, 'Assembly.NotExists')
    const convene = await send('post', tokenBeta, `/assemblies/${id}/convene`)
    expectError(convene, 'Assembly.NotExists')

    const row = await pool.query(
      'SELECT "location", "status" FROM "Assemblies" WHERE "id" = $1',
      [id],
    )
    expect(row.rows[0]).toEqual({ location: 'Salón comunal', status: 'DRAFT' })
  })

  it('el moderador consulta y el propietario no gestiona', async () => {
    const tokenModerator = await tokenFor(moderator.email, alpha.id)
    const tokenOwner = await tokenFor(owner.email, alpha.id)

    await send('get', tokenModerator, '/assemblies/search?skip=0&take=10')
      .expect(200)
    const create = await send('post', tokenModerator, '/assemblies')
      .send(payload)
    expectError(create, 'Auth.NoAutorizado')

    const url = '/assemblies/search?skip=0&take=10'
    const list = await send('get', tokenOwner, url)
    expectError(list, 'Auth.NoAutorizado')
  })

  it('rechaza una fecha pasada', async () => {
    const token = await tokenFor(adminAlpha.email, alpha.id)
    const past = { ...payload, date: '2020-01-10' }

    const response = await send('post', token, '/assemblies').send(past)
    expectError(response, 'Assembly.DateInPast')
  })

  describe('orden del día (F2-03, F2-04, F2-05)', () => {
    interface AgendaBody {
      editable: boolean
      qualifiedMajorityPercent: number
      items: {
        id: string
        position: number
        title: string
        vote: { question: string; majority: string } | null
        options: string[]
      }[]
    }

    const agendaOf = async (token: string, id: string) => {
      const res = await send('get', token, `/assemblies/${id}/agenda`)
        .expect(200)
      return res.body as AgendaBody
    }

    it('edita el orden del día hasta que la asamblea termina', async () => {
      const token = await tokenFor(adminAlpha.email, alpha.id)
      const created = await send('post', token, '/assemblies')
        .send(payload)
        .expect(201)
      const id = (created.body as { id: string }).id
      const url = `/assemblies/${id}/agenda`

      const reform = await send('post', token, url)
        .send({
          title: 'Reforma del reglamento',
          vote: { question: '¿Aprueba la reforma?', majority: 'QUALIFIED' },
        })
        .expect(201)
      const reformId = (reform.body as { id: string }).id
      await send('post', token, url).send({ title: 'Varios' }).expect(201)
      await send('post', token, `${url}/usual-items`).expect(201)

      let agenda = await agendaOf(token, id)
      expect(agenda.editable).toBe(true)
      expect(agenda.qualifiedMajorityPercent).toBe(70)
      expect(agenda.items.map((i) => i.title)).toEqual([
        'Verificación del quórum',
        'Lectura y aprobación del orden del día',
        'Elección de presidente y secretario de la asamblea',
        'Elección de la comisión verificadora del acta',
        'Reforma del reglamento',
        'Varios',
      ])
      expect(agenda.items[4].options).toEqual(['YES', 'NO', 'ABSTAIN'])
      const again = await send('post', token, `${url}/usual-items`)
      expectError(again, 'Assembly.UsualItemsPresent')

      // "Varios" before the reform, then drop the quorum item.
      const ids = agenda.items.map((i) => i.id)
      const order = [...ids.slice(0, 4), ids[5], ids[4]]
      await send('put', token, `${url}/order`)
        .send({ itemIds: order })
        .expect(200)
      await send('delete', token, `${url}/${ids[0]}`).expect(200)
      await send('put', token, `${url}/${reformId}`)
        .send({ title: 'Reforma del reglamento', vote: null })
        .expect(200)

      agenda = await agendaOf(token, id)
      expect(agenda.items.map((i) => [i.position, i.title])).toEqual([
        [1, 'Lectura y aprobación del orden del día'],
        [2, 'Elección de presidente y secretario de la asamblea'],
        [3, 'Elección de la comisión verificadora del acta'],
        [4, 'Varios'],
        [5, 'Reforma del reglamento'],
      ])
      expect(agenda.items[4].vote).toBeNull()

      // Convened: the assembly may still adjust it when it opens.
      await send('post', token, `/assemblies/${id}/convene`).expect(200)
      expect((await agendaOf(token, id)).editable).toBe(true)
      await send('post', token, url).send({ title: 'Otro' }).expect(201)

      await pool.query(
        `UPDATE "Assemblies" SET "status" = 'FINISHED' WHERE "id" = $1`,
        [id],
      )
      expect((await agendaOf(token, id)).editable).toBe(false)
      const late = await send('post', token, url).send({ title: 'Tarde' })
      expectError(late, 'Assembly.AgendaLocked')
    })

    it('aísla el orden del día y exige permiso de edición', async () => {
      const tokenAlpha = await tokenFor(adminAlpha.email, alpha.id)
      const tokenBeta = await tokenFor(adminBeta.email, beta.id)
      const tokenModerator = await tokenFor(moderator.email, alpha.id)
      const created = await send('post', tokenAlpha, '/assemblies')
        .send(payload)
        .expect(201)
      const id = (created.body as { id: string }).id
      const url = `/assemblies/${id}/agenda`

      expectError(
        await send('get', tokenBeta, url),
        'Assembly.NotExists',
      )
      expectError(
        await send('post', tokenBeta, url).send({ title: 'Intruso' }),
        'Assembly.NotExists',
      )
      await send('get', tokenModerator, url).expect(200)
      expectError(
        await send('post', tokenModerator, url).send({ title: 'Varios' }),
        'Auth.NoAutorizado',
      )
    })
  })

  describe('convocatoria (F2-06, F2-09)', () => {
    interface RollBody {
      frozenAt: string | null
      totalCoefficient: number
      totalUnits: number
      unitsWithoutOwner: number
      units: { number: string; coefficient: number; owners: unknown[] }[]
    }
    interface NoticesBody {
      sent: number
      failed: number
      notices: { email: string; status: string; attempts: number }[]
    }

    it('congela el padrón y deja la constancia de cada correo', async () => {
      await fixtures.owner(owner.id, alpha.units[0].id)
      const token = await tokenFor(adminAlpha.email, alpha.id)
      const created = await send('post', token, '/assemblies')
        .send(payload)
        .expect(201)
      const id = (created.body as { id: string }).id

      const draftRoll = await send('get', token, `/assemblies/${id}/roll`)
        .expect(200)
      expect((draftRoll.body as RollBody).totalUnits).toBe(0)

      const convened = await send('post', token, `/assemblies/${id}/convene`)
        .expect(200)
      expect((convened.body as { message: string }).message).toContain(
        'de 1 propietarios',
      )

      // A later change to the units does not alter the frozen roll.
      await pool.query(
        'UPDATE "Units" SET "coefficient" = 10 WHERE "id" = $1',
        [alpha.units[0].id],
      )
      const roll = await send('get', token, `/assemblies/${id}/roll`)
        .expect(200)
      const rollBody = roll.body as RollBody
      expect(rollBody.frozenAt).not.toBeNull()
      expect(rollBody.totalCoefficient).toBe(100)
      expect(rollBody.totalUnits).toBe(2)
      expect(rollBody.unitsWithoutOwner).toBe(1)
      expect(rollBody.units[0]).toMatchObject({ coefficient: 50 })
      expect(rollBody.units[0].owners).toHaveLength(1)

      // Without an e-mail provider the notice stays FAILED with its reason.
      const url = `/assemblies/${id}/notices`
      const notices = await send('get', token, url).expect(200)
      const body = notices.body as NoticesBody
      expect(body.failed + body.sent).toBe(1)
      expect(body.notices[0].email).toBe(owner.email)

      if (body.failed === 1) {
        await send('post', token, `${url}/resend`).expect(200)
        const again = await send('get', token, url).expect(200)
        expect((again.body as NoticesBody).notices[0].attempts).toBe(2)
      }

      const tokenModerator = await tokenFor(moderator.email, alpha.id)
      await send('get', tokenModerator, `/assemblies/${id}/roll`).expect(200)
      expectError(
        await send('get', tokenModerator, url),
        'Auth.NoAutorizado',
      )
      await pool.query(
        'UPDATE "Units" SET "coefficient" = 50 WHERE "id" = $1',
        [alpha.units[0].id],
      )
    })

    it('exige la antelación del reglamento', async () => {
      const token = await tokenFor(adminAlpha.email, alpha.id)
      const soon = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
      const date = soon.toISOString().slice(0, 10)
      const created = await send('post', token, '/assemblies')
        .send({ ...payload, date })
        .expect(201)
      const id = (created.body as { id: string }).id

      const response = await send('post', token, `/assemblies/${id}/convene`)
      expectError(response, 'Assembly.NoticeTooShort')
    })
  })

  describe('documentos y poderes (F2-07, F2-08)', () => {
    // 2.5 MB: three parts of 1 MB, as the FileUpload component sends it.
    const pdf = Buffer.alloc(Math.round(2.5 * 1024 * 1024), 7)
    Buffer.from('%PDF-1.7\n').copy(pdf)
    const CHUNK = 1024 * 1024

    interface ChunkBody {
      uploadedBytes: number
      complete: boolean
      key: string | null
    }

    /** Uploads a file in parts and returns its key. */
    async function upload(token: string, file: Buffer, fileName: string) {
      let body: ChunkBody | null = null
      for (let start = 0; start < file.length; start += CHUNK) {
        const response = await send('post', token, '/uploads')
          .field('fileName', fileName)
          .field('start', String(start))
          .field('total', String(file.length))
          .field('type', 'default')
          .attach('file', file.subarray(start, start + CHUNK), fileName)
          .expect(200)
        body = response.body as ChunkBody
      }
      expect(body?.complete).toBe(true)
      return body!.key!
    }

    interface ProxiesBody {
      open: boolean
      maxProxiesPerPerson: number
      availableGrantors: { userId: string }[]
      proxies: { id: string; status: string; origin: string }[]
    }

    async function convened(token: string) {
      const created = await send('post', token, '/assemblies')
        .send(payload)
        .expect(201)
      const id = (created.body as { id: string }).id
      await send('post', token, `/assemblies/${id}/convene`).expect(200)
      return id
    }

    it('sube, descarga y borra un documento previo', async () => {
      const token = await tokenFor(adminAlpha.email, alpha.id)
      const created = await send('post', token, '/assemblies')
        .send(payload)
        .expect(201)
      const id = (created.body as { id: string }).id
      const url = `/assemblies/${id}/documents`

      const uploadKey = await upload(token, pdf, 'estados.pdf')
      const uploaded = await send('post', token, url)
        .send({ title: 'Estados financieros 2026', uploadKey })
        .expect(201)
      const docId = (uploaded.body as { id: string }).id

      // The key is used once; a disguised file is rejected by its content.
      const again = await send('post', token, url)
        .send({ title: 'Otra vez', uploadKey })
      expectError(again, 'Upload.NotExists')
      const exe = Buffer.from('MZ\x90\x00 not a pdf at all')
      const fake = await send('post', token, '/uploads')
        .field('fileName', 'virus.pdf')
        .field('start', '0')
        .field('total', String(exe.length))
        .attach('file', exe, 'v.pdf')
      expectError(fake, 'Upload.InvalidType')

      const list = await send('get', token, url).expect(200)
      expect(list.body).toEqual([
        expect.objectContaining({
          title: 'Estados financieros 2026',
          fileName: 'estados.pdf',
          contentType: 'application/pdf',
        }),
      ])
      expect(JSON.stringify(list.body)).not.toContain('condominiums/')

      // The moderator reads the documents but cannot change them.
      const tokenModerator = await tokenFor(moderator.email, alpha.id)
      const file = await send('get', tokenModerator, `${url}/${docId}/file`)
        .buffer(true)
        .expect(200)
      expect(file.headers['content-type']).toBe('application/pdf')
      expect(Buffer.compare(file.body as Buffer, pdf)).toBe(0)
      expectError(
        await send('delete', tokenModerator, `${url}/${docId}`),
        'Auth.NoAutorizado',
      )

      // Another condominium does not see it.
      const tokenBeta = await tokenFor(adminBeta.email, beta.id)
      expectError(
        await send('get', tokenBeta, `${url}/${docId}/file`),
        'Assembly.NotExists',
      )

      await send('delete', token, `${url}/${docId}`).expect(200)
      const empty = await send('get', token, url).expect(200)
      expect(empty.body).toEqual([])
    })

    it('registra, revisa y limita los poderes', async () => {
      await fixtures.owner(owner.id, alpha.units[0].id)
      const second = await fixtures.user('asm-owner-2')
      await fixtures.membership(second.id, alpha.id, ROLE_OWNER)
      await fixtures.owner(second.id, alpha.units[1].id)
      const token = await tokenFor(adminAlpha.email, alpha.id)
      const id = await convened(token)
      const url = `/assemblies/${id}/proxies`
      const holder = {
        holderName: 'Marta Ruiz',
        holderDocument: '52123456',
        holderEmail: 'marta.e2e@example.com',
      }

      // The owner grants their own proxy from the app.
      const tokenOwner = await tokenFor(owner.email, alpha.id)
      await send('post', tokenOwner, `${url}/mine`).send(holder).expect(201)
      const again = await send('post', tokenOwner, `${url}/mine`).send({
        holderName: 'Otra Persona',
        holderDocument: '1234567',
        holderEmail: 'otra.e2e@example.com',
      })
      expectError(again, 'Proxy.AlreadyGranted')

      // The administration registers a signed proxy for the other owner.
      const uploadKey = await upload(token, pdf, 'poder.pdf')
      await send('post', token, url)
        .send({ grantorUserId: second.id, ...holder, uploadKey })
        .expect(201)

      const list = await send('get', token, url).expect(200)
      const body = list.body as ProxiesBody
      expect(body.open).toBe(true)
      expect(body.availableGrantors).toHaveLength(0)
      expect(body.proxies.map((p) => p.origin).sort()).toEqual([
        'ADMIN',
        'OWNER',
      ])

      const [adminProxy, ownerProxy] = [
        body.proxies.find((p) => p.origin === 'ADMIN')!,
        body.proxies.find((p) => p.origin === 'OWNER')!,
      ]
      const file = await send('get', token, `${url}/${adminProxy.id}/file`)
        .buffer(true)
        .expect(200)
      expect(Buffer.compare(file.body as Buffer, pdf)).toBe(0)

      // The rules allow one proxy per holder: the second approval fails.
      await pool.query(
        'UPDATE "Condominiums" SET "max_proxies_per_person" = 1 WHERE "id" = $1',
        [alpha.id],
      )
      const review = (proxyId: string, decision: string) =>
        send('put', token, `${url}/${proxyId}/review`).send({ decision })
      await review(ownerProxy.id, 'APPROVE').expect(200)
      expectError(await review(adminProxy.id, 'APPROVE'), 'Proxy.LimitReached')
      await send('put', token, `${url}/${adminProxy.id}/review`)
        .send({ decision: 'REJECT', reason: 'Excede el límite' })
        .expect(200)

      // The owner cannot review, and can revoke their own proxy.
      expectError(await review(adminProxy.id, 'APPROVE'), 'Proxy.NotPending')
      expectError(
        await send('put', tokenOwner, `${url}/${ownerProxy.id}/review`).send({
          decision: 'REJECT',
        }),
        'Auth.NoAutorizado',
      )
      await send('delete', tokenOwner, `${url}/mine`).expect(200)
      const final = await send('get', token, url).expect(200)
      const statuses = (final.body as ProxiesBody).proxies
        .map((p) => `${p.origin}:${p.status}`)
        .sort()
      expect(statuses).toEqual(['ADMIN:REJECTED', 'OWNER:REVOKED'])
      await pool.query(
        'UPDATE "Condominiums" SET "max_proxies_per_person" = NULL WHERE "id" = $1',
        [alpha.id],
      )
    })

    interface MineBody {
      units: { number: string; coefficient: number }[]
      coefficient: number
      documents: { id: string }[]
      grantedProxy: { status: string } | null
      qr: { token: string } | null
      noQrReason: string | null
    }

    it('muestra al propietario su asamblea y su QR personal', async () => {
      await fixtures.owner(owner.id, alpha.units[0].id)
      const token = await tokenFor(adminAlpha.email, alpha.id)
      const id = await convened(token)
      const uploadKey = await upload(token, pdf, 'presupuesto.pdf')
      await send('post', token, `/assemblies/${id}/documents`)
        .send({ title: 'Presupuesto', uploadKey })
        .expect(201)

      const tokenOwner = await tokenFor(owner.email, alpha.id)
      const list = await send('get', tokenOwner, '/assemblies/mine')
        .expect(200)
      expect((list.body as { id: string }[]).map((a) => a.id)).toContain(id)

      const mine = await send('get', tokenOwner, `/assemblies/${id}/mine`)
        .expect(200)
      const body = mine.body as MineBody
      expect(body.units).toEqual([
        expect.objectContaining({ number: alpha.units[0].number }),
      ])
      expect(body.coefficient).toBe(50)
      expect(new AttendeeQrService().verify(body.qr!.token)).toEqual({
        assemblyId: id,
        subject: { kind: 'user', userId: owner.id },
      })
      const docUrl =
        `/assemblies/${id}/mine/documents/${body.documents[0].id}/file`
      const file = await send('get', tokenOwner, docUrl).buffer(true).expect(200)
      expect(Buffer.compare(file.body as Buffer, pdf)).toBe(0)

      // Neither someone outside the roll nor another condominium.
      const tokenModerator = await tokenFor(moderator.email, alpha.id)
      expectError(
        await send('get', tokenModerator, `/assemblies/${id}/mine`),
        'Assembly.NotExists',
      )
      expectError(
        await send('get', tokenModerator, docUrl),
        'Assembly.NotExists',
      )
      const tokenBeta = await tokenFor(adminBeta.email, beta.id)
      expectError(
        await send('get', tokenBeta, `/assemblies/${id}/mine`),
        'Assembly.NotExists',
      )

      // An approved proxy moves the QR to the holder.
      const proxies = `/assemblies/${id}/proxies`
      await send('post', tokenOwner, `${proxies}/mine`)
        .send({
          holderName: 'Marta Ruiz',
          holderDocument: '52123456',
          holderEmail: 'marta.qr.e2e@example.com',
        })
        .expect(201)
      const listed = await send('get', token, proxies).expect(200)
      const proxyId = (listed.body as ProxiesBody).proxies[0].id
      await send('put', token, `${proxies}/${proxyId}/review`)
        .send({ decision: 'APPROVE' })
        .expect(200)
      const delegated = await send('get', tokenOwner, `/assemblies/${id}/mine`)
        .expect(200)
      expect(delegated.body as MineBody).toMatchObject({
        grantedProxy: { status: 'APPROVED' },
        qr: null,
        noQrReason: 'DELEGATED',
      })
      await send('delete', tokenOwner, `${proxies}/mine`).expect(200)
    })
  })
  describe('conducir la asamblea (F3-08)', () => {
    interface ConductAgenda {
      editable: boolean
      items: { id: string; position: number; status: string }[]
    }

    it('el moderador abre, avanza puntos y finaliza', async () => {
      const admin = await tokenFor(adminAlpha.email, alpha.id)
      const mod = await tokenFor(moderator.email, alpha.id)
      const created = await send('post', admin, '/assemblies')
        .send(payload)
        .expect(201)
      const id = (created.body as { id: string }).id
      const url = `/assemblies/${id}/agenda`
      await send('post', admin, url).send({ title: 'Apertura' }).expect(201)
      await send('post', admin, url).send({ title: 'Varios' }).expect(201)
      await send('post', admin, `/assemblies/${id}/convene`).expect(200)

      const move = (token: string, status: string) =>
        send('post', token, `/assemblies/${id}/transition`).send({ status })
      expectError(await move(admin, 'IN_PROGRESS'),
        'Assembly.InvalidTransition')
      const ownerToken = await tokenFor(owner.email, alpha.id)
      expectError(await move(ownerToken, 'REGISTRATION'), 'Auth.NoAutorizado')
      await move(mod, 'REGISTRATION').expect(200)
      // F3-04: it starts only with more than half of the coefficient.
      expectError(await move(mod, 'IN_PROGRESS'), 'Assembly.NoQuorum')
      const desk = `/assemblies/${id}/desk`
      for (const unit of alpha.units) {
        const found = await send('get', admin, `${desk}/search`)
          .query({ q: unit.number })
          .expect(200)
        for (const { subject, registered } of found.body as {
          subject: string
          registered: boolean
        }[]) {
          if (registered) continue
          await send('post', admin, `${desk}/attendees`)
            .send({ subject })
            .expect(201)
        }
      }
      await move(mod, 'IN_PROGRESS').expect(200)

      const agendaOf = async () =>
        (await send('get', mod, url).expect(200)).body as ConductAgenda
      let agenda = await agendaOf()
      const [first, second] = agenda.items.map((i) => i.id)
      expectError(
        await send('post', mod, `${url}/${second}/start`),
        'Assembly.AgendaItemOutOfOrder',
      )
      await send('post', mod, `${url}/${first}/start`).expect(200)
      expectError(
        await send('delete', admin, `${url}/${first}`),
        'Assembly.AgendaItemStarted',
      )
      // Still editable while the first item is in progress (D-024).
      await send('post', admin, url).send({ title: 'Proposiciones' })
        .expect(201)

      await move(mod, 'SUSPENDED').expect(200)
      expectError(
        await send('post', mod, `${url}/${first}/finish`),
        'Assembly.NotInProgress',
      )
      await move(mod, 'IN_PROGRESS').expect(200)
      await send('post', mod, `${url}/${first}/finish`).expect(200)

      agenda = await agendaOf()
      expect(agenda.editable).toBe(false)
      expect(agenda.items.map((i) => i.status)).toEqual([
        'FINISHED', 'PENDING', 'PENDING',
      ])
      expectError(
        await send('post', admin, url).send({ title: 'Tarde' }),
        'Assembly.AgendaLocked',
      )

      await send('post', mod, `${url}/${second}/start`).expect(200)
      await move(mod, 'FINISHED').expect(200)
      agenda = await agendaOf()
      expect(agenda.items.map((i) => i.status)).toEqual([
        'FINISHED', 'FINISHED', 'PENDING',
      ])

      const detail = await send('get', mod, `/assemblies/${id}`).expect(200)
      expect(detail.body).toMatchObject({ status: 'FINISHED' })
      expect((detail.body as { startedAt: string }).startedAt).toBeTruthy()

      const events = await send('get', mod, `/assemblies/${id}/events`)
        .expect(200)
      expect(
        (events.body as { type: string }[]).map((e) => e.type),
      ).toEqual([
        'REGISTRATION_OPENED', 'STARTED', 'ITEM_STARTED', 'SUSPENDED',
        'RESUMED', 'ITEM_FINISHED', 'ITEM_STARTED', 'ITEM_FINISHED',
        'FINISHED',
      ])

      const tokenBeta = await tokenFor(adminBeta.email, beta.id)
      expectError(
        await send('get', tokenBeta, `/assemblies/${id}/events`),
        'Assembly.NotExists',
      )
    })
  })
})
