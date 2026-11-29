import { CustomError } from '@/base/errors/custom-error'

export class MembershipError {
  static NotExists() {
    return new CustomError(
      'El miembro no existe en esta copropiedad.',
      'validation',
      'Membership.NotExists',
    )
  }

  static AlreadyExists() {
    return new CustomError(
      'El usuario ya es miembro de esta copropiedad.',
      'validation',
      'Membership.AlreadyExists',
    )
  }

  static InvalidRole() {
    return new CustomError(
      'El rol seleccionado no aplica dentro de una copropiedad.',
      'validation',
      'Membership.InvalidRole',
    )
  }
}
