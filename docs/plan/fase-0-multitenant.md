# Fase 0 — Base multitenant

**Objetivo:** que todo el sistema funcione dentro del contexto de una
copropiedad.

- Estado: 🟡 Casi completa
- Decisiones: [D-002](decisiones.md#d-002), [D-009](decisiones.md#d-009),
  [D-011](decisiones.md#d-011), [D-016](decisiones.md#d-016),
  [D-019](decisiones.md#d-019)
- Volver al [plan](README.md)

## Requisitos

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| F0-01 | Entidad `Copropiedad`: nombre, NIT, dirección, ciudad, teléfono, correo, estado | ✅ Hecho | PR #1 |
| F0-02 | `Membresía` usuario + copropiedad + rol; roles con alcance plataforma o copropiedad | ✅ Hecho | PR #1 |
| F0-03 | Copropiedad activa en el token, revalidada en cada petición contra la membresía vigente | ✅ Hecho | PR #1 (`CondominiumAccessService`) |
| F0-04 | Aislamiento de datos: los repositorios filtran siempre por la copropiedad activa | ✅ Hecho | PR #1 |
| F0-05 | Permisos efectivos = rol de plataforma + rol en la copropiedad activa (`GET /permissions/me`) | ✅ Hecho | PR #1 |
| F0-06 | Cambio de copropiedad (`POST /auth/switch-condominium`) y selección automática si solo hay una | ✅ Hecho | PR #1 |
| F0-07 | Selector de copropiedad en el menú lateral y tarjeta de selección cuando falta | ✅ Hecho | PR #1; spinner hasta cargar datos en PR #6 |
| F0-08 | CRUD de copropiedades para el administrador de plataforma (con inactivación) | ✅ Hecho | PR #1 |
| F0-09 | Gestión de miembros: agregar (con invitación por correo), cambiar rol y retirar | ✅ Hecho | PR #1 |
| F0-10 | Inactivar o reactivar un miembro desde la interfaz | ✅ Hecho | PR #11 (D-019): botón Inactivar/Reactivar en el diálogo de miembros, conteo de activos e inactivos y mensajes propios; el miembro inactivo conserva rol y unidades. También en modo demo |
| F0-11 | Modo demo equivalente (copropiedades, membresías, cambio de copropiedad) | ✅ Hecho | PR #1; persistencia en PR #5 |
| F0-12 | Sin rol de plataforma por defecto; acceso de residentes solo por membresía | ✅ Hecho | PR #9 |
| F0-13 | Usuarios inactivos no pueden iniciar sesión ni mantener la sesión | ✅ Hecho | PR #9 (`Auth.UserInactive`) |
| F0-14 | Pruebas de extremo a extremo del aislamiento entre copropiedades | 🟡 Parcial | Hay pruebas unitarias del acceso y verificación manual contra Postgres; faltan pruebas e2e automatizadas |

## Criterio de aceptación

Un usuario con membresía en dos copropiedades puede cambiar entre ellas, ve
permisos distintos en cada una, y los datos de una no aparecen en la otra.
**Cumplido** (verificado en PR #1 contra el backend real y el modo demo).

## Pendientes para cerrar la fase

- F0-14: pruebas e2e del aislamiento (requieren Postgres en la ejecución de
  pruebas).
