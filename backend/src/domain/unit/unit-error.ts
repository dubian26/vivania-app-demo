import { CustomError } from '@/base/errors/custom-error'
import type { ErrorDetail } from '@/base/errors/error-model'

export class UnitError {
  static NotExists() {
    return new CustomError(
      'La unidad no existe en esta copropiedad.',
      'validation',
      'Unit.NotExists',
    )
  }

  static AlreadyExists() {
    return new CustomError(
      'Ya existe una unidad con esa torre y número en esta copropiedad.',
      'validation',
      'Unit.AlreadyExists',
    )
  }

  static CoefficientOverflow(total: number) {
    return new CustomError(
      `La suma de coeficientes quedaría en ${total.toFixed(6)}%, ` +
        'supera el 100%.',
      'validation',
      'Unit.CoefficientOverflow',
    )
  }

  static NoActiveUnits() {
    return new CustomError(
      'No hay unidades activas para recalcular.',
      'validation',
      'Unit.NoActiveUnits',
    )
  }

  static MissingArea(count: number) {
    const units = count === 1 ? '1 unidad activa' : `${count} unidades activas`
    return new CustomError(
      `Hay ${units} sin área privada. Registra el área para poder ` +
        'calcular los coeficientes por área.',
      'validation',
      'Unit.MissingArea',
    )
  }

  static InvalidImport(details: ErrorDetail[]) {
    return new CustomError(
      'El archivo tiene errores. Corrígelos e inténtalo de nuevo.',
      'validation',
      'Unit.InvalidImport',
      details,
    )
  }

  static ResidentAlreadyExists() {
    return new CustomError(
      'La persona ya tiene una relación vigente con esta unidad.',
      'validation',
      'Unit.ResidentAlreadyExists',
    )
  }

  static ResidentNotExists() {
    return new CustomError(
      'La persona no está vinculada a esta unidad.',
      'validation',
      'Unit.ResidentNotExists',
    )
  }

  static ResidentAlreadyEnded() {
    return new CustomError(
      'La relación con la unidad ya terminó y queda en el historial.',
      'validation',
      'Unit.ResidentAlreadyEnded',
    )
  }

  static EndBeforeStart() {
    return new CustomError(
      'La fecha de fin no puede ser anterior a la fecha de inicio.',
      'validation',
      'Unit.EndBeforeStart',
    )
  }
}
