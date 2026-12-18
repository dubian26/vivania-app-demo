// @vitest-environment node
import { describe, expect, it } from "vitest"
import { minutesData } from "@/mock-server/handlers/minutes"
import { quorumAtStart } from "@/mock-server/minutes"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"
import { findUserByEmail } from "@/mock-server/store"

/**
 * F4-05 (D-043) in demo mode: same contract as the NestJS API (see
 * backend/test/second-call.e2e-spec.ts).
 */

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const NATALIA = "natalia.ortiz12@gmail.com"
const ADRIANA = "adriana.romero2@outlook.com"

async function raw(
  cookie: string,
  method: string,
  path: string,
  body?: object
) {
  const headers = new Headers({ "content-type": "application/json" })
  if (cookie) headers.set("cookie", cookie)
  const init: RequestInit = { method, headers }
  if (body !== undefined) init.body = JSON.stringify(body)
  const request = new Request(`http://demo.test${path}`, init)
  return handleMockRequest(request, path)
}

async function call(
  cookie: string,
  method: string,
  path: string,
  body?: object
) {
  const response = await raw(cookie, method, path, body)
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

const accessOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .find((pair) => pair.startsWith("accessToken=")) ?? ""

async function login(email: string) {
  const logged = await raw("", "POST", "/auth/login", {
    email,
    password: PASSWORD,
  })
  const switched = await raw(
    accessOf(logged),
    "POST",
    "/auth/switch-condominium",
    {
      condominiumId: CONDO_ALMENDROS_ID,
    }
  )
  return accessOf(switched)
}

describe("Segunda convocatoria en el modo demo", () => {
  it("convoca la segunda reunión y decide con dos propietarios", async () => {
    const jose = await login(JOSE)
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-09-15",
      time: "19:00",
      location: "Salón comunal",
    })
    const first = `/assemblies/${created.body.id}`
    await call(jose, "POST", `${first}/agenda`, { title: "Presupuesto" })
    await call(jose, "POST", `${first}/convene`)
    await call(jose, "POST", `${first}/transition`, { status: "REGISTRATION" })
    const natalia = findUserByEmail(NATALIA)!.id
    const adriana = findUserByEmail(ADRIANA)!.id
    await call(jose, "POST", `${first}/desk/attendees`, {
      subject: `user:${natalia}`,
    })
    const finished = await call(jose, "POST", `${first}/transition`, {
      status: "FINISHED",
    })
    expect(finished.body.message).toMatch(/Segunda convocatoria: .*8:00/)
    const detail = (await call(jose, "GET", first)).body
    // Tuesday 15: Wednesday 16, Thursday 17, Friday 18 at 8:00 p. m.
    expect(detail.secondCall.scheduledAt).toBe("2099-09-19T01:00:00.000Z")
    expect(quorumAtStart(minutesData(created.body.id))).toBeNull()

    const second = `/assemblies/${detail.secondCall.id}`
    const copy = (await call(jose, "GET", second)).body
    expect(copy).toMatchObject({
      status: "CONVENED",
      secondCallOf: created.body.id,
    })
    const agenda = (await call(jose, "GET", `${second}/agenda`)).body
    expect(agenda.items).toHaveLength(1)
    const notices = (await call(jose, "GET", `${second}/notices`)).body
    expect(notices.notices.length).toBeGreaterThan(0)

    await call(jose, "POST", `${second}/transition`, {
      status: "REGISTRATION",
    })
    await call(jose, "POST", `${second}/desk/attendees`, {
      subject: `user:${natalia}`,
    })
    const alone = await call(jose, "POST", `${second}/transition`, {
      status: "IN_PROGRESS",
    })
    expect(alone.body.code).toBe("Assembly.NoQuorum")
    expect(alone.body.message).toMatch(/al menos 2/)
    await call(jose, "POST", `${second}/desk/attendees`, {
      subject: `user:${adriana}`,
    })
    const started = await call(jose, "POST", `${second}/transition`, {
      status: "IN_PROGRESS",
    })
    expect(started.status).toBe(200)
    const quorum = (await call(jose, "GET", `${second}/quorum`)).body
    expect(quorum).toMatchObject({ secondCall: true, owners: 2 })
  })
})
