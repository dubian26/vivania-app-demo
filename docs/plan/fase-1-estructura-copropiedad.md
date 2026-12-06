# Fase 1 — Estructura de la copropiedad

**Objetivo:** tener unidades, coeficientes y personas, que son la base del
quórum.

- Estado: ✅ Completa
- Decisiones: [D-001](decisiones.md#d-001), [D-012](decisiones.md#d-012),
  [D-013](decisiones.md#d-013), [D-014](decisiones.md#d-014),
  [D-015](decisiones.md#d-015), [D-018](decisiones.md#d-018),
  [D-019](decisiones.md#d-019), [D-020](decisiones.md#d-020)
- Volver al [plan](README.md)

## Requisitos

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| F1-01 | Unidades privadas: tipo, torre o bloque, número, área y coeficiente (6 decimales) | ✅ Hecho | PR #1 |
| F1-02 | Validación de la suma de coeficientes: nunca supera el 100 %; alerta si falta | ✅ Hecho | PR #1; coeficiente 0 pendiente en PR #8 |
| F1-03 | Coeficientes sugeridos por área (por unidad y recálculo de toda la copropiedad) | ✅ Hecho | PR #7 |
| F1-04 | Importación desde CSV con vista previa, plantilla y errores por fila (todo o nada) | ✅ Hecho | PR #1 |
| F1-05 | Importación directa desde Excel (`.xlsx`) | ⏸️ Aplazado | D-014: se usa CSV para no añadir dependencias |
| F1-06 | Relación persona–unidad: propietario, arrendatario o residente, con fecha de inicio | ✅ Hecho | PR #1 |
| F1-07 | Invitación de personas nuevas por correo (cuenta pendiente de activación) y membresía automática según la relación | ✅ Hecho | PR #1; aviso por correo al vincular en PR #9 |
| F1-08 | Registrar la fecha de fin de una relación (venta, fin de arriendo) e historial | ✅ Hecho | PR #11 (D-019): `PATCH /units/:id/residents/:residentId/end` reemplaza el borrado; fecha de fin pasada o futura; historial en el diálogo de personas; se puede volver a vincular. Migración `20261206120000_unit_resident_history`. También en modo demo |
| F1-09 | Resumen: unidades activas, área total, suma y estado de coeficientes, unidades pendientes | ✅ Hecho | PR #1, PR #8 |
| F1-10 | Búsqueda y filtros de unidades (número, torre, persona, tipo) con carga incremental | ✅ Hecho | PR #1; gesto táctil en PR #2 |
| F1-11 | Reglamento configurable: quórum, mayoría calificada, límite de poderes, base de votación, morosos | ✅ Hecho | PR #1 |
| F1-12 | Roles de copropiedad: Administrador de copropiedad, Propietario, Residente | ✅ Hecho | PR #1 |
| F1-13 | Roles de copropiedad: Operador de mesa y Moderador | ✅ Hecho | PR #10 (D-018): roles con ids fijos, consulta de unidades y reglamento; los permisos de la asamblea llegan con las Fases 2/3 |
| F1-14 | Propietarios y residentes ven su propia información (mis unidades y copropiedad) | ✅ Hecho | PR #10: `GET /units/mine` y página `/mis-unidades` (unidades, coeficiente como propietario, copropiedad y reglas); también en modo demo |
| F1-15 | Modo demo equivalente (unidades, residentes, importación, reglamento, seed ampliado) | ✅ Hecho | PR #1, PR #4, PR #5 |
| F1-16 | Interfaz responsive para celular | ✅ Hecho | PR #1; indicadores de carga en PR #6 |
| F1-17 | Pruebas unitarias de reglas de coeficientes, importación, residentes y reglamento | ✅ Hecho | Backend desde PR #1. Frontend en PR #12 (D-020): Vitest + Testing Library (`frontend/test/`): coeficientes, CSV, formatos, vigencia de relaciones, reglamento, personas de la unidad, importación y Mis unidades |

## Criterio de aceptación

El administrador importa unidades, ve la suma de coeficientes y asocia
propietarios que pueden entrar a la app. **Cumplido.**

## Pendientes para cerrar la fase

Ninguno. Fase cerrada el 2026-12-06 (F1-05 queda aplazado por D-014).
