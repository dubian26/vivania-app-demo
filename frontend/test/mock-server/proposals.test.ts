// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"
import { db } from "@/mock-server/store"

/**
 * F5-02/F5-03 in demo mode: same contract as the NestJS API (see
 * backend/test/proposals-secret.e2e-spec.ts).
 */

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const NATALIA = "natalia.ortiz12@gmail.com"
const DIEGO = "diego.quintero17@hotmail.com"

interface Session {
  cookie: string
}

async function call(
  session: Session | null,
  method: string,
  path: string,
  body?: unknown
) {
  const headers = new Headers({ "content-type": "application/json" })
  if (session) headers.set("cookie", session.cookie)
  const init: RequestInit = { method, headers }
  if (body !== undefined) init.body = JSON.stringify(body)

  const request = new Request(`http://demo.test${path}`, init)
  const response = await handleMockRequest(request, path.split("?")[0])
  const text = await response.text()
  const json = text ? JSON.parse(text) : null
  return { status: response.status, body: json, headers: response.headers }
}

function sessionFrom(headers: Headers, previous?: Session): Session {
  const cookies = headers.getSetCookie()
  const pairs = cookies.map((cookie) => cookie.split(";")[0])
  const access = pairs.find((pair) => pair.startsWith("accessToken="))
  if (!access) return previous ?? { cookie: "" }
  return { cookie: access }
}

async function login(email: string, condominiumId?: string) {
  const response = await call(null, "POST", "/auth/login", {
    email,
    password: PASSWORD,
  })
  expect(response.status).toBe(201)
  const session = sessionFrom(response.headers)
  if (!condominiumId) return session

  const switched = await call(session, "POST", "/auth/switch-condominium", {
    condominiumId,
  })
  expect(switched.status).toBeLessThan(400)
  return sessionFrom(switched.headers, session)
}

