import { AgendaItem } from './agenda-item'

/**
 * Items of one assembly. Callers load the assembly with its
 * condominiumId first (tenant isolation), then work on its items.
 */
export abstract class AgendaRepository {
  /** Ordered by position. */
  abstract listByAssembly(assemblyId: string): Promise<AgendaItem[]>
  abstract findById(
    assemblyId: string,
    id: string,
  ): Promise<AgendaItem | null>
  abstract insert(item: AgendaItem): Promise<void>
  abstract update(item: AgendaItem): Promise<void>
  abstract delete(assemblyId: string, id: string): Promise<void>
  /** Saves the positions; callers wrap it in TxManager.run. */
  abstract savePositions(items: AgendaItem[]): Promise<void>
  abstract insertMany(items: AgendaItem[]): Promise<void>
}
