import type { AssemblyEvent } from './assembly-event'

/**
 * Log of one assembly. Callers load the assembly with its condominiumId
 * first (tenant isolation).
 */
export abstract class AssemblyEventRepository {
  /** Oldest first. */
  abstract listByAssembly(assemblyId: string): Promise<AssemblyEvent[]>
  abstract insertMany(events: AssemblyEvent[]): Promise<void>
}
