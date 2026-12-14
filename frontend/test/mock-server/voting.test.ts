// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"

/**
 * F3-09/F3-10 in demo mode: same contract as the NestJS API (see
 * backend/test/voting.e2e-spec.ts).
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

describe("Votación en el modo demo", () => {
  let jose: Session
  let natalia: Session
  let diego: Session
  let id: string
  let token: string
  let budget: string
  let reform: string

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
    const item = await call(jose, "POST", `/assemblies/${id}/agenda`, {
      title: "Presupuesto",
      vote: { question: "¿Aprueba el presupuesto?", majority: "SIMPLE" },
    })
    budget = item.body.id
    const second = await call(jose, "POST", `/assemblies/${id}/agenda`, {
      title: "Reforma",
      vote: { question: "¿Aprueba la reforma?", majority: "QUALIFIED" },
    })
    reform = second.body.id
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

  it("abre la votación con verificación y cuenta el voto", async () => {
    const phone = { token, deviceKey: "telefono-de-natalia-01" }
    await call(null, "POST", "/attendance/pass", phone)
    const agenda = `/assemblies/${id}/agenda`
    const early = await call(natalia, "POST", `${agenda}/${budget}/voting`)
    expect(early.body.code).toBe("Voting.ItemNotInProgress")
    await call(natalia, "POST", `${agenda}/${budget}/start`)
    const denied = await call(diego, "POST", `${agenda}/${budget}/voting`)
    expect(denied.body.code).toBe("Auth.NoAutorizado")
    const opened = await call(natalia, "POST", `${agenda}/${budget}/voting`)
    expect(opened.status).toBe(201)
    const votingId = opened.body.id as string

    const status = (await call(null, "POST", "/attendance/pass", phone)).body
    expect(status.verification).not.toBeNull()
    expect(status.voting).toMatchObject({
      id: votingId,
      itemTitle: "Presupuesto",
      cannotVote: "CONFIRM_FIRST",
    })
    const early2 = await call(null, "POST", "/attendance/vote", {
      ...phone,
      votingId,
      choice: "YES",
    })
    expect(early2.body.code).toBe("Voting.ConfirmFirst")

    const code = (
      await call(natalia, "GET", `/assemblies/${id}/verifications/current/code`)
    ).body.code
    await call(null, "POST", "/attendance/confirm", { ...phone, code })
    const cast = await call(null, "POST", "/attendance/vote", {
      ...phone,
      votingId,
      choice: "YES",
    })
    expect(cast.status).toBe(200)
    expect(cast.body.message).toBe("Voto registrado: Sí.")
    const again = await call(null, "POST", "/attendance/vote", {
      ...phone,
      votingId,
      choice: "NO",
    })
    expect(again.body.code).toBe("Voting.AlreadyVoted")

    const finish = await call(natalia, "POST", `${agenda}/${budget}/finish`)
    expect(finish.body.code).toBe("Voting.StillOpen")
    const closed = await call(
      natalia,
      "POST",
      `${agenda}/${budget}/voting/close`
    )
    expect(closed.status).toBe(200)

    // Only Natalia confirmed: the rest is absent and the base is hers.
    // The planned question is voted once; the moderator may write more.
    const twice = await call(natalia, "POST", `${agenda}/${budget}/voting`)
    expect(twice.body.code).toBe("Voting.AlreadyHeld")
    const short = await call(natalia, "POST", `${agenda}/${budget}/voting`, {
      question: "¿Sí?",
    })
    expect(short.status).toBe(422)
    // Those absent come back through the desk, so there is quorum again.
    const desk = `/assemblies/${id}/desk`
    const listed = (await call(diego, "GET", `${desk}/attendees`)).body
    for (const a of listed.attendees as { id: string; state: string }[]) {
      if (a.state !== "ABSENT") continue
      await call(diego, "POST", `${desk}/attendees/${a.id}/return`)
    }
    const live = await call(natalia, "POST", `${agenda}/${budget}/voting`, {
      question: "¿Se fija una cuota extraordinaria?",
      majority: "QUALIFIED",
    })
    expect(live.status).toBe(201)
    await call(natalia, "POST", `${agenda}/${budget}/voting/close`)

    const [result, extra] = (
      await call(diego, "GET", `/assemblies/${id}/votings`)
    ).body
    expect(extra).toMatchObject({
      planned: false,
      majority: "QUALIFIED",
      question: "¿Se fija una cuota extraordinaria?",
    })
    expect(result).toMatchObject({ itemId: budget, voters: 1, planned: true })
    expect(result.result.yes).toBe(result.result.base)
    // D-035: only Natalia confirmed, so it closed without quorum.
    expect(result.result).toMatchObject({ approved: false, noQuorum: true })

    // D-034: multiple choice, one answer, Abstención always allowed.
    const listed2 = (await call(diego, "GET", `${desk}/attendees`)).body
    for (const a of listed2.attendees as { id: string; state: string }[]) {
      if (a.state !== "ABSENT") continue
      await call(diego, "POST", `${desk}/attendees/${a.id}/return`)
    }
    const one = await call(natalia, "POST", `${agenda}/${budget}/voting`, {
      question: "¿Qué empresa hace la obra?",
      options: ["Obras SAS"],
    })
    expect(one.status).toBe(422)
    const multiple = await call(natalia, "POST", `${agenda}/${budget}/voting`, {
      question: "¿Qué empresa hace la obra?",
      options: ["Obras SAS", "Construye Ltda"],
    })
    expect(multiple.status).toBe(201)
    const own = (await call(null, "POST", "/attendance/pass", phone)).body
    expect(own.voting.options).toEqual(["Obras SAS", "Construye Ltda"])
    const wrong = await call(null, "POST", "/attendance/vote", {
      ...phone,
      votingId: own.voting.id,
      choice: "YES",
    })
    expect(wrong.body.code).toBe("Voting.InvalidChoice")
    const verifications = `/assemblies/${id}/verifications`
    const code3 = (await call(natalia, "GET", `${verifications}/current/code`))
      .body.code
    await call(null, "POST", "/attendance/confirm", { ...phone, code: code3 })
    const picked = await call(null, "POST", "/attendance/vote", {
      ...phone,
      votingId: own.voting.id,
      choice: "OPTION",
      option: 1,
    })
    expect(picked.body.message).toBe("Voto registrado: «Construye Ltda».")
    await call(natalia, "POST", `${agenda}/${budget}/voting/close`)
    const third = (await call(diego, "GET", `/assemblies/${id}/votings`))
      .body[2]
    expect(third.options).toEqual(["Obras SAS", "Construye Ltda"])
    expect(third.result.options[1]).toBeGreaterThan(0)

    // F3-10: without quorum no other vote opens.
    await call(natalia, "POST", `${agenda}/${budget}/finish`)
    await call(natalia, "POST", `${agenda}/${reform}/start`)
    const other = await call(natalia, "POST", `${agenda}/${reform}/voting`)
    expect(other.body.code).toBe("Voting.NoQuorum")
  })
})
