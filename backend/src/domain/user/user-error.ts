import { CustomError } from '@/base/errors/custom-error'

export class UserError {
  static AlreadyExists() {
    return new CustomError(
      'El usuario ya existe en la base de datos.',
      'validation',
      'User.AlreadyExists',
    )
  }

  static NotExists() {
    return new CustomError(
      'El usuario no existe en la base de datos.',
      'validation',
      'User.NotExists',
    )
  }

  static InvalidCredentials() {
    return new CustomError(
      'Credenciales inválidas.',
      'validation',
      'User.InvalidCredentials',
    )
  }

  static EmailNotVerified() {
    return new CustomError(
      'El correo electrónico no ha sido verificado.',
      'validation',
      'User.EmailNotVerified',
    )
  }

  static Inactive() {
    return new CustomError(
      'Tu cuenta está inactiva. Comunícate con la administración.',
      'validation',
      'User.Inactive',
    )
  }

  static EmailAlreadyVerified() {
    return new CustomError(
      'El correo electrónico ya ha sido verificado.',
      'validation',
      'User.EmailAlreadyVerified',
    )
  }

  static NotAuthorized() {
    return new CustomError(
      'No autorizado. Se requieren permisos de administrador.',
      'validation',
      'User.NotAuthorized',
    )
  }

  static NamesRequiredToInvite() {
    return new CustomError(
      'El usuario no existe. Ingresa nombres y apellidos para invitarlo.',
      'validation',
      'User.NamesRequiredToInvite',
    )
  }
}
