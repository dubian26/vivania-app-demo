import { CustomError } from '@/base/errors/custom-error'

export class CondominiumError {
  static NotExists() {
    return new CustomError(
      'La copropiedad no existe en la base de datos.',
      'validation',
      'Condominium.NotExists',
    )
  }

  static TaxIdAlreadyExists() {
    return new CustomError(
      'Ya existe una copropiedad registrada con ese NIT.',
      'validation',
      'Condominium.TaxIdAlreadyExists',
    )
  }

  static AccessDenied() {
    return new CustomError(
      'No tienes acceso a esta copropiedad.',
      'validation',
      'Condominium.AccessDenied',
    )
  }

  static Inactive() {
    return new CustomError(
      'La copropiedad está inactiva.',
      'validation',
      'Condominium.Inactive',
    )
  }

  static InvalidRules(message: string) {
    return new CustomError(message, 'validation', 'Condominium.InvalidRules')
  }
}
