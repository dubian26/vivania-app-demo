import { CustomError } from '@/base/errors/custom-error'

/** F4-02/F4-03 (D-041): review and approval of the minutes. */
export class MinutesError {
  static Approved() {
    return new CustomError(
      'El acta ya fue aprobada y no cambia.',
      'validation',
      'Minutes.Approved',
    )
  }

  static NotInReview() {
    return new CustomError(
      'El acta no está en revisión.',
      'validation',
      'Minutes.NotInReview',
    )
  }

  static SignersMissing() {
    return new CustomError(
      'Elige el presidente y el secretario de la asamblea.',
      'validation',
      'Minutes.SignersMissing',
    )
  }

  static SignerNotAttendee() {
    return new CustomError(
      'Los firmantes deben ser asistentes de la asamblea.',
      'validation',
      'Minutes.SignerNotAttendee',
    )
  }

  static SignerRepeated() {
    return new CustomError(
      'Cada asistente puede tener un solo papel en el acta.',
      'validation',
      'Minutes.SignerRepeated',
    )
  }

  static ItemNotExists() {
    return new CustomError(
      'El punto no es del orden del día de esta asamblea.',
      'validation',
      'Minutes.ItemNotExists',
    )
  }

  static NotSigner() {
    return new CustomError(
      'No eres firmante de esta acta.',
      'validation',
      'Minutes.NotSigner',
    )
  }

  static AlreadyApproved() {
    return new CustomError(
      'Ya aprobaste el acta.',
      'validation',
      'Minutes.AlreadyApproved',
    )
  }

  static NotPublished() {
    return new CustomError(
      'El acta todavía no está aprobada.',
      'validation',
      'Minutes.NotPublished',
    )
  }

  static FileMissing() {
    return new CustomError(
      'No se encontró el archivo del acta.',
      'validation',
      'Minutes.FileMissing',
    )
  }
}
