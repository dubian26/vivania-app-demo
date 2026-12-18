// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"

/**
 * F3-08 in demo mode: same contract as the NestJS API (see the
 * "conducir la asamblea" test of backend/test/assemblies.e2e-spec.ts).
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

describe("Conducir la asamblea en el modo demo", () => {
  let jose: Session
  let natalia: Session
  let diego: Session

  beforeAll(async () => {
    jose = await login(JOSE, CONDO_ALMENDROS_ID)
    natalia = await login(NATALIA, CONDO_ALMENDROS_ID)
    diego = await login(DIEGO, CONDO_ALMENDROS_ID)
  })

  it("abre, avanza los puntos en orden y finaliza", async () => {
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-03-15",
      time: "19:00",
      location: "Salón comunal",
    })
    const id = created.body.id as string
    const url = `/assemblies/${id}/agenda`
    await call(jose, "POST", url, { title: "Apertura" })
    await call(jose, "POST", url, { title: "Varios" })
    expect((await call(jose, "POST", `/assemblies/${id}/convene`)).status)
      .toBe(200)

    const move = (session: Session, status: string) =>
      call(session, "POST", `/assemblies/${id}/transition`, { status })
    expect((await move(diego, "REGISTRATION")).body.code)
      .toBe("Auth.NoAutorizado")
    expect((await move(natalia, "IN_PROGRESS")).body.code)
      .toBe("Assembly.InvalidTransition")
    expect((await move(natalia, "REGISTRATION")).status).toBe(200)
    // F3-04 (D-031): it starts only with quorum.
    expect((await move(natalia, "IN_PROGRESS")).body.code)
      .toBe("Assembly.NoQuorum")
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
    const quorum = (await call(natalia, "GET", `/assemblies/${id}/quorum`))
      .body
    expect(quorum.reached).toBe(true)
    expect((await move(natalia, "IN_PROGRESS")).status).toBe(200)

    let agenda = (await call(natalia, "GET", url)).body
    const [first, second] = agenda.items.map((i: { id: string }) => i.id)
    const outOfOrder = await call(natalia, "POST", `${url}/${second}/start`)
    expect(outOfOrder.body.code).toBe("Assembly.AgendaItemOutOfOrder")
    expect((await call(natalia, "POST", `${url}/${first}/start`)).status)
      .toBe(200)
    const removed = await call(jose, "DELETE", `${url}/${first}`)
    expect(removed.body.code).toBe("Assembly.AgendaItemStarted")

    // Usual items go after the item in progress (D-029).
    await call(jose, "POST", `${url}/usual-items`)
    agenda = (await call(natalia, "GET", url)).body
    expect(agenda.items[0].id).toBe(first)
    expect(agenda.items[0].status).toBe("IN_PROGRESS")

    const finished = await call(natalia, "POST", `${url}/${first}/finish`)
    expect(finished.body.message).toContain("queda fijo")
    agenda = (await call(natalia, "GET", url)).body
    expect(agenda.editable).toBe(false)
    const late = await call(jose, "POST", url, { title: "Tarde" })
    expect(late.body.code).toBe("Assembly.AgendaLocked")

    expect((await move(natalia, "SUSPENDED")).status).toBe(200)
    expect((await move(natalia, "IN_PROGRESS")).body.message)
      .toBe("Asamblea reanudada.")
    expect((await move(natalia, "FINISHED")).status).toBe(200)

    const detail = (await call(natalia, "GET", `/assemblies/${id}`)).body
    expect(detail.status).toBe("FINISHED")
    expect(detail.startedAt).toBeTruthy()
    expect(detail.agendaLockedAt).toBeTruthy()

    const events = (await call(natalia, "GET", `/assemblies/${id}/events`))
      .body as { type: string; userName: string }[]
    expect(events.map((e) => e.type)).toEqual([
      "REGISTRATION_OPENED",
      "STARTED",
      "ITEM_STARTED",
      "ITEM_FINISHED",
      "SUSPENDED",
      "RESUMED",
      "FINISHED",
    ])
    expect(events[0].userName).toBe("Natalia Ortiz")
  })

  it("finaliza sin quórum desde el registro", async () => {
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-04-15",
      time: "19:00",
      location: "Salón comunal",
    })
    const id = created.body.id as string
    await call(jose, "POST", `/assemblies/${id}/convene`)
    await call(natalia, "POST", `/assemblies/${id}/transition`, {
      status: "REGISTRATION",
    })
    const ended = await call(natalia, "POST", `/assemblies/${id}/transition`, {
      status: "FINISHED",
    })
    expect(ended.body.message).toMatch(
      /^Asamblea finalizada sin quórum\. Segunda convocatoria: .*8:00 p\. m\.$/
    )
  })
})
