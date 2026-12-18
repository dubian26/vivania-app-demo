import type { AssemblyStatus } from "@/models/assembly-model"

export type AssemblyActionKey =
  "edit" | "convene" | "conduct" | "desk" | "minutes" | "report" | "audit"

// What a person most likely wants to do next, by status, best first. The
// first one the person can use becomes the main button; the rest stay in
// the menu. An operator without "conducir" gets "mesa" during the
// registration, and so on.
export const SUGGESTED_ACTIONS: Record<AssemblyStatus, AssemblyActionKey[]> = {
  DRAFT: ["convene", "edit"],
  CONVENED: ["conduct"],
  REGISTRATION: ["conduct", "desk"],
  IN_PROGRESS: ["conduct", "desk", "audit"],
  SUSPENDED: ["conduct", "desk", "audit"],
  FINISHED: ["minutes", "report", "audit"],
}

export interface ActionAvailability {
  key: AssemblyActionKey
  // Enabled for this status.
  enabled: boolean
  // The person has the permission.
  allowed: boolean
}

// The action drawn as the main button, or undefined when the person can
// use none: then only the menu shows, to explain why.
export function suggestedAction(
  status: AssemblyStatus,
  actions: ActionAvailability[]
): AssemblyActionKey | undefined {
  const usable = (key: AssemblyActionKey) =>
    actions.some((a) => a.key === key && a.enabled && a.allowed)
  const preferred = SUGGESTED_ACTIONS[status].find(usable)
  if (preferred) return preferred
  return actions.find((a) => a.enabled && a.allowed)?.key
}
