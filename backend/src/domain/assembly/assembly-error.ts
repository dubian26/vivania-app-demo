import { CustomError } from '@/base/errors/custom-error'
import { ASSEMBLY_STATUS_LABELS } from './assembly-labels'
import type { AssemblyStatus } from './assembly'

export class AssemblyError {
  static NotExists() {
    return new CustomError(
      'La asamblea no existe en esta copropiedad.',
      'validation',
      'Assembly.NotExists',
    )
  }

  static NotDraft() {
    return new CustomError(
      'Solo se pueden modificar asambleas en borrador. Una asamblea ' +
        'convocada conserva la fecha, la hora y el lugar anunciados.',
      'validation',
      'Assembly.NotDraft',
    )
  }

  static DateInPast() {
    return new CustomError(
      'La fecha y hora de la asamblea deben ser posteriores a este momento.',
      'validation',
      'Assembly.DateInPast',
    )
  }

  static InvalidTransition(from: AssemblyStatus, to: AssemblyStatus) {
    const fromLabel = ASSEMBLY_STATUS_LABELS[from]
    const toLabel = ASSEMBLY_STATUS_LABELS[to]
    return new CustomError(
      `Una asamblea en estado «${fromLabel}» no puede pasar a ` +
        `«${toLabel}».`,
      'validation',
      'Assembly.InvalidTransition',
    )
  }
}
