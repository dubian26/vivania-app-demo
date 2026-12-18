import { NestFastifyApplication } from '@nestjs/platform-fastify'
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

const ROLE_DESK_OPERATOR = 'a0000000-0000-4000-8000-000000000006'

/**
 * F5-02/F5-03 (D-044): secret votings keep who voted but not what, and
 * proposals raised during the session are recorded and put to a vote.
 */
describe('Voto secreto y proposiciones (e2e)', () => {
  let app: NestFastifyApplication
  let pool: Pool
  let fixtures: Fixtures
  let condo: FixtureCondominium
  const users: Record<string, { id: string; email: string }> = {}

  const server = () => app.getHttpServer()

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
  const pass = (url: string, body: object) =>
    request(server()).post(`/attendance/${url}`).send(body)

  function expectError(response: request.Response, code: string) {
    expect(response.status).toBe(422)
    expect(response.body).toMatchObject({ code })
  }

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    condo = await fixtures.condominium('SEC', 4)
    for (const label of ['admin', 'operador', 'ana', 'bruno', 'carla']) {
      users[label] = await fixtures.user(`sec-${label}`)
    }
    await fixtures.membership(users.admin.id, condo.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(users.operador.id, condo.id, ROLE_DESK_OPERATOR)
    for (const [index, label] of ['ana', 'bruno', 'carla'].entries()) {
      await fixtures.membership(users[label].id, condo.id, ROLE_OWNER)
      await fixtures.owner(users[label].id, condo.units[index].id)
    }
    app = await createApp()
  })

  afterAll(async () => {
    await app?.close()
    await fixtures?.cleanup()
    await pool?.end()
  })

  it('registra proposiciones y las vota en secreto', async () => {
    const admin = await tokenFor(users.admin.email)
    const operator = await tokenFor(users.operador.email)
    const created = await send('post', admin, '/assemblies')
      .send({
        type: 'ORDINARY',
        date: '2099-08-15',
        time: '19:00',
        location: 'Salón comunal',
      })
      .expect(201)
    const id = (created.body as { id: string }).id
    const base = `/assemblies/${id}`
    const item = (
      (await send('post', admin, `${base}/agenda`)
        .send({
          title: 'Proposiciones y varios',
          vote: {
            question: '¿Se cambia la empresa de vigilancia?',
            majority: 'SIMPLE',
            secret: true,
          },
        })
        .expect(201)).body as { id: string }
    ).id
    const agendaList = (await send('get', admin, `${base}/agenda`)
      .expect(200)).body as { items: { vote: { secret: boolean } }[] }
    expect(agendaList.items[0].vote.secret).toBe(true)
    await send('post', admin, `${base}/convene`).expect(200)

    const labels = ['ana', 'bruno', 'carla']
    const tokens: Record<string, string> = {}
    for (const label of labels) {
      const session = await tokenFor(users[label].email)
      const mine = await send('get', session, `${base}/mine`).expect(200)
      tokens[label] = (mine.body as { qr: { token: string } }).qr.token
    }
    const phone = (label: string) => ({
      token: tokens[label],
      deviceKey: `phone-${label}-1-0123456789`,
    })
    await send('post', admin, `${base}/transition`)
      .send({ status: 'REGISTRATION' })
      .expect(200)
    for (const label of labels) {
      await send('post', operator, `${base}/desk/attendees`)
        .send({ subject: `user:${users[label].id}` })
        .expect(201)
      await pass('pass', phone(label)).expect(200)
    }
    await send('post', admin, `${base}/transition`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200)

    // F5-03: only in the item being treated, and only the moderator.
    const proposals = `${base}/proposals`
    const proposal = {
      title: 'Pintar la fachada en 2027',
      description: 'Con cargo al fondo de imprevistos.',
      proposerName: 'Bruno, apto 102',
    }
    expectError(
      await send('post', admin, proposals).send(proposal),
      'Proposal.NoItemInProgress',
    )
    const agenda = `${base}/agenda`
    await send('post', admin, `${agenda}/${item}/start`).expect(200)
    expectError(
      await send('post', operator, proposals).send(proposal),
      'Auth.NoAutorizado',
    )
    await send('post', admin, proposals)
      .send({ ...proposal, title: 'x' })
      .expect(422)
    const first = (
      (await send('post', admin, proposals).send(proposal).expect(201))
        .body as { id: string; message: string }
    )
    expect(first.message).toBe('Proposición 1 registrada.')
    const second = (
      (await send('post', admin, proposals)
        .send({ title: 'Cambiar el horario', proposerName: 'Carla' })
        .expect(201)).body as { id: string }
    ).id
    await send('post', admin, `${proposals}/${second}/withdraw`)
      .expect(201)
    expectError(
      await send('post', admin, `${proposals}/${second}/withdraw`),
      'Proposal.Withdrawn',
    )

    // F5-02: the planned vote is secret.
    await send('post', admin, `${agenda}/${item}/voting`).expect(201)
    const code = async () =>
      (
        (await send('get', admin, `${base}/verifications/current/code`)
          .expect(200)).body as { code: string }
      ).code
    const confirm = async (label: string) =>
      pass('confirm', { ...phone(label), code: await code() }).expect(200)
    const status = async (label: string) =>
      (await pass('pass', phone(label)).expect(200)).body as {
        voting: {
          id: string
          secret: boolean
          choice: string | null
          cannotVote: string | null
        }
      }
    const voteIn = async (votingId: string, label: string, choice: string) =>
      (await pass('vote', { ...phone(label), votingId, choice })
        .expect(200)).body as { message: string }
    for (const label of labels) await confirm(label)
    const planned = (await status('ana')).voting
    expect(planned.secret).toBe(true)
    expect((await voteIn(planned.id, 'ana', 'NO')).message).toBe(
      'Voto secreto registrado: No.',
    )
    await voteIn(planned.id, 'bruno', 'NO')
    await voteIn(planned.id, 'carla', 'YES')
    // Not even the pass knows what was voted, only that it was.
    expect((await status('ana')).voting).toMatchObject({
      choice: null,
      cannotVote: 'ALREADY_VOTED',
    })
    await send('post', admin, `${agenda}/${item}/voting/close`).expect(200)

    // F5-03: a proposal is voted with a question; nominal by default.
    expectError(
      await send('post', admin, `${agenda}/${item}/voting`).send({
        question: '¿Aprueba cambiar el horario?',
        proposalId: second,
      }),
      'Proposal.Withdrawn',
    )
    await send('post', admin, `${agenda}/${item}/voting`)
      .send({
        question: '¿Aprueba pintar la fachada en 2027?',
        proposalId: first.id,
        secret: true,
      })
      .expect(201)
    for (const label of labels) await confirm(label)
    const live = (await status('ana')).voting
    await voteIn(live.id, 'ana', 'YES')
    await voteIn(live.id, 'bruno', 'YES')
    await send('post', admin, `${agenda}/${item}/voting/close`).expect(200)
    expectError(
      await send('post', admin, `${proposals}/${first.id}/withdraw`),
      'Proposal.AlreadyVoted',
    )

    const votings = (await send('get', admin, `${base}/votings`)
      .expect(200)).body as {
      id: string
      secret: boolean
      proposalId: string | null
      result: { yes: number; no: number; voters: number; approved: boolean }
    }[]
    expect(votings).toMatchObject([
      {
        secret: true,
        proposalId: null,
        result: { yes: 25, no: 50, voters: 3, approved: false },
      },
      {
        secret: true,
        proposalId: first.id,
        result: { yes: 50, no: 0, voters: 2, approved: true },
      },
    ])
    const list = (await send('get', operator, proposals).expect(200))
      .body as { number: number; status: string; votingIds: string[] }[]
    expect(list).toMatchObject([
      { number: 1, status: 'RECORDED', votingIds: [votings[1].id] },
      { number: 2, status: 'WITHDRAWN', votingIds: [] },
    ])

    // The database keeps who voted, never what, for secret votings.
    const ballots = await pool.query<{ choice: string | null }>(
      'SELECT choice FROM "AssemblyBallots" WHERE voting_id = $1',
      [planned.id],
    )
    expect(ballots.rows.map((row) => row.choice)).toEqual([
      null,
      null,
      null,
    ])
    const secretVotes = await pool.query<{ choice: string }>(
      'SELECT choice FROM "AssemblySecretVotes" WHERE voting_id = $1',
      [planned.id],
    )
    expect(secretVotes.rows.map((row) => row.choice).sort()).toEqual([
      'NO',
      'NO',
      'YES',
    ])
    const audit = (await send('get', admin, `${base}/audit`).expect(200))
      .body as { entries: { kind: string; detail: object }[] }
    const ballotEntries = audit.entries.filter((e) => e.kind === 'BALLOT')
    expect(ballotEntries).toHaveLength(5)
    for (const entry of ballotEntries) {
      expect(entry.detail).toMatchObject({ secret: true })
      expect(entry.detail).not.toHaveProperty('choice')
      expect(entry.detail).not.toHaveProperty('answer')
    }
    expect(
      audit.entries
        .filter((e) => e.kind.startsWith('PROPOSAL_'))
        .map((e) => e.kind),
    ).toEqual(['PROPOSAL_ADDED', 'PROPOSAL_ADDED', 'PROPOSAL_WITHDRAWN'])
  })
})
