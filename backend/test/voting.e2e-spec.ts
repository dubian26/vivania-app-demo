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

interface VotingView {
  itemId: string
  planned: boolean
  voters: number
  closedAt: string | null
  result: {
    yes: number
    no: number
    abstain: number
    base: number
    required: number
    voters: number
    approved: boolean
  } | null
}

/**
 * F3-09/F3-10 (D-033): the vote of an agenda item from the phone, with
 * its presence check, one ballot per person and the majorities.
 */
describe('Votación (e2e)', () => {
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
    condo = await fixtures.condominium('VOT', 4)
    for (const label of ['admin', 'operador', 'ana', 'bruno', 'carla']) {
      users[label] = await fixtures.user(`vot-${label}`)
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

  it('vota desde el celular con verificación y mayorías', async () => {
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
    const addItem = async (title: string, majority: string) =>
      (
        (await send('post', admin, `${base}/agenda`)
          .send({ title, vote: { question: `¿${title}?`, majority } })
          .expect(201)).body as { id: string }
      ).id
    const budget = await addItem('Presupuesto', 'SIMPLE')
    const reform = await addItem('Reforma', 'QUALIFIED')
    await send('post', admin, `${base}/convene`).expect(200)

    const labels = ['ana', 'bruno', 'carla']
    const tokens: Record<string, string> = {}
    for (const label of labels) {
      const session = await tokenFor(users[label].email)
      const mine = await send('get', session, `${base}/mine`).expect(200)
      tokens[label] = (mine.body as { qr: { token: string } }).qr.token
    }
    const phone = (label: string, n = 1) => ({
      token: tokens[label],
      deviceKey: `phone-${label}-${n}-0123456789`,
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

    const agenda = `${base}/agenda`
    expectError(
      await send('post', admin, `${agenda}/${budget}/voting`),
      'Voting.ItemNotInProgress',
    )
    await send('post', admin, `${agenda}/${budget}/start`).expect(200)
    expectError(
      await send('post', operator, `${agenda}/${budget}/voting`),
      'Auth.NoAutorizado',
    )
    const opened = await send('post', admin, `${agenda}/${budget}/voting`)
      .expect(201)
    const votingId = (opened.body as { id: string }).id
    expectError(
      await send('post', admin, `${agenda}/${budget}/voting`),
      'Voting.AlreadyHeld',
    )

    // D-005: the voting launched a presence check; confirm, then vote.
    const status = async (label: string) =>
      (await pass('pass', phone(label)).expect(200)).body as {
        verification: { id: string } | null
        voting: {
          id: string
          choice: string | null
          cannotVote: string
          question: string
          majority: string
          options: string[]
        }
      }
    const ana = await status('ana')
    expect(ana.verification).not.toBeNull()
    expect(ana.voting).toMatchObject({
      id: votingId,
      choice: null,
      cannotVote: 'CONFIRM_FIRST',
    })
    const vote = (label: string, choice: string, n = 1) =>
      pass('vote', { ...phone(label, n), votingId, choice })
    expectError(await vote('ana', 'YES'), 'Voting.ConfirmFirst')

    const code = async () =>
      (
        (await send('get', admin, `${base}/verifications/current/code`)
          .expect(200)).body as { code: string }
      ).code
    const confirm = async (label: string) =>
      pass('confirm', { ...phone(label), code: await code() }).expect(200)
    await confirm('ana')
    await confirm('bruno')
    await vote('ana', 'YES').expect(200)
    expectError(await vote('ana', 'NO'), 'Voting.AlreadyVoted')
    expectError(await vote('bruno', 'YES', 2), 'Verification.OtherDevice')
    await vote('bruno', 'YES').expect(200)
    expect((await status('ana')).voting).toMatchObject({
      choice: 'YES',
      cannotVote: 'ALREADY_VOTED',
    })

    const votings = async () =>
      (await send('get', operator, `${base}/votings`).expect(200))
        .body as VotingView[]
    expect(await votings()).toMatchObject([
      { itemId: budget, voters: 2, closedAt: null, result: null },
    ])
    expectError(
      await send('post', admin, `${agenda}/${budget}/finish`),
      'Voting.StillOpen',
    )

    // Simple majority over who is present: Carla did not confirm and is
    // absent when it closes, so the base is 50 and «Sí» is 50. But 50 %
    // present is not quorum, so the result has no effect (D-035).
    await send('post', admin, `${agenda}/${budget}/voting/close`)
      .expect(200)
    const [budgetVote] = await votings()
    expect(budgetVote.result).toMatchObject({
      yes: 50,
      no: 0,
      base: 50,
      required: 25,
      voters: 2,
      approved: false,
      noQuorum: true,
    })
    expectError(
      await send('post', admin, `${agenda}/${budget}/voting/close`),
      'Voting.NotOpen',
    )
    await send('post', admin, `${agenda}/${budget}/finish`).expect(200)
    await send('post', admin, `${agenda}/${reform}/start`).expect(200)

    // F3-10: 50 % present is not quorum, so no vote opens.
    expectError(
      await send('post', admin, `${agenda}/${reform}/voting`),
      'Voting.NoQuorum',
    )
    const attendees = (
      await send('get', operator, `${base}/desk/attendees`).expect(200)
    ).body as { attendees: { id: string; state: string; fullName: string }[] }
    const carla = attendees.attendees.find((a) => a.state === 'ABSENT')
    expect(carla).toBeDefined()
    await send('post', operator, `${base}/desk/attendees/${carla!.id}/return`)
      .expect(200)

    // Qualified: «Sí» of at least 70 % of the whole roll (100).
    await send('post', admin, `${agenda}/${reform}/voting`).expect(201)
    const second = (await votings())[1]
    for (const label of labels) {
      await confirm(label)
      await pass('vote', { ...phone(label), votingId: second.itemId })
        .expect(422)
    }
    const reformVoting = (
      (await status('ana')).voting as { id: string }
    ).id
    for (const label of labels) {
      await pass('vote', {
        ...phone(label),
        votingId: reformVoting,
        choice: label === 'carla' ? 'ABSTAIN' : 'YES',
      }).expect(200)
    }
    await send('post', admin, `${agenda}/${reform}/voting/close`)
      .expect(200)
    const reformResult = (await votings())[1].result
    expect(reformResult).toMatchObject({
      yes: 50,
      abstain: 25,
      base: 100,
      required: 70,
      approved: false,
    })

    // The planned question is voted once; the moderator may write more.
    expectError(
      await send('post', admin, `${agenda}/${reform}/voting`),
      'Voting.AlreadyHeld',
    )
    await send('post', admin, `${agenda}/${reform}/voting`)
      .send({ question: '¿Se aplaza la reforma a la próxima asamblea?' })
      .expect(201)
    const live = (await status('ana')).voting
    expect(live).toMatchObject({
      question: '¿Se aplaza la reforma a la próxima asamblea?',
      majority: 'SIMPLE',
    })
    await confirm('ana')
    await pass('vote', { ...phone('ana'), votingId: live.id, choice: 'YES' })
      .expect(200)
    await send('post', admin, `${agenda}/${reform}/voting/close`)
      .expect(200)
    const all = await votings()
    expect(all.map((v) => v.planned)).toEqual([true, true, false])
    // D-035: only Ana confirmed, so at closing there is no quorum.
    expect(all[2].result).toMatchObject({
      yes: 25,
      base: 25,
      approved: false,
      noQuorum: true,
    })

    // D-034: multiple choice, one answer; the leader needs the majority.
    const back = (
      await send('get', operator, `${base}/desk/attendees`).expect(200)
    ).body as { attendees: { id: string; state: string }[] }
    for (const a of back.attendees.filter((a) => a.state === 'ABSENT')) {
      await send('post', operator, `${base}/desk/attendees/${a.id}/return`)
        .expect(200)
    }
    await send('post', admin, `${agenda}/${reform}/voting`)
      .send({ question: '¿Qué empresa hace la obra?', options: ['Obras'] })
      .expect(422)
    await send('post', admin, `${agenda}/${reform}/voting`)
      .send({
        question: '¿Qué empresa hace la obra?',
        options: ['Obras SAS', 'Construye Ltda', 'Fachadas & Cía'],
      })
      .expect(201)
    const multiple = (await status('ana')).voting as {
      id: string
      options: string[]
    }
    expect(multiple.options).toEqual([
      'Obras SAS',
      'Construye Ltda',
      'Fachadas & Cía',
    ])
    const choose = (label: string, body: object) =>
      pass('vote', { ...phone(label), votingId: multiple.id, ...body })
    for (const label of labels) await confirm(label)
    expectError(await choose('ana', { choice: 'YES' }), 'Voting.InvalidChoice')
    expectError(
      await choose('ana', { choice: 'OPTION', option: 3 }),
      'Voting.InvalidChoice',
    )
    const chosen = await choose('ana', { choice: 'OPTION', option: 1 })
      .expect(200)
    expect((chosen.body as { message: string }).message).toBe(
      'Voto registrado: «Construye Ltda».',
    )
    await choose('bruno', { choice: 'OPTION', option: 1 }).expect(200)
    await choose('carla', { choice: 'OPTION', option: 0 }).expect(200)
    expect((await status('ana')).voting).toMatchObject({
      choice: 'OPTION',
      option: 1,
    })
    const closedMultiple = await send(
      'post',
      admin,
      `${agenda}/${reform}/voting/close`,
    ).expect(200)
    expect((closedMultiple.body as { message: string }).message).toBe(
      'Votación cerrada: ganó «Construye Ltda».',
    )
    expect((await votings())[3]).toMatchObject({
      options: ['Obras SAS', 'Construye Ltda', 'Fachadas & Cía'],
      result: {
        options: [25, 50, 0],
        base: 75,
        winner: 1,
        approved: true,
        noQuorum: false,
      },
    })

    const events = (await send('get', admin, `${base}/events`).expect(200))
      .body as { type: string }[]
    expect(
      events.filter((e) => e.type.startsWith('VOTING_')).map((e) => e.type),
    ).toEqual([
      'VOTING_OPENED',
      'VOTING_CLOSED',
      'VOTING_OPENED',
      'VOTING_CLOSED',
      'VOTING_OPENED',
      'VOTING_CLOSED',
      'VOTING_OPENED',
      'VOTING_CLOSED',
    ])
  })
})
