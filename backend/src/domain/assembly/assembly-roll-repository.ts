import type { AssemblyNotice, RollUnit } from './assembly-roll'

/**
 * Frozen roll and notices of one assembly. Callers load the assembly with
 * its condominiumId first (tenant isolation).
 */
export abstract class AssemblyRollRepository {
  abstract insertRoll(units: RollUnit[]): Promise<void>
  /** Ordered by tower and number. */
  abstract listRoll(assemblyId: string): Promise<RollUnit[]>
  /** Assemblies whose roll lists this owner (any condominium). */
  abstract listAssemblyIdsOfOwner(userId: string): Promise<string[]>
  abstract listNotices(assemblyId: string): Promise<AssemblyNotice[]>
  /** Inserts or replaces the notice of each owner (by assembly and user). */
  abstract saveNotices(notices: AssemblyNotice[]): Promise<void>
}
