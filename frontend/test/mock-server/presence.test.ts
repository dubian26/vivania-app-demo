// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"

/**
 * F3-06/F3-07/F3-13/F3-14 in demo mode: same contract as the NestJS API
 * (see backend/test/verification.e2e-spec.ts).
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

describe("Verificación de presencia en el modo demo", () => {
  let jose: Session
  let natalia: Session
  let diego: Session
  let id: string
  let token: string

  beforeAll(async () => {
    jose = await login(JOSE, CONDO_ALMENDROS_ID)
    natalia = await login(NATALIA, CONDO_ALMENDROS_ID)
    diego = await login(DIEGO, CONDO_ALMENDROS_ID)
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-07-15",
      time: "19:00",
      location: "Salón comunal",
    })
    id = created.body.id
    await call(jose, "POST", `/assemblies/${id}/convene`)
    await call(natalia, "POST", `/assemblies/${id}/transition`, {
      status: "REGISTRATION",
    })
    token = (await call(natalia, "GET", `/assemblies/${id}/mine`)).body.qr
      .token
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
  })

  it("ata el pase, verifica con el QR de sala y marca ausentes", async () => {
    const phone = { token, deviceKey: "telefono-de-natalia-01" }
    const other = { token, deviceKey: "telefono-prestado-0002" }
    const first = await call(null, "POST", "/attendance/pass", phone)
    expect(first.body).toMatchObject({
      state: "PRESENT",
      device: "THIS",
      verification: null,
    })
    const second = await call(null, "POST", "/attendance/pass", other)
    expect(second.body.device).toBe("OTHER")

    const verifications = `/assemblies/${id}/verifications`
    const early = await call(natalia, "POST", verifications)
    expect(early.body.code).toBe("Verification.NotInProgress")
    await call(natalia, "POST", `/assemblies/${id}/transition`, {
      status: "IN_PROGRESS",
    })
    const denied = await call(diego, "POST", verifications)
    expect(denied.body.code).toBe("Auth.NoAutorizado")
    const opened = await call(natalia, "POST", verifications)
    expect(opened.status).toBe(201)
    const twice = await call(natalia, "POST", verifications)
    expect(twice.body.code).toBe("Verification.AlreadyOpen")

    const code = (await call(natalia, "GET", `${verifications}/current/code`))
      .body
    expect(code).toMatchObject({ number: 1, confirmed: 0 })
    expect(code.code).toMatch(/^[0-9a-f]{10}$/)
    const asked = await call(null, "POST", "/attendance/pass", phone)
    expect(asked.body.verification).toMatchObject({
      number: 1,
      confirmed: false,
    })

    const fromOther = await call(null, "POST", "/attendance/confirm", {
      ...other,
      code: code.code,
    })
    expect(fromOther.body.code).toBe("Verification.OtherDevice")
    const wrong = await call(null, "POST", "/attendance/confirm", {
      ...phone,
      code: "0000000000",
    })
    expect(wrong.body.code).toBe("Verification.InvalidCode")
    const confirmed = await call(null, "POST", "/attendance/confirm", {
      ...phone,
      code: code.code,
    })
    expect(confirmed.status).toBe(200)
    const again = await call(null, "POST", "/attendance/confirm", {
      ...phone,
      code: code.code,
    })
    expect(again.body.code).toBe("Verification.AlreadyConfirmed")

    const before = (await call(diego, "GET", `/assemblies/${id}/quorum`)).body
    const current = (await call(natalia, "GET", verifications)).body.current
    const closed = await call(
      natalia,
      "POST",
      `${verifications}/${current.id}/close`
    )
    expect(closed.status).toBe(200)

    const list = (await call(natalia, "GET", verifications)).body
    expect(list.current).toBeNull()
    expect(list.history).toHaveLength(1)
    expect(list.history[0].result).toMatchObject({
      confirmed: 1,
      absent: before.attendees - 1,
      reached: false,
    })
    const after = (await call(diego, "GET", `/assemblies/${id}/quorum`)).body
    expect(after).toMatchObject({ attendees: 1, absent: before.attendees - 1 })
    expect(after.version).not.toBe(before.version)

    // F3-07: the absent person counts again by passing by the desk.
    const desk = `/assemblies/${id}/desk`
    const attendees = (await call(diego, "GET", `${desk}/attendees`)).body
    const absent = attendees.attendees.find(
      (a: { fullName: string }) => a.fullName === "Diego Quintero"
    )
    expect(absent).toMatchObject({ state: "ABSENT" })
    expect(absent.absentSince).not.toBeNull()
    const back = await call(
      diego,
      "POST",
      `${desk}/attendees/${absent.id}/return`
    )
    expect(back.status).toBe(200)
    expect((await call(diego, "GET", `/assemblies/${id}/quorum`)).body)
      .toMatchObject({ attendees: 2 })

    // F3-13: the desk frees the phone and the next one keeps the pass.
    const mine = attendees.attendees.find(
      (a: { fullName: string; hasDevice: boolean }) =>
        a.fullName === "Natalia Ortiz"
    )
    expect(mine.hasDevice).toBe(true)
    const released = await call(
      diego,
      "POST",
      `${desk}/attendees/${mine.id}/release-device`
    )
    expect(released.status).toBe(200)
    const moved = await call(null, "POST", "/attendance/pass", other)
    expect(moved.body.device).toBe("THIS")
    const old = await call(null, "POST", "/attendance/pass", phone)
    expect(old.body.device).toBe("OTHER")
  })

  it("suspender cierra la verificación abierta", async () => {
    const verifications = `/assemblies/${id}/verifications`
    expect((await call(natalia, "POST", verifications)).status).toBe(201)
    await call(natalia, "POST", `/assemblies/${id}/transition`, {
      status: "SUSPENDED",
    })
    const list = (await call(natalia, "GET", verifications)).body
    expect(list.current).toBeNull()
    expect(list.history.map((v: { number: number }) => v.number))
      .toEqual([2, 1])
  })
})
