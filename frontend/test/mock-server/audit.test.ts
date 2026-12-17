// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"
import { exportDb, importDb } from "@/mock-server/store"

/**
 * F4-04 (D-039) in demo mode: same contract as the NestJS API (see
 * backend/test/audit.e2e-spec.ts).
 */

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const NATALIA = "natalia.ortiz12@gmail.com"
const PHONE_BROWSER = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1) Safari/604"
const AUDIT_PERMISSION = "b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1007"

interface Session {
  cookie: string
}

async function call(
  session: Session | null,
  method: string,
  path: string,
  body?: unknown
) {
  const headers = new Headers({
    "content-type": "application/json",
    "user-agent": PHONE_BROWSER,
  })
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

async function login(email: string) {
  const response = await call(null, "POST", "/auth/login", {
    email,
    password: PASSWORD,
  })
  const session = sessionFrom(response.headers)
  const switched = await call(session, "POST", "/auth/switch-condominium", {
    condominiumId: CONDO_ALMENDROS_ID,
  })
  return sessionFrom(switched.headers, session)
}

describe("Auditoría en el modo demo", () => {
  let jose: Session
  let natalia: Session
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

  it("encadena registro, verificación y voto", async () => {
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
    const phone = { token, deviceKey: "telefono-de-natalia-01" }
    await call(null, "POST", "/attendance/pass", phone)
    await call(jose, "POST", `${base}/transition`, { status: "IN_PROGRESS" })
    const agenda = `${base}/agenda/${item.body.id}`
    await call(jose, "POST", `${agenda}/start`)
    const votingId = (await call(jose, "POST", `${agenda}/voting`)).body.id
    const code = (await call(jose, "GET", `${base}/verifications/current/code`))
      .body.code
    await call(null, "POST", "/attendance/confirm", { ...phone, code })
    const cast = await call(null, "POST", "/attendance/vote", {
      ...phone,
      votingId,
      choice: "YES",
    })
    expect(cast.body.message).toBe("Voto registrado: Sí.")
    await call(jose, "POST", `${agenda}/voting/close`)

    const denied = await call(natalia, "GET", `${base}/audit`)
    expect(denied.body.code).toBe("Auth.NoAutorizado")
    const audit = await call(jose, "GET", `${base}/audit`)
    expect(audit.status).toBe(200)
    expect(audit.body.intact).toBe(true)
    const entries = audit.body.entries as {
      seq: number
      kind: string
      device: string | null
      userAgent: string | null
      detail: Record<string, unknown>
      hash: string
    }[]
    expect(entries.map((entry) => entry.seq)).toEqual(
      entries.map((_, index) => index + 1)
    )
    expect(audit.body.lastHash).toBe(entries.at(-1)?.hash)
    const kinds = entries.map((entry) => entry.kind)
    expect(kinds).toEqual(
      expect.arrayContaining([
        "REGISTRATION_OPENED",
        "CHECK_IN",
        "DEVICE_BOUND",
        "STARTED",
        "VERIFICATION_OPENED",
        "PRESENCE_CONFIRMED",
        "BALLOT",
        "VERIFICATION_CLOSED",
        "VOTING_CLOSED",
      ])
    )
    const ballot = entries.find((entry) => entry.kind === "BALLOT")
    expect(ballot?.detail).toMatchObject({ answer: "Sí", votingId })
    expect(ballot?.device).toMatch(/^[0-9a-f]{8}$/)
    expect(ballot?.userAgent).toBe(PHONE_BROWSER)
  })

  it("detecta un registro cambiado por fuera de la aplicación", async () => {
    const snapshot = exportDb()
    const entries = snapshot.auditEntries.filter((e) => e.assemblyId === id)
    entries[1].actorName = "Otra persona"
    importDb(snapshot)
    const audit = await call(jose, "GET", `/assemblies/${id}/audit`)
    expect(audit.body).toMatchObject({ intact: false, brokenAt: 2 })
  })

  it("agrega el permiso nuevo a un respaldo anterior", () => {
    const snapshot = exportDb()
    snapshot.permissions = snapshot.permissions.filter(
      (permission) => permission.id !== AUDIT_PERMISSION
    )
    for (const ids of Object.values(snapshot.rolePermissions)) {
      const index = ids.indexOf(AUDIT_PERMISSION)
      if (index >= 0) ids.splice(index, 1)
    }
    importDb(snapshot)
    const restored = exportDb()
    const ids = restored.permissions.map((permission) => permission.id)
    expect(ids).toContain(AUDIT_PERMISSION)
    const admin =
      restored.rolePermissions["a0000000-0000-4000-8000-000000000003"]
    expect(admin).toContain(AUDIT_PERMISSION)
  })
})
