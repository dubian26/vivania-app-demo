import { secondCallAt } from "@/lib/business-days"
import type { MockAssembly } from "./seed"
import { db, findCondominiumById } from "./store"
import { recipientsOf, sendNotices } from "./handlers/convocation"

/**
 * F4-05 (D-043): an assembly that closes its registration without quorum
 * is convened again for the third business day at 8:00 p. m., with the
 * same agenda and frozen roll (art. 41). Mirrors backend
 * application/assembly/second-call.service.ts.
 */
export function convokeSecondCall(
  firstCall: MockAssembly,
  at: string
): MockAssembly | null {
  const store = db()
  if (firstCall.secondCallOf) return null
  const existing = store.assemblies.find((a) => a.secondCallOf === firstCall.id)
  if (existing) return null
  const rules = findCondominiumById(firstCall.condominiumId)?.rules
  const scheduledAt = secondCallAt(
    new Date(firstCall.scheduledAt),
    rules?.saturdayIsBusinessDay !== false,
    new Date(at)
  )
  const assembly: MockAssembly = {
    id: crypto.randomUUID(),
    condominiumId: firstCall.condominiumId,
    type: firstCall.type,
    modality: firstCall.modality,
    scheduledAt: scheduledAt.toISOString(),
    location: firstCall.location,
    // Announced by law: no notice period of the rules applies.
    status: "CONVENED",
    convenedAt: at,
    startedAt: null,
    finishedAt: null,
    agendaLockedAt: null,
    secondCallOf: firstCall.id,
    createdAt: at,
    updatedAt: at,
  }
  store.assemblies.push(assembly)
  const items = store.agendaItems
    .filter((item) => item.assemblyId === firstCall.id)
    .sort((a, b) => a.position - b.position)
  for (const item of items) {
    store.agendaItems.push({
      ...item,
      id: crypto.randomUUID(),
      assemblyId: assembly.id,
      status: "PENDING",
      startedAt: null,
      finishedAt: null,
      createdAt: at,
      updatedAt: at,
    })
  }
  const roll = store.rollUnits
    .filter((unit) => unit.assemblyId === firstCall.id)
    .map((unit) => ({
      ...unit,
      id: crypto.randomUUID(),
      assemblyId: assembly.id,
    }))
  store.rollUnits.push(...roll)
  sendNotices(assembly.id, recipientsOf(roll))
  return assembly
}