describe("Voto secreto y proposiciones en el modo demo", () => {
  let jose: Session
  let natalia: Session
  let diego: Session
  let id: string
  let token: string
  let item: string

  beforeAll(async () => {
    jose = await login(JOSE, CONDO_ALMENDROS_ID)
    natalia = await login(NATALIA, CONDO_ALMENDROS_ID)
    diego = await login(DIEGO, CONDO_ALMENDROS_ID)
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-08-15",
      time: "19:00",
      location: "Salón comunal",
    })
    id = created.body.id
    const added = await call(jose, "POST", `/assemblies/${id}/agenda`, {
      title: "Proposiciones y varios",
      vote: {
        question: "¿Se cambia la empresa de vigilancia?",
        majority: "SIMPLE",
        secret: true,
      },
    })
    item = added.body.id
    await call(jose, "POST", `/assemblies/${id}/convene`)
    await call(natalia, "POST", `/assemblies/${id}/transition`, {
      status: "REGISTRATION",
    })
    token = (await call(natalia, "GET", `/assemblies/${id}/mine`)).body.qr.token
    const roll = (await call(jose, "GET", `/assemblies/${id}/roll`)).body
    const owners = new Set<string>(
      roll.units.flatMap((unit: { owners: { userId: string }[] }) =>
        unit.owners.map((owner) => owner.userId)
      )
    )
    for (const userId of owners) {
      await call(jose, "POST", `/assemblies/${id}/desk/attendees`, {
        subject: `user:${userId}`,
      })
    }
    await call(natalia, "POST", `/assemblies/${id}/transition`, {
      status: "IN_PROGRESS",
    })
  })

  it("registra proposiciones y vota en secreto", async () => {
    const proposals = `/assemblies/${id}/proposals`
    const agenda = `/assemblies/${id}/agenda`
    const proposal = {
      title: "Pintar la fachada en 2027",
      proposerName: "Bruno, apto 102",
    }
    const early = await call(natalia, "POST", proposals, proposal)
    expect(early.body.code).toBe("Proposal.NoItemInProgress")
    await call(natalia, "POST", `${agenda}/${item}/start`)
    const denied = await call(diego, "POST", proposals, proposal)
    expect(denied.body.code).toBe("Auth.NoAutorizado")
    const first = await call(natalia, "POST", proposals, proposal)
    expect(first.status).toBe(201)
    expect(first.body.message).toBe("Proposición 1 registrada.")
    const second = await call(natalia, "POST", proposals, {
      title: "Cambiar el horario",
      proposerName: "Carla",
    })
    const withdrawn = await call(
      natalia,
      "POST",
      `${proposals}/${second.body.id}/withdraw`
    )
    expect(withdrawn.status).toBe(201)

    // F5-02: the planned vote is secret.
    const phone = { token, deviceKey: "telefono-de-natalia-02" }
    await call(null, "POST", "/attendance/pass", phone)
    const opened = await call(natalia, "POST", `${agenda}/${item}/voting`)
    expect(opened.body.message).toMatch(/^Votación secreta del punto 1/)
    const votingId = opened.body.id as string
    const code = (
      await call(natalia, "GET", `/assemblies/${id}/verifications/current/code`)
    ).body.code
    await call(null, "POST", "/attendance/confirm", { ...phone, code })
    const cast = await call(null, "POST", "/attendance/vote", {
      ...phone,
      votingId,
      choice: "NO",
    })
    expect(cast.body.message).toBe("Voto secreto registrado: No.")
    const status = (await call(null, "POST", "/attendance/pass", phone)).body
    expect(status.voting).toMatchObject({
      secret: true,
      choice: null,
      cannotVote: "ALREADY_VOTED",
    })
    const ballot = db().ballots.find((b) => b.votingId === votingId)
    expect(ballot?.choice).toBeNull()
    expect(
      db().secretVotes.filter((v) => v.votingId === votingId)
    ).toMatchObject([{ choice: "NO" }])
    await call(natalia, "POST", `${agenda}/${item}/voting/close`)

    // Those absent come back through the desk, so there is quorum again.
    const desk = `/assemblies/${id}/desk`
    const listed = (await call(diego, "GET", `${desk}/attendees`)).body
    for (const a of listed.attendees as { id: string; state: string }[]) {
      if (a.state !== "ABSENT") continue
      await call(diego, "POST", `${desk}/attendees/${a.id}/return`)
    }
    // F5-03: the proposal is voted with a question of its own.
    const again = await call(natalia, "POST", `${agenda}/${item}/voting`, {
      question: "¿Aprueba cambiar el horario?",
      proposalId: second.body.id,
    })
    expect(again.body.code).toBe("Proposal.Withdrawn")
    const live = await call(natalia, "POST", `${agenda}/${item}/voting`, {
      question: "¿Aprueba pintar la fachada en 2027?",
      proposalId: first.body.id,
    })
    expect(live.status).toBe(201)
    await call(natalia, "POST", `${agenda}/${item}/voting/close`)
    const blocked = await call(
      natalia,
      "POST",
      `${proposals}/${first.body.id}/withdraw`
    )
    expect(blocked.body.code).toBe("Proposal.AlreadyVoted")

    const votings = (await call(jose, "GET", `/assemblies/${id}/votings`)).body
    expect(votings).toMatchObject([
      { secret: true, proposalId: null, result: { no: expect.any(Number) } },
      { secret: false, proposalId: first.body.id },
    ])
    const list = (await call(diego, "GET", proposals)).body
    expect(list).toMatchObject([
      { number: 1, status: "RECORDED", votingIds: [votings[1].id] },
      { number: 2, status: "WITHDRAWN", votingIds: [] },
    ])
    const audit = (await call(jose, "GET", `/assemblies/${id}/audit`)).body
    const secretBallot = audit.entries.find(
      (e: { kind: string; detail: { votingId?: string } }) =>
        e.kind === "BALLOT" && e.detail.votingId === votingId
    )
    expect(secretBallot.detail).toMatchObject({ secret: true })
    expect(secretBallot.detail).not.toHaveProperty("answer")
  })
})
