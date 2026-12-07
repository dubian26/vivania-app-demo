// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"

/**
 * F2-01/F2-02 in demo mode: same contract as the NestJS API (see
 * backend/test/assemblies.e2e-spec.ts).
 */

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const CARLOS = "carlos.ramirez5@gmail.com"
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

describe("Asambleas en el modo demo", () => {
  let jose: Session

  beforeAll(async () => {
    jose = await login(JOSE, CONDO_ALMENDROS_ID)
  })

  it("lista la asamblea de ejemplo en borrador", async () => {
    const list = await call(jose, "GET", "/assemblies/search?skip=0&take=10")

    expect(list.status).toBe(200)
    expect(list.body.data[0]).toMatchObject({
      condominiumId: CONDO_ALMENDROS_ID,
      status: "DRAFT",
    })
  })

  it("crea, edita y convoca", async () => {
    const created = await call(jose, "POST", "/assemblies", payload)
    expect(created.status).toBe(201)
    const id = created.body.id as string

    const edited = { ...payload, id, time: "18:30" }
    const update = await call(jose, "PUT", "/assemblies", edited)
    expect(update.status).toBe(200)

    const detail = await call(jose, "GET", `/assemblies/${id}`)
    expect(detail.body.scheduledAt).toBe("2099-03-15T23:30:00.000Z")

    const convene = await call(jose, "POST", `/assemblies/${id}/convene`)
    expect(convene.status).toBe(200)
    const late = await call(jose, "PUT", "/assemblies", edited)
    expect(late.body.code).toBe("Assembly.NotDraft")
    const again = await call(jose, "POST", `/assemblies/${id}/convene`)
    expect(again.body.code).toBe("Assembly.InvalidTransition")
  })

  it("rechaza una fecha pasada", async () => {
    const past = { ...payload, date: "2020-01-10" }
    const response = await call(jose, "POST", "/assemblies", past)

    expect(response.status).toBe(422)
    expect(response.body.code).toBe("Assembly.DateInPast")
  })

  it("no deja ver asambleas de otra copropiedad", async () => {
    const created = await call(jose, "POST", "/assemblies", payload)
    const carlos = await login(CARLOS)

    const read = await call(carlos, "GET", `/assemblies/${created.body.id}`)
    expect(read.body.code).toBe("Assembly.NotExists")
  })

  it("el moderador consulta pero no crea", async () => {
    const natalia = await login(NATALIA, CONDO_ALMENDROS_ID)

    const list = await call(natalia, "GET", "/assemblies/search?skip=0&take=5")
    expect(list.status).toBe(200)
    const create = await call(natalia, "POST", "/assemblies", payload)
    expect(create.body.code).toBe("Auth.NoAutorizado")
  })
})
