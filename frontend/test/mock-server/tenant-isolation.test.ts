// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID, CONDO_TORRE_ID } from "@/mock-server/seed"

/**
 * F0-11 / F0-14: the demo-mode emulator keeps the same tenant isolation as
 * the NestJS API (see backend/test/tenant-isolation.e2e-spec.ts).
 */

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const CARLOS = "carlos.ramirez5@gmail.com"

interface Session {
  cookie: string
}

interface UnitRow {
  id: string
  condominiumId: string
  number: string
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

async function login(email: string): Promise<Session> {
  const response = await call(null, "POST", "/auth/login", {
    email,
    password: PASSWORD,
  })
  expect(response.status).toBe(201)
  return sessionFrom(response.headers)
}

async function switchTo(session: Session, condominiumId: string) {
  const response = await call(session, "POST", "/auth/switch-condominium", {
    condominiumId,
  })
  expect(response.status).toBeLessThan(400)
  return sessionFrom(response.headers, session)
}

async function searchUnits(session: Session) {
  const path = "/units/search?skip=0&take=100"
  return call(session, "GET", path)
}

describe("Aislamiento entre copropiedades en el modo demo", () => {
  let carlos: Session
  let joseAlmendros: Session
  let almendrosUnit: UnitRow

  beforeAll(async () => {
    carlos = await login(CARLOS)
    const jose = await login(JOSE)
    joseAlmendros = await switchTo(jose, CONDO_ALMENDROS_ID)

    const units = await searchUnits(joseAlmendros)
    const rows = units.body.data as UnitRow[]
    almendrosUnit = rows[0]
  })

  it("cada administrador solo ve las unidades de su copropiedad", async () => {
    const torre = await searchUnits(carlos)
    const almendros = await searchUnits(joseAlmendros)

    const torreRows = torre.body.data as UnitRow[]
    const almendrosRows = almendros.body.data as UnitRow[]
    expect(torreRows).toHaveLength(16)
    expect(almendrosRows).toHaveLength(40)
    const torreTenants = new Set(torreRows.map((row) => row.condominiumId))
    expect([...torreTenants]).toEqual([CONDO_TORRE_ID])
  })

  it("no lee ni cambia unidades de otra copropiedad", async () => {
    const residents = await call(
      carlos,
      "GET",
      `/units/${almendrosUnit.id}/residents`
    )
    expect(residents.status).toBeGreaterThanOrEqual(400)
    expect(residents.body.code).toBe("Unit.NotExists")

    const update = await call(carlos, "PUT", "/units", {
      id: almendrosUnit.id,
      number: "HACKED",
    })
    expect(update.body.code).toBe("Unit.NotExists")

    const remove = await call(carlos, "DELETE", `/units/${almendrosUnit.id}`)
    expect(remove.body.code).toBe("Unit.NotExists")

    const again = await searchUnits(joseAlmendros)
    const rows = again.body.data as UnitRow[]
    const same = rows.find((row) => row.id === almendrosUnit.id)
    expect(same?.number).toBe(almendrosUnit.number)
  })

  it("no cambia a una copropiedad sin membresía", async () => {
    const response = await call(carlos, "POST", "/auth/switch-condominium", {
      condominiumId: CONDO_ALMENDROS_ID,
    })

    expect(response.status).toBeGreaterThanOrEqual(400)
    expect(response.body.code).toBe("Condominium.AccessDenied")
  })

  it("un propietario no administra las unidades", async () => {
    const jose = await login(JOSE)
    const joseTorre = await switchTo(jose, CONDO_TORRE_ID)

    const search = await searchUnits(joseTorre)
    expect(search.body.code).toBe("Auth.NoAutorizado")

    const mine = await call(joseTorre, "GET", "/units/mine")
    expect(mine.status).toBe(200)
    expect(mine.body.condominium.id).toBe(CONDO_TORRE_ID)
  })
})
