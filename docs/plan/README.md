# Plan de requerimientos — Vivania

Plan maestro del producto: una plataforma multitenant para administrar
copropiedades (propiedad horizontal en Colombia, Ley 675 de 2001). El primer
módulo de negocio es el de **asambleas presenciales** con quórum por
coeficiente, control de presencia y votación desde el celular.

Este documento es la fuente de verdad de la planeación. Cada fase tiene su
propio archivo con los requisitos numerados; aquí se lleva el tablero de
avance.

- Última actualización: 2026-12-17
- Rama principal: `main`

## Cómo usar este plan

1. Cada requisito tiene un identificador `F<fase>-<número>` (por ejemplo
   `F2-04`). Úsalo en commits, PRs y conversaciones.
2. Al terminar trabajo que avance un requisito:
   - cambia su estado en el archivo de la fase y añade la evidencia (PR o
     commit);
   - actualiza el conteo de la fase en el tablero de abajo;
   - añade una línea a la [bitácora](#bitácora).
3. Una decisión nueva de alcance o de negocio va primero a
   [decisiones.md](decisiones.md) con su número `D-xxx`, y el requisito
   afectado la referencia.
4. Los requisitos no se borran: si se descartan o se aplazan quedan con el
   estado correspondiente y el motivo.
5. El diseño detallado de una fase (modelo, flujos, preguntas abiertas)
   vive en el mismo archivo de la fase, junto a sus requisitos. No se usa
   OpenSpec ni otra herramienta de especificación
   ([D-021](decisiones.md#d-021)).

### Estados

| Estado | Significado |
|---|---|
| ✅ Hecho | Implementado en backend, frontend y modo demo, y probado |
| 🟡 Parcial | Implementado en parte; la nota dice qué falta |
| 🔄 En curso | Se está construyendo |
| ⬜ Pendiente | Aún no empieza |
| ⏸️ Aplazado | Fuera del alcance actual por una decisión explícita |
| ❌ Descartado | No se hará; queda el motivo |

## Tablero de fases

| Fase | Objetivo | Estado | Requisitos |
|---|---|---|---|
| [0 — Base multitenant](fase-0-multitenant.md) | Todo funciona dentro de una copropiedad activa | ✅ Completa | 14 ✅ |
| [1 — Estructura de la copropiedad](fase-1-estructura-copropiedad.md) | Unidades, coeficientes, personas y reglamento | ✅ Completa | 16 ✅ · 1 ⏸️ |
| [2 — Preparación de la asamblea](fase-2-preparacion-asamblea.md) | Dejar una asamblea lista para el día del evento | ✅ Completa | 12 ✅ |
| [3 — Ejecución presencial (MVP)](fase-3-ejecucion-presencial.md) | Realizar una asamblea real en la sala | ✅ Completa | 14 ✅ |
| [4 — Cierre, acta y evidencia](fase-4-cierre-acta.md) | Documentar y poder defender la asamblea | ✅ Completa | 7 ✅ |
| [5 — Ampliaciones](fase-5-ampliaciones.md) | Funcionalidades posteriores al MVP | 🔄 En curso | 2 ✅ · 8 ⬜ |

Requisitos que aplican a todas las fases: [transversales.md](transversales.md).

## Marco del producto

| Tema | Definición | Decisión |
|---|---|---|
| Marco legal | Colombia, Ley 675 de 2001 | [D-001](decisiones.md#d-001) |
| Quórum y votos | Por coeficiente de copropiedad (configurable por copropiedad) | [D-001](decisiones.md#d-001) |
| Plataforma | Multitenant: muchas copropiedades en una instalación | [D-002](decisiones.md#d-002) |
| MVP de asambleas | Solo presencial; virtual o mixta después | [D-003](decisiones.md#d-003) |
| Control de presencia | Mesa de registro con QR personal + QR dinámico en la sala | [D-004](decisiones.md#d-004) |
| Voto asistido | Fuera del alcance | [D-006](decisiones.md#d-006) |
| Aplicación móvil | Web responsive e instalable como PWA; sin app nativa por ahora | [D-008](decisiones.md#d-008), [D-028](decisiones.md#d-028) |
| Acceso de residentes | Solo por membresía otorgada por la administración | [D-011](decisiones.md#d-011) |

## Próximos pasos

1. Fase 5: ampliaciones
   ([fase-5-ampliaciones.md](fase-5-ampliaciones.md)); tandas acordadas,
   sigue la tanda 2 (F5-01, planchas).

## Bitácora

| Fecha | Avance | Referencia |
|---|---|---|
| 2026-11-28 | Lluvia de ideas del módulo de asambleas y plan por fases; decisiones D-001 a D-009 | Conversación de planeación |
| 2026-11-29 | Fases 0 y 1: copropiedades multitenant, membresías, unidades, residentes, importación CSV y reglamento | PR #1 |
| 2026-11-30 | Estilo: 80 columnas y una operación por línea; regla `max-len` | `7fb13be` |
| 2026-11-30 | Modo demo: endpoints de usuarios, roles y permisos; gesto táctil para cargar más | PR #2 |
| 2026-11-30 | Permisos exigidos en consultas de usuarios y roles | PR #3 |
| 2026-12-01 | Modo demo: lecturas unificadas, seed ampliado y persistencia en Upstash Redis (D-010) | PR #4, PR #5 |
| 2026-12-02 | Indicadores de carga al filtrar, guardar y navegar | PR #6 |
| 2026-12-03 | Coeficientes sugeridos por área (art. 27) | PR #7 |
| 2026-12-04 | Coeficiente 0 como unidad pendiente (D-012) | PR #8 |
| 2026-12-04 | Acceso de residentes por membresía, sin rol por defecto; bloqueo de usuarios inactivos (D-011) | PR #9 |
| 2026-12-05 | Plan registrado en `docs/plan/` | Este documento |
| 2026-12-05 | F1-13 roles Operador de mesa y Moderador (D-018); F1-14 vista "Mis unidades" | PR #10 |
| 2026-12-06 | F0-10 inactivar y reactivar miembros; F1-08 fecha de fin e historial persona–unidad (D-019) | PR #11 |
| 2026-12-06 | F0-14 pruebas e2e del aislamiento contra Postgres; F1-17 pruebas del frontend con Vitest (D-020). Fases 0 y 1 cerradas | PR #12 |
| 2026-12-06 | Se retira OpenSpec: `docs/plan/` es la única fuente de requisitos y seguimiento (D-021) | PR #13 |
| 2026-12-07 | F2-01 y F2-02: crear la asamblea en borrador, editarla y convocarla; estados y transiciones (D-022) | PR #15 |
| 2026-12-07 | Pantalla de asambleas: skeletons en lugar del indicador de carga (prueba antes de llevarlos a las demás pantallas) | PR #17 |
| 2026-12-08 | Diálogos: el contenido ya no desborda el ancho en celular (miembros de la copropiedad) | PR #18 |
| 2026-12-08 | Roles: lista responsive con columna de alcance y sin la fecha de actualización; roles renombrados a Webadmin y Administrador (D-023) | PR #19 |
| 2026-12-08 | F2-03, F2-04 y F2-05: orden del día con votación por punto (simple o calificada) y puntos habituales; página de detalle de la asamblea (D-024) | PR #20 |
| 2026-12-09 | F2-06 y F2-09: convocar con antelación del reglamento, padrón congelado y constancia de cada correo (D-025) | PR #21 |
| 2026-12-10 | F2-02: roadmap de estados en el detalle de la asamblea (pasos completados, actual y pendientes, con el siguiente paso) | PR #22 |
| 2026-12-10 | F2-07 y F2-08: documentos previos de la asamblea y poderes con aprobación y límite del reglamento (D-026) | PR #23 |
| 2026-12-11 | F2-10 y F2-11: QR personal firmado por asamblea y vista «Mis asambleas» del propietario y del apoderado (D-027) | PR #27 |
| 2026-12-12 | F2-12: PWA instalable (manifest, íconos, service worker sin datos privados, página sin conexión, pase QR sin señal); cierra la Fase 2 (D-028) | PR #28 |
| 2026-12-13 | Tandas de la Fase 3 acordadas; F3-08 (base): conducir la asamblea, avance de puntos en orden, orden del día fijo al terminar el primer punto y bitácora (D-029) | PR #29 |
| 2026-12-13 | F3-01, F3-02, F3-03: mesa de registro con QR personal (cámara del celular), registro manual de respaldo con constancia y varios operadores sin duplicar unidades (D-030) | PR #30 |
| 2026-12-13 | F3-04, F3-05, F3-12: quórum en vivo (iniciar exige superarlo), salida y regreso en la mesa o «Me retiro», y avisos en tiempo real por SSE (D-031) | PR #31 |
| 2026-12-14 | F3-09, F3-10: votación desde el celular con verificación al abrir, voto único por todas las unidades, mayoría simple sobre lo presente y calificada sobre el padrón, sin votación sin quórum; varias preguntas por punto (la preparada y las que escribe el moderador); cierra F3-08 (D-033) | PR #33 |
| 2026-12-14 | F3-13, F3-06, F3-07, F3-14: pase atado a un celular, verificación de presencia con QR de sala que rota, ausentes fuera del quórum e historial de verificaciones (D-032) | PR #32 |
| 2026-12-14 | F3-09: preguntas de opción múltiple con una respuesta (gana la opción que alcanza la mayoría) y votación cerrada sin quórum queda sin efecto (D-034, D-035) | PR #34 |
| 2026-12-14 | F3-11: pantalla para proyectar en la sala (quórum, orden del día, QR de verificación, votación abierta y resultados por respuesta); con esto la Fase 3 queda completa | PR #35 |
| 2026-12-15 | Corrección: la sesión ya no se cierra cuando renovar el token falla por la red o el servidor (celular que vuelve de reposo); solo un token de refresco rechazado (401) lleva al login | PR #36 |
| 2026-12-15 | T-09: tiempo real por WebSocket en pases, Conducir, mesa y proyectar, en el backend y en el demo de Vercel; avisos por tema y consultas solo como respaldo (D-036) | PR #37 |
| 2026-12-15 | T-10: vista simple o detallada en «Conducir» (iconos y números en lugar de explicaciones, recordada en cada dispositivo) y «Terminar punto» también en Votaciones (D-037) | PR #38 |
| 2026-12-16 | F3-09: una votación no aprobada o sin decisión explica qué mayoría necesitaba y cuánto obtuvo, en Conducir (vista simple y detallada) y en Proyectar | PR #39 |
| 2026-12-16 | T-03, T-10: Conducir y el detalle de la asamblea a todo el ancho (Conducir en dos columnas en pantallas anchas), botones grandes con icono para editar, convocar, conducir, mesa, cámara y acciones del día, y letra 1 px más grande en toda la app | PR #40 |
| 2026-12-16 | F3-09: el motivo de una votación no aprobada se acorta a lo que necesitaba (p. ej. «Sí» necesitaba al menos 70 %), pedido por Dubian | PR #41 |
| 2026-12-16 | T-11: Administración > Apariencia para elegir el tema de color de toda la plataforma; tema nuevo «Naranja» con fondos en gris claro, en modo claro y oscuro (D-038) | PR #42 |
| 2026-12-16 | T-11: «Apariencia» pasa al menú de usuario para todas las personas (tema guardado por dispositivo), avisos emergentes con los grises plomo del tema y último ítem del breadcrumb en color primary (D-038 revisada) | PR #43 |
| 2026-12-16 | Skeletons de carga en Mis asambleas (lista y detalle), Mis unidades y Reglamento, con el mismo patrón de /asambleas (loading.tsx), pedido por Dubian | PR #45 |
| 2026-12-17 | Tandas de la Fase 4 acordadas; F4-04: registro de auditoría de mesa, verificaciones y votos, encadenado por hash y de solo agregar, con pantalla «Auditoría» (D-039) | PR #47 |
| 2026-12-17 | F4-01 + F4-07: acta en PDF generada en el servidor, con quórum de constitución, asistentes, votaciones y continuidad del quórum; botón «Acta» al finalizar (D-040) | PR #48 |
| 2026-12-17 | F4-02 + F4-03: firmantes y resúmenes del acta, aprobación en «Mis asambleas» o con acta firmada, PDF congelado con huella y publicado a los propietarios (D-041) | PR #51 |
| 2026-12-18 | F4-06: exportación a Excel de asistencia, entradas y salidas, verificaciones, orden del día y votaciones, desde los mismos datos del acta (D-042) | PR #52 |
| 2026-12-18 | F4-05: segunda convocatoria automática al finalizar sin quórum, tercer día hábil a las 8:00 p. m., decide con dos o más propietarios (D-043). Fase 4 completa | PR #53 |
| 2026-12-18 | F5-02 + F5-03: votación secreta opcional (solo se guarda quién votó) y proposiciones registradas durante la sesión, votables y en el acta (D-044) | PR #PRNUM |
| 2026-12-17 | T-03: las acciones de la asamblea (editar, convocar, conducir, mesa, acta, auditoría) se agrupan en un botón principal con la acción sugerida según el estado y los permisos, más un menú desplegable con el resto, en el detalle y en la lista, pedido por Dubian | PR #49 |
| 2026-12-17 | T-03: en «Convocada» el botón principal de la asamblea dice «Abrir registro» (lleva a Conducir), pedido por Dubian | PR #50 |
