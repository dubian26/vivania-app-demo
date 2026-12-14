// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"
import { db } from "@/mock-server/store"

/**
 * F3-01/F3-02/F3-03 in demo mode: same contract as the NestJS API (see the
 * test of backend/test/desk.e2e-spec.ts).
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

describe("Mesa de registro en el modo demo", () => {
  let jose: Session
  let natalia: Session
  let diego: Session
  let id: string

  beforeAll(async () => {
    jose = await login(JOSE, CONDO_ALMENDROS_ID)
    natalia = await login(NATALIA, CONDO_ALMENDROS_ID)
    diego = await login(DIEGO, CONDO_ALMENDROS_ID)
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-06-15",
      time: "19:00",
      location: "Salón comunal",
    })
    id = created.body.id
    await call(jose, "POST", `/assemblies/${id}/convene`)
  })

  it("registra por QR y no repite a la persona", async () => {
    const desk = `/assemblies/${id}/desk`
    const mine = await call(natalia, "GET", `/assemblies/${id}/mine`)
    const token = mine.body.qr.token as string

    const closed = await call(diego, "POST", `${desk}/preview`, { token })
    expect(closed.body.code).toBe("Desk.Closed")
    await call(natalia, "POST", `/assemblies/${id}/transition`, {
      status: "REGISTRATION",
    })
    const denied = await call(natalia, "POST", `${desk}/preview`, { token })
    expect(denied.body.code).toBe("Auth.NoAutorizado")
    const forged = await call(diego, "POST", `${desk}/preview`, {
      token: `${token.slice(0, -3)}abc`,
    })
    expect(forged.body.code).toBe("Desk.InvalidQr")

    const preview = await call(diego, "POST", `${desk}/preview`, { token })
    expect(preview.status).toBe(200)
    expect(preview.body.fullName).toBe("Natalia Ortiz")
    expect(preview.body.canRegister).toBe(true)
    expect(preview.body.units.map((u: { number: string }) => u.number))
      .toEqual(["304"])

    expect((await call(diego, "POST", `${desk}/attendees`, { token })).status)
      .toBe(201)
    const again = await call(diego, "POST", `${desk}/attendees`, { token })
    expect(again.body.code).toBe("Desk.AlreadyRegistered")
  })

  it("busca a mano por unidad y registra con constancia", async () => {
    const desk = `/assemblies/${id}/desk`
    const found = await call(diego, "GET", `${desk}/search?q=1-502`)
    expect(found.status).toBe(200)
    const diegoCandidate = found.body.find(
      (c: { fullName: string }) => c.fullName === "Diego Quintero"
    )
    expect(diegoCandidate.detail).toBe("Unidad Torre 1 - 502")
    const registered = await call(diego, "POST", `${desk}/attendees`, {
      subject: diegoCandidate.subject,
    })
    expect(registered.status).toBe(201)

    const list = await call(diego, "GET", `${desk}/attendees`)
    expect(list.body.totals.attendees).toBe(2)
    expect(list.body.attendees[0]).toMatchObject({
      fullName: "Diego Quintero",
      method: "MANUAL",
      registeredName: "Diego Quintero",
    })
    const stored = db().attendees.filter((a) => a.assemblyId === id)
    expect(stored).toHaveLength(2)
  })

  it("registra salidas, regresos y «Me retiro» (F3-05)", async () => {
    const desk = `/assemblies/${id}/desk`
    const quorum = async () =>
      (await call(diego, "GET", `/assemblies/${id}/quorum`)).body
    const before = await quorum()
    expect(before).toMatchObject({ attendees: 2, left: 0, reached: false })

    const mine = await call(natalia, "GET", `/assemblies/${id}/mine`)
    const token = mine.body.qr.token as string
    const preview = await call(diego, "POST", `${desk}/preview`, { token })
    expect(preview.body).toMatchObject({ canLeave: true, canReturn: false })
    const attendeeId = preview.body.registered.attendeeId as string

    const left = await call(
      diego,
      "POST",
      `${desk}/attendees/${attendeeId}/leave`
    )
    expect(left.status).toBe(200)
    const out = await quorum()
    expect(out).toMatchObject({ attendees: 1, left: 1 })
    expect(out.version).not.toBe(before.version)
    const again = await call(diego, "POST", `${desk}/preview`, { token })
    expect(again.body).toMatchObject({ canLeave: false, canReturn: true })

    const back = await call(
      diego,
      "POST",
      `${desk}/attendees/${attendeeId}/return`
    )
    expect(back.status).toBe(200)
    expect(await quorum()).toMatchObject({ attendees: 2, left: 0 })

    // «Me retiro» from the pass on the phone (D-032).
    const pass = { token, deviceKey: "telefono-de-natalia-01" }
    const ownView = await call(null, "POST", "/attendance/pass", pass)
    expect(ownView.body).toMatchObject({ canLeave: true, device: "THIS" })
    const bye = await call(null, "POST", "/attendance/leave", pass)
    expect(bye.status).toBe(200)
    const twice = await call(null, "POST", "/attendance/leave", pass)
    expect(twice.body.code).toBe("Desk.NotPresent")
    const after = await call(null, "POST", "/attendance/pass", pass)
    expect(after.body).toMatchObject({ canLeave: false, state: "LEFT" })
    expect(db().attendanceMoves.filter((m) => m.assemblyId === id))
      .toHaveLength(3)
  })
})
