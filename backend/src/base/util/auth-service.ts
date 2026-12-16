import { BaseError } from '../errors/base-error'
import { CustomError } from '../errors/custom-error'
import { UserInfo } from '../models/user-info'
import { Injectable } from './injectable'
import { ContextStorage } from './context-storage'

@Injectable()
export class AuthService {
  constructor(private readonly contextStorage: ContextStorage) { }

  /**
   * Evalúa si el usuario actual tiene permiso para uno o varios paths.
   * Utiliza la abstracción IReqContext para obtener los permisos.
   * Si no tiene permiso, arroja un error de tipo NoAutorizado.
   */
  authorizedTo(paths: AppPermissionPath | AppPermissionPath[]) {
    const permissions = this.contextStorage.get()?.permissions || []

    const pathsToCheck = Array.isArray(paths) ? paths : [paths]
    const hasPermission = permissions.some(
      (p) => p.active && pathsToCheck.includes(p.path),
    )

    if (!hasPermission) {
      throw BaseError.NoAutorizado()
    }
  }

  currentUser(): UserInfo {
    const user = this.contextStorage.get()?.userInfo
    if (!user) throw BaseError.NoAutorizado()
    return user
  }

  /**
   * Id of the active condominium (tenant) for the current request. Every
   * condominium-scoped use case must filter by it so data never leaks
   * between condominiums.
   */
  requireCondominiumId(): string {
    const condominiumId = this.contextStorage.get()?.condominiumId
    if (!condominiumId) {
      throw new CustomError(
        'Debes seleccionar una copropiedad para continuar.',
        'validation',
        'Condominium.NotSelected',
      )
    }
    return condominiumId
  }
}

/**
 * Tipos literales para los paths de permisos conocidos.
 * Deben coincidir con los definidos en el frontend.
 */
export type AppPermissionPath =
  | '/dashboard/acceso'
  | '/roles/nuevo'
  | '/roles/editar'
  | '/roles/inactivar'
  | '/roles/permisos'
  | '/roles/permisos/acceso'
  | '/roles/permisos/guardar'
  | '/roles/permisos/editar-arbol'
  | '/usuarios/acceso'
  | '/usuarios/nuevo'
  | '/usuarios/editar'
  | '/usuarios/inactivar'
  | '/copropiedades/acceso'
  | '/copropiedades/nuevo'
  | '/copropiedades/editar'
  | '/copropiedades/inactivar'
  | '/copropiedades/miembros'
  | '/unidades/acceso'
  | '/unidades/nuevo'
  | '/unidades/editar'
  | '/unidades/inactivar'
  | '/unidades/importar'
  | '/unidades/residentes'
  | '/reglamento/acceso'
  | '/reglamento/editar'
  | '/mis-unidades/acceso'
  | '/mis-asambleas/acceso'
  | '/apariencia/acceso'
  | '/apariencia/editar'
  | (string & {})
