// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"
import { findUserById } from "@/mock-server/store"

/**
 * F2-10/F2-11 in demo mode: same contract as the NestJS API (see the
 * owner test of backend/test/assemblies.e2e-spec.ts).
 */

/** Reads the payload of a demo pass ("body.signature"). */
const passPayload = (token: string) =>
  JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString())

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const NATALIA = "natalia.ortiz12@gmail.com"

interface Session {
  cookie: string
}

interface Reply {
  status: number
  // Parsed JSON, as in the other demo-mode tests.
  body: ReturnType<JSON["parse"]>
  data: Uint8Array | null
  headers: Headers
}

async function call(
  session: Session | null,
  method: string,
  path: string,
  body?: unknown
): Promise<Reply> {
  const headers = new Headers()
  if (session) headers.set("cookie", session.cookie)
  const init: RequestInit = { method, headers }
  if (body instanceof FormData) init.body = body
  else if (body !== undefined) {
    headers.set("content-type", "application/json")
    init.body = JSON.stringify(body)
  }

  const request = new Request(`http://demo.test${path}`, init)
  const response = await handleMockRequest(request, path.split("?")[0])
  const { status, headers: replyHeaders } = response
  const type = replyHeaders.get("content-type") ?? ""
  if (!type.includes("json")) {
    const data = new Uint8Array(await response.arrayBuffer())
    return { status, body: null, data, headers: replyHeaders }
  }
  const json = await response.json()
  return { status, body: json, data: null, headers: replyHeaders }
}

async function login(email: string) {
  const response = await call(null, "POST", "/auth/login", {
    email,
    password: PASSWORD,
  })
  expect(response.status).toBe(201)
  const access = response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .find((pair) => pair.startsWith("accessToken="))!
  const session = { cookie: access }
  const switched = await call(session, "POST", "/auth/switch-condominium", {
    condominiumId: CONDO_ALMENDROS_ID,
  })
  const next = switched.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .find((pair) => pair.startsWith("accessToken="))
  return next ? { cookie: next } : session
}

const payload = {
  type: "ORDINARY",
  date: "2099-04-20",
  time: "19:00",
  location: "Salón comunal",
}

describe("Mis asambleas y QR personal en el modo demo", () => {
  let jose: Session

  beforeAll(async () => {
    jose = await login(JOSE)
  })

  it("muestra al propietario su asamblea y su QR", async () => {
    const created = await call(jose, "POST", "/assemblies", payload)
    const id = created.body.id as string
    await call(jose, "POST", `/assemblies/${id}/convene`)
    const proxies = await call(jose, "GET", `/assemblies/${id}/proxies`)
    const [grantor] = proxies.body.availableGrantors
    const owner = await login(findUserById(grantor.userId)!.email)

    const list = await call(owner, "GET", "/assemblies/mine")
    expect(list.status).toBe(200)
    expect(list.body.map((a: { id: string }) => a.id)).toContain(id)

    const mine = await call(owner, "GET", `/assemblies/${id}/mine`)
    expect(mine.status).toBe(200)
    expect(mine.body.condominiumName).toContain("Los Almendros")
    expect(mine.body.units.length).toBe(grantor.units.length)
    expect(mine.body.coefficient).toBe(grantor.coefficient)
    expect(mine.body.agenda).toEqual([])
    expect(mine.body.proxiesOpen).toBe(true)
    expect(mine.body.noQrReason).toBeNull()
    const pass = passPayload(mine.body.qr.token)
    expect(pass).toMatchObject({
      typ: "assembly-qr",
      asm: id,
      sub: `user:${grantor.userId}`,
    })

    // The owner delegates; the holder sees it pending, then approved.
    const holder = {
      holderName: "Natalia Ortiz",
      holderDocument: "52123456",
      holderEmail: NATALIA,
    }
    const url = `/assemblies/${id}/proxies`
    const granted = await call(owner, "POST", `${url}/mine`, holder)
    expect(granted.status).toBe(201)
    const natalia = await login(NATALIA)
    const pending = await call(natalia, "GET", `/assemblies/${id}/mine`)
    expect(pending.body.heldProxies).toHaveLength(1)
    expect(pending.body.heldProxies[0].status).toBe("PENDING")

    const review = `${url}/${granted.body.id}/review`
    await call(jose, "PUT", review, { decision: "APPROVE" })
    const held = await call(natalia, "GET", `/assemblies/${id}/mine`)
    expect(held.body.qr).not.toBeNull()
    const delegated = await call(owner, "GET", `/assemblies/${id}/mine`)
    expect(delegated.body.qr).toBeNull()
    expect(delegated.body.noQrReason).toBe("DELEGATED")
    expect(delegated.body.grantedProxy.status).toBe("APPROVED")
  })

  it("niega la asamblea a quien no participa", async () => {
    const created = await call(jose, "POST", "/assemblies", payload)
    const id = created.body.id as string
    const draft = await call(jose, "GET", `/assemblies/${id}/mine`)
    expect(draft.body.code).toBe("Assembly.NotExists")
    const missing = "f0000000-0000-4000-8000-000000000099"
    const other = await call(jose, "GET", `/assemblies/${missing}/mine`)
    expect(other.body.code).toBe("Assembly.NotExists")
  })
})
