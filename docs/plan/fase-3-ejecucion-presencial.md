# Fase 3 — Ejecución presencial (núcleo del MVP)

**Objetivo:** realizar una asamblea real de principio a fin en la sala.

- Estado: ✅ Completa
- Decisiones: [D-004](decisiones.md#d-004), [D-005](decisiones.md#d-005),
  [D-006](decisiones.md#d-006), [D-007](decisiones.md#d-007),
  [D-029](decisiones.md#d-029), [D-030](decisiones.md#d-030),
  [D-031](decisiones.md#d-031), [D-032](decisiones.md#d-032),
  [D-033](decisiones.md#d-033), [D-034](decisiones.md#d-034),
  [D-035](decisiones.md#d-035)
- Depende de: Fase 2
- Volver al [plan](README.md)

## Requisitos

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| F3-01 | Mesa de registro: el operador escanea el QR personal y ve nombre, unidades, coeficiente y alertas; al confirmar, la persona queda "Registrada" | ✅ Hecho | D-004, D-030. Pantalla `/asambleas/[id]/mesa`: cámara con jsQR (sirve en iPhone), vista previa con alertas y registro; PR #30 |
| F3-02 | Check-in manual de respaldo por cédula o unidad, con constancia del operador | ✅ Hecho | D-007, D-030. Búsqueda por unidad, nombre o cédula del apoderado; quedan el método (manual) y el operador; PR #30 |
| F3-03 | Varios operadores de mesa a la vez, sin registros duplicados por unidad | ✅ Hecho | D-005, D-030. Índices únicos (asamblea, persona) y (asamblea, unidad): el segundo operador recibe `Desk.Conflict`; PR #30 |
| F3-04 | Quórum en vivo: coeficiente presente sobre el total, comparado con el umbral del reglamento | ✅ Hecho | D-031. `GET /assemblies/:id/quorum`; panel en «Conducir» y en la mesa; iniciar exige superar el umbral; PR #31 |
| F3-05 | Registro de salida (escaneo o "Me retiro") que resta del quórum | ✅ Hecho | D-031. Salida y regreso en la mesa, «Me retiro» desde el pase en el celular (D-032); bitácora `AssemblyAttendanceMoves`; PR #31 |
| F3-06 | Verificación con QR dinámico: se lanza al abrir cada votación, rota cada ~20 s, ventana de 2 min, una confirmación por persona desde el dispositivo del check-in | ✅ Hecho | D-005, D-032. Lanzada a mano desde «Conducir» (la tanda 5 la lanzará al abrir cada votación); QR `/verificar/<id>?c=` leído desde el pase o con la cámara; PR #32 |
| F3-07 | Estados del asistente: Habilitado → Registrado → Confirmado → Ausente; quien no confirma sale del quórum y no vota | ✅ Hecho | D-005, D-032. Presente, Ausente, Se retiró; ausente al cerrar sin confirmar, vuelve al confirmar o pasar por la mesa. Quien no confirma no vota (D-033, PR #33); PR #32 |
| F3-08 | Panel del moderador: abrir la asamblea, avanzar puntos, lanzar verificaciones, abrir y cerrar votaciones, suspender y reanudar | ✅ Hecho | Tanda 1: estados de la asamblea, avance de puntos y bitácora (D-029). Tanda 4: verificaciones de presencia (D-032). Tanda 5: abrir y cerrar votaciones (D-033). PR #29, PR #32, PR #33 |
| F3-09 | Votación ponderada por coeficiente (incluidos los poderes) o por unidad según el reglamento; resultado contra la mayoría requerida | ✅ Hecho | D-001, D-033. Varias preguntas por punto (la preparada y las que escribe el moderador); voto desde el pase en el celular, uno por persona por todas sus unidades; simple sobre lo presente, calificada sobre el padrón; peso por coeficiente o unidad según el reglamento; PR #33 |
| F3-10 | Votaciones bloqueadas mientras no haya quórum | ✅ Hecho | D-033. `Voting.NoQuorum` al abrir; «Abrir votación» deshabilitado con aviso; PR #33 |
| F3-11 | Pantalla para proyectar: quórum, punto actual, QR dinámico, avance de la votación y resultados | ✅ Hecho | `/asambleas/[id]/proyectar`, abierta con «Proyectar» desde Conducir; solo totales (D-033); probada con 10 celulares simulados; PR #35 |
| F3-12 | Tiempo real: SSE en el backend; consultas periódicas en el modo demo | ✅ Hecho | D-031, PR #31. Reemplazado por WebSocket `/api/live` en backend y demo (D-036, T-09) |
| F3-13 | Un solo dispositivo activo por unidad durante la asamblea | ✅ Hecho | D-032. Pase atado al primer celular tras el registro en mesa; la mesa lo libera; PR #32 |
| F3-14 | Historial de cada verificación: hora, quórum confirmado y presentes | ✅ Hecho | D-032. Historial en «Conducir» con confirmados, ausentes y quórum de cada una; PR #32 |

## Criterio de aceptación

Se puede hacer una asamblea de prueba con varios celulares: registro en
mesa, quórum en vivo, verificación, votación y resultados por coeficiente.

## Tandas

Cada tanda es un PR, en orden por dependencias (acordado el 2026-12-13):

1. F3-08 (base): conducir la asamblea. Transiciones del día del evento,
   estado de cada punto, corte del orden del día al terminar el primer
   punto (D-024) y roadmap al día. ✅ PR #29
2. F3-01 + F3-02 + F3-03: mesa de registro (QR personal, respaldo
   manual, varios operadores sin duplicar unidades). ✅ PR #30
3. F3-04 + F3-05 + F3-12: quórum en vivo, registro de salida y tiempo
   real (SSE; consultas periódicas de ~3 s en el modo demo). ✅ PR #31
4. F3-13 + F3-06 + F3-07 + F3-14: un dispositivo por asistente, QR
   dinámico, estados del asistente e historial de verificaciones.
   ✅ PR #32
5. F3-09 + F3-10: votación ponderada y bloqueo sin quórum; al abrir una
   votación se lanza la verificación (D-005). ✅ PR #33
6. F3-11: pantalla para proyectar y prueba completa con varios celulares.
   ✅ PR #35

## Preguntas resueltas

Respuestas acordadas con Dubian el 2026-12-13; se registran como
decisión cuando se construya su tanda:

- Dispositivo del check-in (tanda 4): después del registro en mesa, el
  primer celular que abre el pase o «Mis asambleas» de la persona queda
  atado a ella en esa asamblea. Otro celular ve «ya hay un dispositivo
  activo»; la mesa puede liberarlo si la persona cambia de teléfono.
- Apoderado sin cuenta (tanda 4): su pase `/asistencia/<token>`, atado
  al dispositivo, le sirve para confirmar presencia y votar en esa
  asamblea, sin crear cuenta.
- Base de las mayorías (tanda 5): la simple se aprueba con «Sí» por
  encima del 50 % del coeficiente presente y confirmado (art. 45); la
  calificada con «Sí» de al menos el 70 % del coeficiente total del
  padrón (art. 46). La abstención cuenta como presente y no suma al
  «Sí».
- Llegadas tarde y ausentes (tanda 4): registrarse en mesa durante la
  asamblea cuenta como confirmado hasta la siguiente verificación; quien
  quedó Ausente vuelve a contar si confirma en la siguiente o pasa de
  nuevo por la mesa.
- Voto (tanda 5): uno por persona y punto, sin cambio; se guarda nominal
  para el acta (Fase 4) y en pantalla solo se proyectan los totales.
- Sin quórum (tanda 1): la asamblea en registro solo se puede finalizar
  «sin quórum»; la reunión de segunda convocatoria (art. 41) queda para
  la Fase 5.

## Diseño

### Conducir la asamblea (F3-08, tanda 1)

- Permiso nuevo `/asambleas/conducir` (menú Asambleas) para el Webadmin,
  el Administrador y el Moderador.
- `POST /assemblies/:id/transition` con `{ status }`: Convocada → En
  registro (abrir registro), En registro → En curso (iniciar), En curso
  ⇄ Suspendida (suspender y reanudar) y En registro, En curso o
  Suspendida → Finalizada. Desde En registro, finalizar significa «sin
  quórum». La exigencia de quórum para iniciar llega con la tanda 3.
- El registro se puede abrir en cualquier momento después de convocar;
  si no es el día anunciado, la confirmación lo advierte.
- Cada punto tiene estado: Pendiente → En curso → Terminado, con su hora
  de inicio y de fin. Los puntos se tratan en orden: solo se inicia el
  primer punto pendiente, con la asamblea en curso y ningún otro punto
  en curso (`POST /assemblies/:id/agenda/:itemId/start` y `.../finish`).
- Al terminar el primer punto se guarda `agendaLockedAt` y el orden del
  día queda fijo (`Assembly.AgendaLocked`, D-024). Mientras tanto, el
  punto en curso no se edita, no se borra ni se mueve
  (`Assembly.AgendaItemStarted`) y los puntos habituales se agregan
  después de él.
- Suspender deja el punto en curso como estaba; al finalizar, el punto en
  curso se termina y los pendientes quedan sin tratar.
- Bitácora `AssemblyEvents`: cada cambio de estado y cada punto iniciado
  o terminado, con la hora y quién lo hizo (`GET
  /assemblies/:id/events`). Es la base del acta (Fase 4).
- Pantalla `/asambleas/[id]/conducir` («Conducir asamblea»): estado con
  la acción siguiente, puntos con su estado y botones para iniciar y
  terminar, y la bitácora. El detalle de la asamblea la enlaza.

### Mesa de registro (F3-01, F3-02, F3-03, tanda 2)

- Permiso nuevo `/asambleas/mesa` para el Webadmin, el Administrador y el
  Operador de mesa. La mesa trabaja con la asamblea en registro, en curso
  o suspendida (llegadas tarde).
- El operador escanea el QR con la cámara del celular (`jsqr`, sirve en
  Safari del iPhone). `POST /assemblies/:id/desk/preview` verifica el
  pase con `AttendeeQrService.verify` y muestra nombre, unidades propias
  y representadas (con `attendanceOf`), coeficiente y alertas; nada se
  guarda hasta confirmar con `POST /assemblies/:id/desk/attendees`.
- Respaldo manual (D-007): `GET /assemblies/:id/desk/search?q=` busca por
  unidad (`1-502` o `502`), nombre del propietario o cédula o nombre del
  apoderado. El registro queda con método «Manual» y el operador.
- Tablas `AssemblyAttendees` (una por persona: `user:<id>` o
  `doc:<cédula>`, método, operador y hora) y `AssemblyAttendeeUnits`
  (unidad del padrón, coeficiente y poder por el que llega). Índices
  únicos por asamblea y persona, y por asamblea y unidad: dos mesas a la
  vez no registran dos veces a la misma persona ni a la misma unidad
  (F3-03); la segunda recibe `Desk.Conflict`.
- Una unidad cuenta una sola vez: si un copropietario ya la registró, a
  quien llega después solo se le registran las unidades libres, con la
  alerta de quién tiene las demás.
- Alertas: ya registrado (hora y operador), unidades tomadas por otro,
  poderes pendientes que no cuentan, voto delegado y QR de otra asamblea
  o vencido.
- `GET /assemblies/:id/desk/attendees`: registrados (más reciente
  primero) con unidades, coeficiente presente y totales.
- Pantalla `/asambleas/[id]/mesa` («Mesa de registro»).

### Quórum en vivo, salida y tiempo real (F3-04, F3-05, F3-12, tanda 3)

- `GET /assemblies/:id/quorum` (permiso `/asambleas/acceso`): coeficiente
  presente sobre el total del padrón, umbral del reglamento, si hay
  quórum (estrictamente por encima), personas, unidades y quienes se
  retiraron, más una `version` que cambia con la asistencia, el estado o
  la bitácora.
- «Iniciar asamblea» exige quórum (`Assembly.NoQuorum`); en «Conducir» el
  botón queda deshabilitado con un aviso mientras no se alcance.
- Salida: al revisar a una persona registrada, la mesa ofrece «Registrar
  salida»; si ya salió, «Registrar regreso»
  (`POST /assemblies/:id/desk/attendees/:attendeeId/leave|return`). El
  asistente puede pulsar «Me retiro» en su pase (D-032,
  `POST /attendance/leave`). `AssemblyAttendees.leftAt` marca
  a quien está fuera y `AssemblyAttendanceMoves` guarda cada movimiento.
- Tiempo real: `GET /assemblies/:id/live` (SSE) envía `ready`, `change` y
  `ping` cada 25 s. El hook `useAssemblyLive` escucha el flujo y, ante un
  cambio, vuelve a leer el quórum y refresca la página; en el modo demo,
  o si el flujo no responde en 5 s, consulta cada 3 s.
  Reemplazado el 2026-12-15 por el WebSocket `/api/live` (D-036).
- Panel «Quórum» en «Conducir asamblea» y en la mesa de registro.

### Verificación de presencia (F3-13, F3-06, F3-07, F3-14, tanda 4)

- Pase en el celular (público, el token es la llave):
  `POST /attendance/pass|confirm|leave` con `{ token, deviceKey, code? }`.
  La llave vive en `localStorage` (`lib/device-key.ts`); el servidor
  guarda su SHA-256 en `AssemblyAttendees.deviceHash` al primer uso tras
  el registro (`device` THIS, OTHER o NONE). La mesa lo libera con
  `POST /assemblies/:id/desk/attendees/:attendeeId/release-device`.
- Verificaciones: `GET|POST /assemblies/:id/verifications`,
  `GET .../verifications/current/code` y
  `POST .../verifications/:verificationId/close` (abrir, cerrar y el
  código exigen `/asambleas/conducir`; la lista, `/asambleas/acceso`).
  Código = HMAC-SHA256(secreto, franja de 20 s), 10 caracteres; vale el
  vigente y el anterior. El cierre por tiempo ocurre en la siguiente
  lectura.
- Al cerrar: ausentes = presentes registrados antes de abrir que no
  confirmaron (`AssemblyAttendees.absentSince`); se guarda el quórum
  resultante. Quórum y totales cuentan aparte `left` y `absent`.
- Pantallas: `PassPanel` en «Mis asambleas» y en `/asistencia/<token>`
  (estado, aviso de otro celular, «Confirmar presencia» con la cámara y
  «Me retiro»; consulta cada 4 s); `/verificar/<id>?c=` para la cámara
  del celular; `VerificationPanel` en «Conducir» (QR que rota, cuenta
  regresiva, confirmados, historial); la mesa marca «Ausente desde…» y
  ofrece «Liberar celular».

### Votación (F3-09, F3-10, tanda 5)

- `POST /assemblies/:id/agenda/:itemId/voting` y `.../voting/close`
  (permiso `/asambleas/conducir`). `GET /assemblies/:id/votings`
  (`/asambleas/acceso`) devuelve los totales solo de las cerradas; de la
  abierta, cuántos votaron.
- Opción múltiple (D-034): `vote.options` en el orden del día y
  `options` al abrir una pregunta nueva (2 a 10). El voto llega como
  `{ choice: 'OPTION', option }` o `ABSTAIN`; el resultado trae
  `options` (peso por opción) y `winner`. Migración
  `20261214181853_voting_options`.
- Sin quórum al cerrar (D-035): `result.noQuorum`, nada se aprueba.
  Migración `20261214181929_voting_no_quorum`.
- Un punto puede tener varias votaciones: su pregunta preparada (una sola
  vez) y preguntas nuevas que escribe quien conduce, cada una con su
  mayoría (`{ question, majority }` en el cuerpo de `.../voting`).
- `AssemblyVotings` (varias por punto, `planned` distingue la preparada;
  pregunta, mayoría y base copiadas al abrir, resultado al cerrar) y `AssemblyBallots` (una
  por persona: opción, coeficiente y unidades que pesó). Migración
  `20261214030358_assembly_votings`.
- El pase (`POST /attendance/pass`) trae `voting` con la opción ya
  votada o el motivo por el que aún no puede votar (`CONFIRM_FIRST`,
  `NOT_PRESENT`, `OTHER_DEVICE`, `ALREADY_VOTED`). El voto se emite con
  `POST /attendance/vote` `{ token, deviceKey, votingId, choice }`.
- Pantallas: `VoteCard` en el pase (Sí, No o Abstención, con
  confirmación); `VotingPanel` en «Conducir» (abrir la preparada,
  «Nueva pregunta» con `VotingQuestionDialog`, participación, cerrar y
  resultados con su base; las nuevas se marcan «pregunta nueva»).

### Proyección (F3-11, tanda 6)

- Página `/asambleas/[id]/proyectar` (permiso `/asambleas/conducir`, el
  mismo que lee el código del QR). «Proyectar» en Conducir la abre en
  otra ventana para el proyector; botón de pantalla completa.
- Usa los mismos datos que Conducir (asamblea, orden del día, quórum,
  verificaciones y votaciones) y se mantiene al día con
  `useAssemblyLive` (SSE, o consultas cada 3 s en el demo). Sin cambios
  de backend.
- Izquierda: quórum grande con la marca del umbral y el orden del día
  con el punto en curso. Centro: el QR de sala mientras hay
  verificación (`RoomQr` grande), la votación abierta con sus respuestas
  y cuántos votaron, o al cerrarla los totales por respuesta con la
  línea de la mayoría y el resultado (Aprobado, No aprobado, Sin
  decisión, Sin quórum). Nunca quién votó qué (D-033).
