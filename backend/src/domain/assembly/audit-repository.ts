import type { AuditDraft, AuditEntry } from './audit'

/**
 * F4-04 (D-039): append-only audit trail of one assembly. Callers load
 * the assembly with its condominiumId first (tenant isolation).
 */
export abstract class AuditRepository {
  /**
   * Seals the draft after the last entry of its assembly, one writer at a
   * time per assembly, inside the current transaction if there is one.
   */
  abstract append(draft: AuditDraft): Promise<AuditEntry>
  /** Oldest first. */
  abstract listByAssembly(assemblyId: string): Promise<AuditEntry[]>
}
