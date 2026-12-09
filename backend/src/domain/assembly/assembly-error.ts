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

  static AgendaLocked() {
    return new CustomError(
      'El orden del día ya no se puede cambiar: solo se modifica hasta ' +
        'que termine el primer punto de la asamblea.',
      'validation',
      'Assembly.AgendaLocked',
    )
  }

  static AgendaItemNotExists() {
    return new CustomError(
      'El punto no existe en el orden del día de esta asamblea.',
      'validation',
      'Assembly.AgendaItemNotExists',
    )
  }

  static AgendaOrderMismatch() {
    return new CustomError(
      'El nuevo orden debe incluir todos los puntos del orden del día, ' +
        'una sola vez.',
      'validation',
      'Assembly.AgendaOrderMismatch',
    )
  }

  static AgendaTooLong(max: number) {
    return new CustomError(
      `El orden del día admite máximo ${max} puntos.`,
      'validation',
      'Assembly.AgendaTooLong',
    )
  }

  static UsualItemsPresent() {
    return new CustomError(
      'Los puntos habituales ya están en el orden del día.',
      'validation',
      'Assembly.UsualItemsPresent',
    )
  }
}
