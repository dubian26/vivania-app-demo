import { CustomError } from "@/lib/custom-error"
import { HttpClient } from "@/lib/http-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The session must end only when the backend rejects the refresh token.
// A refresh that fails for the network or the server (a phone waking up,
// a storage hiccup) keeps the session and fails like a connection error.

const json = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status })

const expired = () =>
  json(401, { type: "token_expired", code: "Auth.InvalidToken", message: "x" })

describe("HttpClient silent refresh", () => {
  const onExpired = vi.fn()
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", fetchMock)
    HttpClient.setSessionExpiredHandler(onExpired)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    fetchMock.mockReset()
    onExpired.mockReset()
  })

  const isRefresh = (input: unknown) =>
    String(input).endsWith("/auth/refresh-token")

  it("renews the access token and replays the request", async () => {
    fetchMock
      .mockResolvedValueOnce(expired())
      .mockResolvedValueOnce(json(200))
      .mockResolvedValueOnce(json(200, { ok: true }))

    const response = await new HttpClient().http("GET", "/quorum")

    expect(response.status).toBe(200)
    expect(onExpired).not.toHaveBeenCalled()
  })

  it("ends the session when the refresh token is rejected", async () => {
    fetchMock.mockImplementation(async () => expired())

    const response = await new HttpClient().http("GET", "/quorum")

    expect(response.status).toBe(401)
    expect(onExpired).toHaveBeenCalledOnce()
  })

  it("keeps the session when the refresh cannot reach the server", async () => {
    fetchMock.mockImplementation(async (input) => {
      if (isRefresh(input)) throw new TypeError("Load failed")
      return expired()
    })

    const call = new HttpClient().http("GET", "/quorum")
    const assertion = expect(call).rejects.toBeInstanceOf(CustomError)
    await vi.runAllTimersAsync()
    await assertion

    expect(onExpired).not.toHaveBeenCalled()
    const refreshes = fetchMock.mock.calls.filter(([url]) => isRefresh(url))
    expect(refreshes).toHaveLength(3)
  })

  it("keeps the session when the server fails during the refresh", async () => {
    fetchMock.mockImplementation(async (input) =>
      isRefresh(input) ? json(500, { type: "uncontrolled" }) : expired()
    )

    const call = new HttpClient().http("GET", "/quorum")
    const assertion = expect(call).rejects.toBeInstanceOf(CustomError)
    await vi.runAllTimersAsync()
    await assertion

    expect(onExpired).not.toHaveBeenCalled()
  })

  it("recovers when a later attempt of the refresh works", async () => {
    let refreshes = 0
    fetchMock.mockImplementation(async (input) => {
      if (isRefresh(input)) {
        refreshes++
        if (refreshes === 1) throw new TypeError("Load failed")
        return json(200)
      }
      return refreshes > 1 ? json(200, { ok: true }) : expired()
    })

    const call = new HttpClient().http("GET", "/quorum")
    await vi.runAllTimersAsync()
    const response = await call

    expect(response.status).toBe(200)
    expect(onExpired).not.toHaveBeenCalled()
  })
})
