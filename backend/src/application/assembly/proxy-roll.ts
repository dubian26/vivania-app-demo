import { totalCoefficient } from '@/domain/assembly/assembly-roll'
import type { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'

export interface RollOwnerUnits {
  userId: string
  fullName: string
  email: string
  /** "Torre - número" of each unit. */
  units: string[]
  coefficient: number
}

/** F2-08: owners of the frozen roll with their units and coefficient. */
export async function rollOwners(
  rollRepository: AssemblyRollRepository,
  assemblyId: string,
): Promise<Map<string, RollOwnerUnits>> {
  const units = await rollRepository.listRoll(assemblyId)
  const owners = new Map<string, RollOwnerUnits & { raw: number[] }>()
  for (const unit of units) {
    const name = unit.tower ? `${unit.tower} - ${unit.number}` : unit.number
    for (const owner of unit.owners) {
      const entry = owners.get(owner.userId) ?? {
        ...owner,
        units: [],
        coefficient: 0,
        raw: [],
      }
      entry.units.push(name)
      entry.raw.push(unit.coefficient)
      owners.set(owner.userId, entry)
    }
  }
  return new Map(
    [...owners].map(([id, { raw, ...owner }]) => [
      id,
      {
        ...owner,
        coefficient: totalCoefficient(raw.map((c) => ({ coefficient: c }))),
      },
    ]),
  )
}
