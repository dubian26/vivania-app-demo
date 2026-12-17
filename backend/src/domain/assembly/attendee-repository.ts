import type { AttendanceMove, Attendee } from './desk'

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
  abstract findById(
    assemblyId: string,
    attendeeId: string,
  ): Promise<Attendee | null>
  abstract findBySubject(
    assemblyId: string,
    subject: string,
  ): Promise<Attendee | null>
  /**
   * F3-05: records an exit (sets leftAt) or a return (clears it) with its
   * move, in one statement.
   */
  abstract saveMove(move: AttendanceMove): Promise<void>
  /** F4-07: every exit and return of the assembly, oldest first. */
  abstract listMoves(assemblyId: string): Promise<AttendanceMove[]>
  /**
   * F3-13: binds the pass to a device if it has none yet. False when
   * another device took it first.
   */
  abstract bindDevice(
    attendeeId: string,
    deviceHash: string,
    at: Date,
  ): Promise<boolean>
  /** F3-13: the desk frees the pass for a new phone. */
  abstract releaseDevice(attendeeId: string): Promise<void>
  /** F3-07: marks absent (a date) or present again (null). */
  abstract setAbsent(attendeeIds: string[], since: Date | null): Promise<void>
}
