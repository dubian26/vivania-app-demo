import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useLiveChanges } from "@/hooks/use-live-changes"

/** A WebSocket that the test drives by hand. */
class FakeWebSocket {
  static last: FakeWebSocket | null = null
  readonly sent: string[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: (() => void) | null = null

  constructor(readonly url: string) {
    FakeWebSocket.last = this
  }

  send(data: string) {
    this.sent.push(data)
  }

  close() {
    this.onclose?.()
  }

  serverSays(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) })
  }
}

const OPTIONS = { pollMs: 3000, safetyMs: 30_000 }

describe("useLiveChanges (T-09, D-036)", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal("WebSocket", FakeWebSocket)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
    FakeWebSocket.last = null
  })

  it("lee cuando el canal avisa y deja de consultar seguido", () => {
    const check = vi.fn()
    const target = { pass: "pase-firmado" }
    renderHook(() => useLiveChanges(target, check, OPTIONS))
    const socket = FakeWebSocket.last!
    expect(socket.url).toBe("ws://localhost:3000/api/live")
    act(() => socket.onopen?.())
    expect(JSON.parse(socket.sent[0])).toEqual({
      type: "subscribe",
      pass: "pase-firmado",
    })

    act(() => socket.serverSays({ type: "ready", assemblyId: "a1" }))
    act(() => vi.advanceTimersByTime(300))
    expect(check).toHaveBeenLastCalledWith("ready")

    // Several changes together: a single read.
    check.mockClear()
    act(() => {
      socket.serverSays({ type: "change", assemblyId: "a1", topic: "voting" })
      socket.serverSays({ type: "change", assemblyId: "a1", topic: "presence" })
      vi.advanceTimersByTime(300)
    })
    expect(check).toHaveBeenCalledTimes(1)

    // Live: no polling every 3 s, only the safety check.
    check.mockClear()
    act(() => vi.advanceTimersByTime(20_000))
    expect(check).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(11_000))
    expect(check).toHaveBeenCalledWith("poll")
  })

  it("vuelve a consultar cada 3 s si el canal se cae", () => {
    const check = vi.fn()
    const target = { assemblyId: "a1" }
    renderHook(() => useLiveChanges(target, check, OPTIONS))
    const socket = FakeWebSocket.last!
    act(() => {
      socket.onopen?.()
      socket.serverSays({ type: "ready", assemblyId: "a1" })
      vi.advanceTimersByTime(300)
    })
    check.mockClear()
    act(() => socket.close())
    act(() => vi.advanceTimersByTime(7_000))
    expect(check.mock.calls.length).toBeGreaterThanOrEqual(2)
    // It also tried to open a new socket.
    expect(FakeWebSocket.last).not.toBe(socket)
  })

  it("si el servidor rechaza, consulta y no reintenta", () => {
    const check = vi.fn()
    const target = { assemblyId: "ajena" }
    renderHook(() => useLiveChanges(target, check, OPTIONS))
    const socket = FakeWebSocket.last!
    act(() => {
      socket.onopen?.()
      socket.serverSays({ type: "denied" })
    })
    act(() => vi.advanceTimersByTime(60_000))
    expect(FakeWebSocket.last).toBe(socket)
    expect(check.mock.calls.length).toBeGreaterThanOrEqual(15)
  })
})
