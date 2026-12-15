// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import type { LiveMessage } from "@/models/live-model"
import { serveLiveSocket, type LiveSocket } from "@/mock-server/live-socket"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"

/**
 * T-09 (D-036) in demo mode: same protocol as the NestJS LiveGateway
 * (see backend/test/live.e2e-spec.ts). Without Redis the changes reach
 * the sockets of the same instance.
 */

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const NATALIA = "natalia.ortiz12@gmail.com"

type Listener = (data?: unknown) => void

/** A socket that keeps what the server sends. */
class FakeSocket implements LiveSocket {
  readyState = 1
  readonly received: LiveMessage[] = []
  private readonly listeners = new Map<string, Listener[]>()

  send(data: string) {
    this.received.push(JSON.parse(data) as LiveMessage)
  }

  close() {
    this.readyState = 3
    this.emit("close")
  }

  on(event: string, listener: Listener) {
    const list = this.listeners.get(event) ?? []
    list.push(listener)
    this.listeners.set(event, list)
    return this
  }

  emit(event: string, data?: unknown) {
    for (const listener of this.listeners.get(event) ?? []) listener(data)
  }

  subscribe(target: object) {
    this.emit("message", JSON.stringify({ type: "subscribe", ...target }))
  }

  async next(type: LiveMessage["type"]) {
    for (let i = 0; i < 100; i++) {
      const index = this.received.findIndex((m) => m.type === type)
      if (index !== -1) return this.received.splice(index, 1)[0]
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    throw new Error(`Sin mensaje «${type}»`)
  }

  /** Topics of the changes received so far (and forgets them). */
  changes() {
    const topics = this.received
      .filter((m) => m.type === "change")
      .map((m) => (m.type === "change" ? m.topic : ""))
    this.received.length = 0
    return topics
  }
}

async function call(
  cookie: string | null,
  method: string,
  path: string,
  body?: unknown
) {
  const headers = new Headers({ "content-type": "application/json" })
  if (cookie) headers.set("cookie", cookie)
  const init: RequestInit = { method, headers }
  if (body !== undefined) init.body = JSON.stringify(body)
  const request = new Request(`http://demo.test${path}`, init)
  const response = await handleMockRequest(request, path)
  const text = await response.text()
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
    headers: response.headers,
  }
}

function accessCookie(headers: Headers, previous: string) {
  const pairs = headers.getSetCookie().map((cookie) => cookie.split(";")[0])
  return pairs.find((pair) => pair.startsWith("accessToken=")) ?? previous
}

async function login(email: string) {
  const response = await call(null, "POST", "/auth/login", {
    email,
    password: PASSWORD,
  })
  const cookie = accessCookie(response.headers, "")
  const switched = await call(cookie, "POST", "/auth/switch-condominium", {
    condominiumId: CONDO_ALMENDROS_ID,
  })
  const userId = response.body.id as string
  return { cookie: accessCookie(switched.headers, cookie), userId }
}

describe("Tiempo real por WebSocket en el modo demo", () => {
  const sockets: FakeSocket[] = []
  let jose: string
  let natalia: { cookie: string; userId: string }
  let id: string
  let owners: string[]

  const open = (cookie: string | null) => {
    const socket = new FakeSocket()
    serveLiveSocket(socket, cookie)
    sockets.push(socket)
    return socket
  }

  beforeAll(async () => {
    jose = (await login(JOSE)).cookie
    natalia = await login(NATALIA)
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-08-15",
      time: "19:00",
      location: "Salón comunal",
    })
    id = created.body.id
    await call(jose, "POST", `/assemblies/${id}/convene`)
    await call(jose, "POST", `/assemblies/${id}/transition`, {
      status: "REGISTRATION",
    })
    const roll = (await call(jose, "GET", `/assemblies/${id}/roll`)).body
    owners = [
      ...new Set<string>(
        roll.units.flatMap((unit: { owners: { userId: string }[] }) =>
          unit.owners.map((owner) => owner.userId)
        )
      ),
    ]
  })

  afterAll(() => {
    for (const socket of sockets) socket.close()
  })

  it("avisa a pantallas y pases solo lo que les toca", async () => {
    const forged = open(null)
    forged.subscribe({ pass: "no-es-un-pase" })
    await forged.next("denied")
    const anonymous = open(null)
    anonymous.subscribe({ assemblyId: id })
    await anonymous.next("denied")

    const screen = open(jose)
    screen.subscribe({ assemblyId: id })
    expect(await screen.next("ready")).toMatchObject({ assemblyId: id })
    const mine = await call(natalia.cookie, "GET", `/assemblies/${id}/mine`)
    const pass = open(null)
    pass.subscribe({ pass: mine.body.qr.token })
    expect(await pass.next("ready")).toMatchObject({ assemblyId: id })

    const register = (userId: string) =>
      call(jose, "POST", `/assemblies/${id}/desk/attendees`, {
        subject: `user:${userId}`,
      })

    // Somebody else at the desk: the screen hears it, the pass does not.
    const others = owners.filter((owner) => owner !== natalia.userId)
    expect((await register(others[0])).status).toBe(201)
    expect(screen.changes()).toEqual(["attendance"])
    expect(pass.changes()).toEqual([])

    // A failed request tells nobody.
    expect((await register(others[0])).status).toBe(422)
    expect(screen.changes()).toEqual([])

    // Natalia herself at the desk: her pass reads itself again.
    expect((await register(natalia.userId)).status).toBe(201)
    expect(screen.changes()).toEqual(["attendance"])
    expect(pass.changes()).toEqual(["attendance"])
    for (const owner of others.slice(1)) await register(owner)
    expect(pass.changes()).toEqual([])

    // The assembly starts and a presence check opens: everybody hears.
    await call(jose, "POST", `/assemblies/${id}/transition`, {
      status: "IN_PROGRESS",
    })
    await call(jose, "POST", `/assemblies/${id}/verifications`)
    screen.changes()
    expect(pass.changes()).toEqual(["assembly", "presence"])

    // A closed socket stops listening.
    pass.close()
    await call(jose, "POST", `/assemblies/${id}/transition`, {
      status: "SUSPENDED",
    })
    expect(pass.changes()).toEqual([])
    expect(screen.changes()).toContain("assembly")
  })
})
