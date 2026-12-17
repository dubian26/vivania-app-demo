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

  static NoticeTooShort(days: number, lastDay: string) {
    return new CustomError(
      `El reglamento exige convocar con ${days} días calendario de ` +
        `antelación: el último día para convocar era el ${lastDay}. ` +
        'Cambia la fecha de la asamblea.',
      'validation',
      'Assembly.NoticeTooShort',
    )
  }

  static PendingCoefficients(count: number) {
    const units = count === 1 ? '1 unidad tiene' : `${count} unidades tienen`
    return new CustomError(
      `No se puede convocar: ${units} el coeficiente pendiente. ` +
        'Recalcula los coeficientes antes de congelar el padrón.',
      'validation',
      'Assembly.PendingCoefficients',
    )
  }

  static EmptyRoll() {
    return new CustomError(
      'No se puede convocar: la copropiedad no tiene unidades activas.',
      'validation',
      'Assembly.EmptyRoll',
    )
  }

  static DocumentNotExists() {
    return new CustomError(
      'El documento no existe en esta asamblea.',
      'validation',
      'Assembly.DocumentNotExists',
    )
  }

  static TooManyDocuments(max: number) {
    return new CustomError(
      `La asamblea admite máximo ${max} documentos.`,
      'validation',
      'Assembly.TooManyDocuments',
    )
  }

  static Finished() {
    return new CustomError(
      'La asamblea ya finalizó: no admite cambios.',
      'validation',
      'Assembly.Finished',
    )
  }

  static NoFailedNotices() {
    return new CustomError(
      'No hay convocatorias fallidas por reenviar.',
      'validation',
      'Assembly.NoFailedNotices',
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

  static NoQuorum(summary: string) {
    return new CustomError(
      `No hay quórum para iniciar la asamblea: ${summary}.`,
      'validation',
      'Assembly.NoQuorum',
    )
  }

  static NotInProgress() {
    return new CustomError(
      'Los puntos del orden del día se tratan con la asamblea en curso.',
      'validation',
      'Assembly.NotInProgress',
    )
  }

  static AgendaItemStarted() {
    return new CustomError(
      'Ese punto ya se empezó a tratar: no se puede editar, mover ni ' +
        'eliminar.',
      'validation',
      'Assembly.AgendaItemStarted',
    )
  }

  static AgendaItemInProgress(position: number) {
    return new CustomError(
      `El punto ${position} sigue en curso. Termínalo antes de iniciar ` +
        'otro.',
      'validation',
      'Assembly.AgendaItemInProgress',
    )
  }

  static AgendaItemOutOfOrder(position: number) {
    return new CustomError(
      'Los puntos se tratan en orden: el siguiente es el punto ' +
        `${position}.`,
      'validation',
      'Assembly.AgendaItemOutOfOrder',
    )
  }

  static AgendaItemNotInProgress() {
    return new CustomError(
      'Solo se puede terminar el punto que está en curso.',
      'validation',
      'Assembly.AgendaItemNotInProgress',
    )
  }

  static NotFinished() {
    return new CustomError(
      'El acta está disponible cuando la asamblea termina.',
      'validation',
      'Assembly.NotFinished',
    )
  }
}
