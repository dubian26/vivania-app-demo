import { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AddressInfo } from 'node:net'
import { Pool } from 'pg'
import request from 'supertest'
import WebSocket from 'ws'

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

const ROLE_DESK_OPERATOR = 'a0000000-0000-4000-8000-000000000006'

interface LiveMessage {
  type: string
  assemblyId?: string
  topic?: string
}

/** Time to wait for a message that must not arrive. */
const SILENCE_MS = 300

/** A socket of /live that keeps every message it receives. */
class LiveClient {
  readonly messages: LiveMessage[] = []
  private waiters: (() => void)[] = []

  private constructor(private readonly socket: WebSocket) {
    socket.on('message', (data: Buffer) => {
      const text = data.toString('utf8')
      this.messages.push(JSON.parse(text) as LiveMessage)
      for (const wake of this.waiters) wake()
      this.waiters = []
    })
  }

  static open(port: number, token?: string) {
    const headers: Record<string, string> = {}
    if (token) headers.cookie = `accessToken=${token}`
    const socket = new WebSocket(`ws://127.0.0.1:${port}/live`, { headers })
    return new Promise<LiveClient>((resolve, reject) => {
      socket.once('open', () => resolve(new LiveClient(socket)))
      socket.once('error', reject)
    })
  }

  send(message: object) {
    this.socket.send(JSON.stringify(message))
  }

  /** Waits for the next message of `type` (after those already read). */
  async next(type: string, timeoutMs = 3000): Promise<LiveMessage> {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      const index = this.messages.findIndex((m) => m.type === type)
      if (index !== -1) return this.messages.splice(index, 1)[0]
      const left = deadline - Date.now()
      if (left <= 0) throw new Error(`Sin mensaje «${type}»`)
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, left)
        this.waiters.push(() => {
          clearTimeout(timer)
          resolve()
        })
      })
    }
  }

  /** Topics of the changes received so far (and forgets them). */
  async changes(): Promise<string[]> {
    await new Promise((resolve) => setTimeout(resolve, SILENCE_MS))
    const topics = this.messages
      .filter((m) => m.type === 'change')
      .map((m) => m.topic ?? '')
    this.messages.length = 0
    return topics
  }

  close() {
    this.socket.close()
  }
}

/** T-09 (D-036): the WebSocket that replaces polling and SSE. */
describe('Tiempo real por WebSocket (e2e)', () => {
  let app: NestFastifyApplication
  let pool: Pool
  let fixtures: Fixtures
  let condo: FixtureCondominium
  const users: Record<string, { id: string; email: string }> = {}
  const sockets: LiveClient[] = []

  const server = () => app.getHttpServer()
  const port = () => (server().address() as AddressInfo).port

  async function tokenFor(email: string) {
    const login = await request(server())
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(201)
    const token = cookieValue(login, 'accessToken')
    const switched = await request(server())
      .post('/auth/switch-condominium')
      .set('Authorization', `Bearer ${token}`)
      .send({ condominiumId: condo.id })
      .expect(200)
    const next = cookieValue(switched, 'accessToken')
    if (!next) throw new Error('El cambio no devolvió accessToken')
    return next
  }

  const send = (method: 'get' | 'post', token: string, url: string) =>
    request(server())[method](url).set('Authorization', `Bearer ${token}`)

  async function open(token?: string) {
    const client = await LiveClient.open(port(), token)
    sockets.push(client)
    return client
  }

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    condo = await fixtures.condominium('LIV', 4)
    for (const label of ['admin', 'operador', 'ana', 'bruno', 'carla']) {
      users[label] = await fixtures.user(`live-${label}`)
    }
    await fixtures.membership(users.admin.id, condo.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(users.operador.id, condo.id, ROLE_DESK_OPERATOR)
    for (const [index, label] of ['ana', 'bruno', 'carla'].entries()) {
      await fixtures.membership(users[label].id, condo.id, ROLE_OWNER)
      await fixtures.owner(users[label].id, condo.units[index].id)
    }
    app = await createApp()
    await app.listen(0)
  })

  afterAll(async () => {
    for (const socket of sockets) socket.close()
    await app?.close()
    await fixtures?.cleanup()
    await pool?.end()
  })

  it('avisa a pantallas y pases solo lo que les toca', async () => {
    const admin = await tokenFor(users.admin.email)
    const operator = await tokenFor(users.operador.email)
    const ana = await tokenFor(users.ana.email)
    const created = await send('post', admin, '/assemblies')
      .send({
        type: 'ORDINARY',
        date: '2099-06-15',
        time: '19:00',
        location: 'Salón comunal',
      })
      .expect(201)
    const id = (created.body as { id: string }).id
    await send('post', admin, `/assemblies/${id}/convene`).expect(200)
    await send('post', admin, `/assemblies/${id}/transition`)
      .send({ status: 'REGISTRATION' })
      .expect(200)
    const mine = await send('get', ana, `/assemblies/${id}/mine`).expect(200)
    const anaPass = (mine.body as { qr: { token: string } }).qr.token

    // A screen needs a session with access to the assembly.
    const anonymous = await open()
    anonymous.send({ type: 'subscribe', assemblyId: id })
    await anonymous.next('denied')
    const owner = await open(ana)
    owner.send({ type: 'subscribe', assemblyId: id })
    await owner.next('denied')
    const forged = await open()
    forged.send({ type: 'subscribe', pass: 'no-es-un-pase' })
    await forged.next('denied')

    const screen = await open(operator)
    screen.send({ type: 'subscribe', assemblyId: id })
    expect(await screen.next('ready')).toMatchObject({ assemblyId: id })
    // The pass needs no session: the signed QR is the credential.
    const pass = await open()
    pass.send({ type: 'subscribe', pass: anaPass })
    expect(await pass.next('ready')).toMatchObject({ assemblyId: id })

    const register = (label: string) =>
      send('post', operator, `/assemblies/${id}/desk/attendees`)
        .send({ subject: `user:${users[label].id}` })
        .expect(201)

    // Another person at the desk: the screen hears it, Ana's pass not.
    await register('bruno')
    expect(await screen.changes()).toEqual(['attendance'])
    expect(await pass.changes()).toEqual([])

    // Ana herself is registered: her pass reads itself again.
    await register('ana')
    expect(await screen.changes()).toEqual(['attendance'])
    expect(await pass.changes()).toEqual(['attendance'])

    await register('carla')
    expect(await screen.changes()).toEqual(['attendance'])
    expect(await pass.changes()).toEqual([])

    // The assembly starts: every screen and pass hears it.
    await send('post', admin, `/assemblies/${id}/transition`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200)
    expect(await screen.changes()).toEqual(['assembly'])
    expect(await pass.changes()).toEqual(['assembly'])

    // A presence check opens: passes must show it.
    await send('post', admin, `/assemblies/${id}/verifications`).expect(201)
    expect(await screen.changes()).toEqual(['presence'])
    expect(await pass.changes()).toEqual(['presence'])
  })
})
