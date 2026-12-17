import {
  suggestedAction,
  type ActionAvailability,
  type AssemblyActionKey,
} from "@/lib/assembly-actions"

import type { AssemblyStatus } from "@/models/assembly-model"
import { describe, expect, it } from "vitest"

const KEYS: AssemblyActionKey[] = [
  "edit",
  "convene",
  "conduct",
  "desk",
  "minutes",
  "audit",
]

// Same rules as AssemblyRowActions: what each status enables.
const ENABLED: Record<AssemblyStatus, AssemblyActionKey[]> = {
  DRAFT: ["edit", "convene"],
  CONVENED: ["conduct"],
  REGISTRATION: ["conduct", "desk", "audit"],
  IN_PROGRESS: ["conduct", "desk", "audit"],
  SUSPENDED: ["conduct", "desk", "audit"],
  FINISHED: ["conduct", "minutes", "audit"],
}

const availability = (
  status: AssemblyStatus,
  allowed: AssemblyActionKey[] = KEYS
): ActionAvailability[] =>
  KEYS.map((key) => ({
    key,
    enabled: ENABLED[status].includes(key),
    allowed: allowed.includes(key),
  }))

describe("suggestedAction", () => {
  it.each<[AssemblyStatus, AssemblyActionKey]>([
    ["DRAFT", "convene"],
    ["CONVENED", "conduct"],
    ["REGISTRATION", "conduct"],
    ["IN_PROGRESS", "conduct"],
    ["SUSPENDED", "conduct"],
    ["FINISHED", "minutes"],
  ])("suggests the next step of a %s assembly", (status, key) => {
    expect(suggestedAction(status, availability(status))).toBe(key)
  })

  it("gives the desk to an operator during the registration", () => {
    const actions = availability("REGISTRATION", ["desk"])
    expect(suggestedAction("REGISTRATION", actions)).toBe("desk")
  })

  it("falls back to any usable action", () => {
    const actions = availability("DRAFT", ["edit"])
    expect(suggestedAction("DRAFT", actions)).toBe("edit")
  })

  it("suggests nothing when the person can use nothing", () => {
    const actions = availability("DRAFT", [])
    expect(suggestedAction("DRAFT", actions)).toBeUndefined()
  })
})
