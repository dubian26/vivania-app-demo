import type { AssemblyStatus } from './assembly'

/** Spanish names of the statuses, used in error messages. */
export const ASSEMBLY_STATUS_LABELS: Record<AssemblyStatus, string> = {
  DRAFT: 'Borrador',
  CONVENED: 'Convocada',
  REGISTRATION: 'En registro',
  IN_PROGRESS: 'En curso',
  SUSPENDED: 'Suspendida',
  FINISHED: 'Finalizada',
}
