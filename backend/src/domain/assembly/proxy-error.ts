import { CustomError } from '@/base/errors/custom-error'
import type { ProxyStatus } from './assembly-proxy'

const STATUS_NAMES: Record<ProxyStatus, string> = {
  PENDING: 'pendiente',
  APPROVED: 'aprobado',
  REJECTED: 'rechazado',
  REVOKED: 'revocado',
}

export class ProxyError {
  static Closed() {
    return new CustomError(
      'Los poderes se registran con la asamblea convocada y antes de que ' +
        'empiece.',
      'validation',
      'Proxy.Closed',
    )
  }

  static NotOwner() {
    return new CustomError(
      'Solo un propietario del padrón de la asamblea puede otorgar poder.',
      'validation',
      'Proxy.NotOwner',
    )
  }

  static AlreadyGranted() {
    return new CustomError(
      'Este propietario ya tiene un poder pendiente o aprobado para la ' +
        'asamblea. Revócalo o recházalo antes de registrar otro.',
      'validation',
      'Proxy.AlreadyGranted',
    )
  }

  static SelfGrant() {
    return new CustomError(
      'El apoderado debe ser una persona distinta del propietario.',
      'validation',
      'Proxy.SelfGrant',
    )
  }

  static NotExists() {
    return new CustomError(
      'El poder no existe en esta asamblea.',
      'validation',
      'Proxy.NotExists',
    )
  }

  static NotPending(status: ProxyStatus) {
    return new CustomError(
      `El poder ya está ${STATUS_NAMES[status]}.`,
      'validation',
      'Proxy.NotPending',
    )
  }

  static NotActive() {
    return new CustomError(
      'No tienes un poder pendiente o aprobado para revocar.',
      'validation',
      'Proxy.NotActive',
    )
  }

  static LimitReached(max: number) {
    return new CustomError(
      `El apoderado ya tiene ${max} poderes aprobados, el máximo que ` +
        'permite el reglamento.',
      'validation',
      'Proxy.LimitReached',
    )
  }

  static NoFile() {
    return new CustomError(
      'Este poder no tiene documento adjunto.',
      'validation',
      'Proxy.NoFile',
    )
  }
}
