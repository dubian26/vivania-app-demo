// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"
import { db } from "@/mock-server/store"

/**
 * F2-06/F2-09 in demo mode: same contract as the NestJS API (see the
 * convocation tests of backend/test/assemblies.e2e-spec.ts).
 */

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const NATALIA = "natalia.ortiz12@gmail.com"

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

const payload = {
  type: "ORDINARY",
  date: "2099-03-15",
  time: "19:00",
  location: "Salón comunal",
}

const dateIn = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

describe("Convocatoria en el modo demo", () => {
  let jose: Session

  beforeAll(async () => {
    jose = await login(JOSE, CONDO_ALMENDROS_ID)
  })

  it("congela el padrón y registra la convocatoria", async () => {
    const created = await call(jose, "POST", "/assemblies", payload)
    const id = created.body.id as string
    const draftRoll = await call(jose, "GET", `/assemblies/${id}/roll`)
    expect(draftRoll.body).toMatchObject({ frozenAt: null, totalUnits: 0 })

    const convened = await call(jose, "POST", `/assemblies/${id}/convene`)
    expect(convened.status).toBe(200)
    expect(convened.body.message).toMatch(/^Asamblea convocada\./)

    const roll = await call(jose, "GET", `/assemblies/${id}/roll`)
    expect(roll.body.frozenAt).not.toBeNull()
    expect(roll.body.totalUnits).toBeGreaterThan(0)
    expect(roll.body.totalCoefficient).toBeCloseTo(100, 4)

    // A later change to a unit does not alter the frozen roll.
    const first = roll.body.units[0]
    const unit = db().units.find((u) => u.id === first.unitId)!
    const original = unit.coefficient
    unit.coefficient = original + 1
    const again = await call(jose, "GET", `/assemblies/${id}/roll`)
    expect(again.body.units[0].coefficient).toBe(original)
    unit.coefficient = original

    const notices = await call(jose, "GET", `/assemblies/${id}/notices`)
    expect(notices.body.sent).toBeGreaterThan(0)
    expect(notices.body.failed).toBe(0)
    const resend = await call(
      jose,
      "POST",
      `/assemblies/${id}/notices/resend`
    )
    expect(resend.body.code).toBe("Assembly.NoFailedNotices")
  })

  it("exige la antelación del reglamento", async () => {
    const soon = { ...payload, date: dateIn(5) }
    const created = await call(jose, "POST", "/assemblies", soon)
    const id = created.body.id as string

    const convene = await call(jose, "POST", `/assemblies/${id}/convene`)
    expect(convene.status).toBe(422)
    expect(convene.body.code).toBe("Assembly.NoticeTooShort")

    const extraordinary = { ...soon, id, type: "EXTRAORDINARY" }
    await call(jose, "PUT", "/assemblies", extraordinary)
    const rules = db().condominiums.find(
      (c) => c.id === CONDO_ALMENDROS_ID
    )!.rules
    rules.extraordinaryNoticeDays = 3
    const ok = await call(jose, "POST", `/assemblies/${id}/convene`)
    expect(ok.status).toBe(200)
    rules.extraordinaryNoticeDays = 15
  })

  it("el moderador ve el padrón pero no los correos", async () => {
    const natalia = await login(NATALIA, CONDO_ALMENDROS_ID)
    const convened = db().assemblies.find(
      (a) => a.condominiumId === CONDO_ALMENDROS_ID && a.status === "CONVENED"
    )!

    const roll = await call(natalia, "GET", `/assemblies/${convened.id}/roll`)
    expect(roll.status).toBe(200)
    const url = `/assemblies/${convened.id}/notices`
    const notices = await call(natalia, "GET", url)
    expect(notices.body.code).toBe("Auth.NoAutorizado")
  })
})
