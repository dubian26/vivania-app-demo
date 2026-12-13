import { CustomError } from '@/base/errors/custom-error'

export class DeskError {
  static Closed() {
    return new CustomError(
      'La mesa de registro funciona con la asamblea en registro, en curso ' +
        'o suspendida.',
      'validation',
      'Desk.Closed',
    )
  }

  static InvalidQr() {
    return new CustomError(
      'El código QR no es válido o ya venció. Usa el registro manual.',
      'validation',
      'Desk.InvalidQr',
    )
  }

  static OtherAssembly() {
    return new CustomError(
      'Este código QR es de otra asamblea.',
      'validation',
      'Desk.OtherAssembly',
    )
  }

  static PersonNotFound() {
    return new CustomError(
      'La persona no participa en esta asamblea.',
      'validation',
      'Desk.PersonNotFound',
    )
  }

  static AlreadyRegistered(by: string) {
    return new CustomError(
      `Esta persona ya está registrada (la registró ${by}).`,
      'validation',
      'Desk.AlreadyRegistered',
    )
  }

  static NothingToRegister() {
    return new CustomError(
      'No hay unidades para registrar: no tiene unidades ni poderes ' +
        'aprobados, delegó su voto o sus unidades ya están registradas.',
      'validation',
      'Desk.NothingToRegister',
    )
  }

  static Conflict() {
    return new CustomError(
      'Otra mesa acaba de registrar a esta persona o a una de sus ' +
        'unidades. Vuelve a escanear para ver el estado actual.',
      'validation',
      'Desk.Conflict',
    )
  }

  static NotPresent() {
    return new CustomError(
      'Esta persona no está en la sala: no se puede registrar su salida.',
      'validation',
      'Desk.NotPresent',
    )
  }

  static NotLeft() {
    return new CustomError(
      'Esta persona está en la sala: no hay regreso que registrar.',
      'validation',
      'Desk.NotLeft',
    )
  }

  static AttendeeNotFound() {
    return new CustomError(
      'El asistente no existe en esta asamblea.',
      'validation',
      'Desk.AttendeeNotFound',
    )
  }

  static NotRegistered() {
    return new CustomError(
      'No estás registrada en esta asamblea: pasa primero por la mesa de ' +
        'registro.',
      'validation',
      'Desk.NotRegistered',
    )
  }
}
