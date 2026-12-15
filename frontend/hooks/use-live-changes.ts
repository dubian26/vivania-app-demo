"use client"

import { connectLive } from "@/lib/live-socket"
import type { LiveTarget, LiveTopic } from "@/models/live-model"
import { useEffect, useRef } from "react"

/** Changes that arrive together trigger a single read. */
const SETTLE_MS = 250
/** How often the timer looks whether a check is due. */
const TICK_MS = 1000

interface Options {
  /** Polling interval while the socket is not available. */
  pollMs: number
  /** With the socket open, a check every this long in case one was lost. */
  safetyMs: number
  /** Random extra wait before reading, so many phones do not ask at once. */
  jitterMs?: number
}

/**
 * T-09 (D-036): calls `check` when the live socket says something
 * changed (and once it is subscribed). Without the socket (it failed, was
 * refused or the platform does not offer it) it polls every `pollMs`, as
 * before; with it, only a safety check every `safetyMs`. Coming back to
 * the page (a phone that was locked) checks right away.
 */
export function useLiveChanges(
  target: LiveTarget | null,
  check: (topic: LiveTopic | "ready" | "poll") => void,
  { pollMs, safetyMs, jitterMs = 0 }: Options
) {
  const checkRef = useRef(check)
  useEffect(() => {
    checkRef.current = check
  }, [check])

  const assemblyId = target && "assemblyId" in target ? target.assemblyId : null
  const pass = target && "pass" in target ? target.pass : null

  useEffect(() => {
    if (!assemblyId && !pass) return
    const subscription: LiveTarget = assemblyId
      ? { assemblyId }
      : { pass: pass! }
    let live = false
    let lastCheck = Date.now()
    let settle: ReturnType<typeof setTimeout> | null = null

    const run = (topic: LiveTopic | "ready" | "poll") => {
      lastCheck = Date.now()
      checkRef.current(topic)
    }
    const schedule = (topic: LiveTopic | "ready") => {
      if (settle) return
      const wait = SETTLE_MS + Math.random() * jitterMs
      settle = setTimeout(() => {
        settle = null
        run(topic)
      }, wait)
    }

    const close = connectLive(subscription, {
      onChange: schedule,
      onLive: (value) => {
        live = value
      },
    })
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return
      const elapsed = Date.now() - lastCheck
      if (elapsed < (live ? safetyMs : pollMs)) return
      run("poll")
    }, TICK_MS)
    const onVisible = () => {
      if (document.visibilityState === "visible") run("poll")
    }
    document.addEventListener("visibilitychange", onVisible)

    return () => {
      close()
      clearInterval(timer)
      if (settle) clearTimeout(settle)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [assemblyId, pass, pollMs, safetyMs, jitterMs])
}
