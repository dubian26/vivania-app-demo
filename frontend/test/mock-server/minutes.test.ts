// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { minutesData } from "@/mock-server/handlers/minutes"
import { quorumAtStart, votingOutcome } from "@/mock-server/minutes"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"

/**
 * F4-01/F4-07 (D-040) in demo mode: same contract as the NestJS API (see
 * backend/test/audit.e2e-spec.ts).
 */

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const NATALIA = "natalia.ortiz12@gmail.com"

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

describe("Acta en el modo demo", () => {
  let jose: string
  let natalia: string
  let id: string

  beforeAll(async () => {
    jose = await login(JOSE)
    natalia = await login(NATALIA)
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-09-15",
      time: "19:00",
      location: "Salón comunal",
    })
    id = created.body.id
  })

  it("genera el PDF solo cuando la asamblea terminó", async () => {
    const base = `/assemblies/${id}`
    const item = await call(jose, "POST", `${base}/agenda`, {
      title: "Presupuesto",
      vote: { question: "¿Aprueba el presupuesto?", majority: "SIMPLE" },
    })
    await call(jose, "POST", `${base}/convene`)
    await call(jose, "POST", `${base}/transition`, { status: "REGISTRATION" })
    const token = (await call(natalia, "GET", `${base}/mine`)).body.qr.token
    const roll = (await call(jose, "GET", `${base}/roll`)).body
    const owners = new Set<string>(
      roll.units.flatMap((unit: { owners: { userId: string }[] }) =>
        unit.owners.map((owner) => owner.userId)
      )
    )
    for (const userId of owners) {
      await call(jose, "POST", `${base}/desk/attendees`, {
        subject: `user:${userId}`,
      })
    }
    const phone = { token, deviceKey: "telefono-de-natalia-02" }
    await call("", "POST", "/attendance/pass", phone)
    await call(jose, "POST", `${base}/transition`, { status: "IN_PROGRESS" })
    const agenda = `${base}/agenda/${item.body.id}`
    await call(jose, "POST", `${agenda}/start`)
    const votingId = (await call(jose, "POST", `${agenda}/voting`)).body.id
    const code = (await call(jose, "GET", `${base}/verifications/current/code`))
      .body.code
    await call("", "POST", "/attendance/confirm", { ...phone, code })
    await call("", "POST", "/attendance/vote", {
      ...phone,
      votingId,
      choice: "YES",
    })
    await call(jose, "POST", `${agenda}/voting/close`)

    const early = await call(jose, "GET", `${base}/minutes`)
    expect(early.body.code).toBe("Assembly.NotFinished")

    await call(jose, "POST", `${agenda}/finish`)
    await call(jose, "POST", `${base}/transition`, { status: "FINISHED" })
    const response = await raw(natalia, "GET", `${base}/minutes`)
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/pdf")
    expect(response.headers.get("content-disposition")).toMatch(/Acta/)
    const pdf = new Uint8Array(await response.arrayBuffer())
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-")

    const data = minutesData(id)
    expect(data.attendees).toHaveLength(owners.size)
    expect(quorumAtStart(data)?.reached).toBe(true)
    const voting = data.agenda[0].votings[0]
    expect(voting.voters).toBe(1)
    // Only Natalia confirmed: the others were absent when it closed.
    expect(votingOutcome(voting)).toBe("Sin quórum: sin efecto")
    expect(data.seal.intact).toBe(true)
    expect(data.seal.lastHash).toMatch(/^[0-9a-f]{64}$/)
  })
})
