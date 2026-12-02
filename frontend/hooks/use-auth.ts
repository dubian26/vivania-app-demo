import { auth, hasPermission, type PermissionPath } from "@/lib/auth"
import type { PermissionModel } from "@/models/permission-model"
import { useCallback, useSyncExternalStore } from "react"

const EMPTY_PERMISSIONS: PermissionModel[] = []

/**
 * Hook para usar la autorización en componentes de React.
 * Se suscribe a los cambios en el caché de permisos de la clase Auth.
 */
export const useAuth = () => {
   // useSyncExternalStore garantiza que el componente se re-renderice 
   // cuando el caché de permisos cambie.
   const permisos = useSyncExternalStore(
      (callback) => auth.subscribe(callback),
      () => auth.getPermisos(),
      () => EMPTY_PERMISSIONS
   )

   /**
    * Evalúa si el usuario tiene permiso para uno o varios paths.
    * Usa la instantánea de useSyncExternalStore (vacía durante la
    * hidratación) y no el caché vivo: si los permisos ya se registraron
    * antes de hidratar este componente (p. ej. dentro de un Suspense),
    * leer el caché daría un HTML distinto al del servidor.
    */
   const authorizedTo = useCallback(
      (paths: PermissionPath | PermissionPath[]) =>
         hasPermission(permisos, paths),
      [permisos]
   )

   return {
      authorizedTo,
      loading: permisos.length === 0
   }
}
