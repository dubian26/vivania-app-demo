// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"
import { db, findUserById } from "@/mock-server/store"

/**
 * F2-07/F2-08 in demo mode: same contract as the NestJS API (see the
 * documents and proxies tests of backend/test/assemblies.e2e-spec.ts).
 */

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

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])

const form = (fields: Record<string, string>, file?: [Uint8Array, string]) => {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  if (file) body.append("file", new File([file[0] as BlobPart], file[1]))
  return body
}

const payload = {
  type: "ORDINARY",
  date: "2099-03-15",
  time: "19:00",
  location: "Salón comunal",
}

describe("Documentos y poderes en el modo demo", () => {
  let jose: Session

  beforeAll(async () => {
    jose = await login(JOSE)
  })

  it("adjunta, descarga y elimina un documento", async () => {
    const created = await call(jose, "POST", "/assemblies", payload)
    const url = `/assemblies/${created.body.id}/documents`

    const uploaded = await call(
      jose,
      "POST",
      url,
      form({ title: "Presupuesto 2027" }, [PDF, "presupuesto.pdf"])
    )
    expect(uploaded.status).toBe(201)
    const fake = await call(
      jose,
      "POST",
      url,
      form({ title: "Falso" }, [new Uint8Array([0x4d, 0x5a]), "x.pdf"])
    )
    expect(fake.body.code).toBe("Upload.InvalidType")

    const list = await call(jose, "GET", url)
    expect(list.body).toEqual([
      expect.objectContaining({
        title: "Presupuesto 2027",
        fileName: "presupuesto.pdf",
        size: PDF.length,
      }),
    ])
    expect(JSON.stringify(list.body)).not.toContain("storageKey")

    const natalia = await login(NATALIA)
    const file = await call(
      natalia,
      "GET",
      `${url}/${uploaded.body.id}/file`
    )
    expect(file.status).toBe(200)
    expect(file.headers.get("content-type")).toBe("application/pdf")
    expect([...file.data!]).toEqual([...PDF])

    const removed = await call(jose, "DELETE", `${url}/${uploaded.body.id}`)
    expect(removed.status).toBe(200)
    expect((await call(jose, "GET", url)).body).toEqual([])
  })

  it("registra, aprueba con el límite y revoca poderes", async () => {
    const created = await call(jose, "POST", "/assemblies", payload)
    const id = created.body.id as string
    const url = `/assemblies/${id}/proxies`
    const draft = await call(jose, "POST", url, form({ grantorUserId: "x" }))
    expect(draft.status).toBe(422)
    await call(jose, "POST", `/assemblies/${id}/convene`)

    const initial = await call(jose, "GET", url)
    expect(initial.body.open).toBe(true)
    const [first, second] = initial.body.availableGrantors
    const holder = {
      holderName: "Marta Ruiz",
      holderDocument: "52123456",
      holderEmail: "marta.demo@example.com",
    }

    const admin = await call(
      jose,
      "POST",
      url,
      form({ grantorUserId: first.userId, ...holder }, [PDF, "poder.pdf"])
    )
    expect(admin.status).toBe(201)
    const repeated = await call(
      jose,
      "POST",
      url,
      form({ grantorUserId: first.userId, ...holder })
    )
    expect(repeated.body.code).toBe("Proxy.AlreadyGranted")

    // The second owner grants their own proxy to the same holder.
    const owner = await login(findUserById(second.userId)!.email)
    const own = await call(owner, "POST", `${url}/mine`, form(holder))
    expect(own.status).toBe(201)

    const rules = db().condominiums.find(
      (c) => c.id === CONDO_ALMENDROS_ID
    )!.rules
    rules.maxProxiesPerPerson = 1
    const review = (proxyId: string, decision: string) =>
      call(jose, "PUT", `${url}/${proxyId}/review`, { decision })
    expect((await review(admin.body.id, "APPROVE")).status).toBe(200)
    const limited = await review(own.body.id, "APPROVE")
    expect(limited.body.code).toBe("Proxy.LimitReached")
    rules.maxProxiesPerPerson = null

    const file = await call(jose, "GET", `${url}/${admin.body.id}/file`)
    expect([...file.data!]).toEqual([...PDF])

    const revoked = await call(owner, "DELETE", `${url}/mine`)
    expect(revoked.status).toBe(200)
    const final = await call(jose, "GET", url)
    const statuses = final.body.proxies.map(
      (p: { origin: string; status: string }) => `${p.origin}:${p.status}`
    )
    expect(statuses.sort()).toEqual(["ADMIN:APPROVED", "OWNER:REVOKED"])
    expect(final.body.proxies[1].grantorUnits.length).toBeGreaterThan(0)
  })
})
