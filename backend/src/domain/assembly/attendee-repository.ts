import type { Attendee } from './desk'

/**
 * People registered at the desk of one assembly (F3-01). Callers load
 * the assembly with its condominiumId first (tenant isolation).
 */
export abstract class AttendeeRepository {
  /** Newest first, with their units. */
  abstract listByAssembly(assemblyId: string): Promise<Attendee[]>
  /**
   * Saves the attendee and their units. Throws DeskError.Conflict when
   * the person or one of the units is already registered (F3-03).
   */
  abstract insert(attendee: Attendee): Promise<void>
}
