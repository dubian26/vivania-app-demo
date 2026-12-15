"use client"

import { useRouteTransition } from "@/contexts/route-transition"
import { useLiveChanges } from "@/hooks/use-live-changes"
import type { QuorumModel } from "@/models/desk-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

/** Polling when the live socket does not reach the browser. */
export const POLL_MS = 3000
/** With the socket open: a check in case a message was lost. */
export const SAFETY_MS = 30_000

interface Live {
  quorum: QuorumModel
  // Version the page had when this one was read: once the page refreshes
  // to a newer one, the page wins again.
  base: string
}

/**
 * F3-12 (D-031), T-09 (D-036): keeps the quorum and the page up to date.
 * It listens to the live socket (`useLiveChanges`); without it, it asks
 * every 3 s. When the version moves it shows the new quorum and
 * refreshes the page data.
 */
export function useAssemblyLive(initial: QuorumModel) {
  const { refresh } = useRouteTransition()
  const [live, setLive] = useState<Live | null>(null)
  const shownRef = useRef(initial.version)
  const baseRef = useRef(initial.version)
  const assemblyId = initial.assemblyId

  useEffect(() => {
    shownRef.current = initial.version
    baseRef.current = initial.version
  }, [initial.version])

  const check = useCallback(async () => {
    let quorum: QuorumModel | undefined
    try {
      quorum = await createAssemblyRepo().getQuorum(assemblyId)
    } catch {
      return // Offline for a moment: the next check retries.
    }
    if (!quorum || quorum.version === shownRef.current) return
    shownRef.current = quorum.version
    setLive({ quorum, base: baseRef.current })
    refresh()
  }, [assemblyId, refresh])

  const target = useMemo(() => ({ assemblyId }), [assemblyId])
  useLiveChanges(target, () => void check(), {
    pollMs: POLL_MS,
    safetyMs: SAFETY_MS,
  })

  return live && live.base === initial.version ? live.quorum : initial
}
