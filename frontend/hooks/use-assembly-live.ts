"use client"

import { useRouteTransition } from "@/contexts/route-transition"
import { IS_MOCK_MODE } from "@/lib/constants"
import type { QuorumModel } from "@/models/desk-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { useCallback, useEffect, useRef, useState } from "react"

/** Demo mode, or when the stream does not reach the browser. */
export const POLL_MS = 3000
/** Time the stream has to say «ready» before falling back to polling. */
const READY_TIMEOUT_MS = 5000

interface Live {
  quorum: QuorumModel
  // Version the page had when this one was read: once the page refreshes
  // to a newer one, the page wins again.
  base: string
}

/**
 * F3-12 (D-031): keeps the quorum and the page up to date. With the API
 * it listens to the server-sent events of /assemblies/:id/live; in the
 * demo, or if the stream fails, it asks every 3 s. When the version
 * moves it shows the new quorum and refreshes the page data.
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

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null
    let source: EventSource | null = null
    let waiting: ReturnType<typeof setTimeout> | null = null

    const poll = () => {
      source?.close()
      source = null
      if (timer) return
      timer = setInterval(() => {
        if (document.visibilityState === "visible") void check()
      }, POLL_MS)
    }

    if (IS_MOCK_MODE || typeof EventSource === "undefined") {
      poll()
    } else {
      source = new EventSource(`/api/assemblies/${assemblyId}/live`, {
        withCredentials: true,
      })
      waiting = setTimeout(poll, READY_TIMEOUT_MS)
      source.addEventListener("ready", () => {
        if (waiting) clearTimeout(waiting)
        // Something may have changed while the page was loading.
        void check()
      })
      source.addEventListener("change", () => void check())
      source.onerror = () => {
        if (waiting) clearTimeout(waiting)
        poll()
      }
    }

    return () => {
      if (timer) clearInterval(timer)
      if (waiting) clearTimeout(waiting)
      source?.close()
    }
  }, [assemblyId, check])

  return live && live.base === initial.version ? live.quorum : initial
}
