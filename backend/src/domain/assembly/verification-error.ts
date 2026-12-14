import { CustomError } from '@/base/errors/custom-error'

export class VerificationError {
  static AlreadyOpen() {
    return new CustomError(
      'Ya hay una verificación abierta: espera a que cierre.',
      'validation',
      'Verification.AlreadyOpen',
    )
  }

  static NotOpen() {
    return new CustomError(
      'No hay una verificación de presencia abierta.',
      'validation',
      'Verification.NotOpen',
    )
  }

  static InvalidCode() {
    return new CustomError(
      'El código de la sala ya cambió o no es válido: vuelve a escanear ' +
        'el QR que se proyecta.',
      'validation',
      'Verification.InvalidCode',
    )
  }

  static AlreadyConfirmed() {
    return new CustomError(
      'Ya confirmaste tu presencia en esta verificación.',
      'validation',
      'Verification.AlreadyConfirmed',
    )
  }

  static OtherDevice() {
    return new CustomError(
      'Tu pase está activo en otro dispositivo. Si cambiaste de teléfono, ' +
        'pide a la mesa de registro que lo libere.',
      'validation',
      'Verification.OtherDevice',
    )
  }

  static Left() {
    return new CustomError(
      'Saliste de la asamblea: pasa por la mesa de registro para volver.',
      'validation',
      'Verification.Left',
    )
  }

  static NotInProgress() {
    return new CustomError(
      'Las verificaciones de presencia se hacen con la asamblea en curso.',
      'validation',
      'Verification.NotInProgress',
    )
  }
}
