"use client"

import { useAssemblyLive } from "@/hooks/use-assembly-live"
import type { QuorumModel } from "@/models/desk-model"
import { QuorumPanel } from "./quorum-panel"

/**
 * F3-04/F3-12 (D-031): the quorum panel kept up to date. When the quorum,
 * the status or the agenda change, it also refreshes the page.
 */
export function LiveQuorum({ initial }: { initial: QuorumModel }) {
  const quorum = useAssemblyLive(initial)
  return <QuorumPanel quorum={quorum} />
}
