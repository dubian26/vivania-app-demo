# Registro de decisiones

Decisiones de alcance, negocio y arquitectura que guían el plan. Cada una
tiene un número fijo; si una decisión cambia, no se borra: se marca como
reemplazada y se añade la nueva.

Volver al [plan](README.md).

## D-001

**Marco legal: Colombia, Ley 675 de 2001** · 2026-11-28 · Vigente

- Quórum general: más de la mitad de los coeficientes (art. 45),
  configurable por copropiedad.
- Mayoría calificada del 70 % para las decisiones del art. 46.
- Votos ponderados por coeficiente de copropiedad; la base de votación
  (coeficiente o una unidad un voto) es configurable porque la sentencia
  C-522 de 2002 afecta a las copropiedades residenciales.
- Continuidad del quórum (art. 42) y segunda convocatoria (art. 41) se
  contemplan en las Fases 3 y 4.

Requisitos: F1-11, F3-04, F3-09, F4-05.

## D-002

**Plataforma multitenant** · 2026-11-28 · Vigente

- Una sola base de datos con columna `condominiumId` en las tablas del
  negocio; los repositorios filtran siempre por la copropiedad activa.
- La copropiedad activa viaja en el token y el backend la revalida en cada
  petición contra la membresía vigente.
- Dos alcances de rol: de plataforma (equipo de Vivania) y de copropiedad
  (otorgados por membresía).

Requisitos: toda la Fase 0.

## D-003

**MVP de asambleas solo presencial** · 2026-11-28 · Vigente

La modalidad mixta o virtual se evalúa después del MVP.

Requisitos: F5-08.

## D-004

**Control de presencia combinado** · 2026-11-28 · Vigente

- Entrada: un operador de mesa escanea el QR personal del asistente (no un
  QR fijo en la puerta, que se puede fotografiar y reenviar).
- Durante la reunión: QR dinámico proyectado en la sala que el asistente
  escanea desde su celular para reconfirmar presencia.
- Salida: registro de retiro (escaneo o botón "Me retiro").

Requisitos: F2-10, F3-01 a F3-03, F3-05, F3-06.

## D-005

**Parámetros de la verificación de presencia** · 2026-11-28 · Vigente

Adoptados con las recomendaciones de la planeación:

- La verificación se lanza automáticamente al abrir cada votación.
- El QR rota cada ~20 segundos; cada verificación queda abierta 2 minutos.
- Quien no confirma pasa a "Ausente": sale del quórum y no vota hasta la
  siguiente verificación.
- Una confirmación por persona y verificación, solo desde el dispositivo con
  el que hizo check-in.
- Puede haber varios operadores de mesa a la vez.

Requisitos: F3-06, F3-07.

## D-006

**Voto asistido fuera del alcance** · 2026-11-28 · Vigente

Cada asistente vota desde su propio celular con la app y su sesión. No hay
operador que vote en nombre de otro.

## D-007

**Check-in manual solo como respaldo** · 2026-11-28 · Vigente

La búsqueda por cédula o unidad en la mesa existe para quien tiene la app
pero no le carga el QR personal. Queda registrado quién lo hizo.

Requisitos: F3-02.

## D-008

**Web responsive, sin app nativa por ahora** · 2026-11-28 · Vigente

Toda la interfaz debe funcionar en celular. La instalación como PWA (cámara
para leer QR, notificaciones) se aborda en la Fase 2; no se publicará en
tiendas en el MVP.

Requisitos: F2-12, T-03.

## D-009

**Fase 0 antes de la Fase 1** · 2026-11-28 · Vigente

Unidades y reglamento dependen de la copropiedad activa; se construyó
primero la base multitenant para no rehacer la seguridad después.

## D-010

**Persistencia del modo demo** · 2026-11-28, actualizada 2026-12-01 ·
Vigente (reemplaza la versión inicial)

- 2026-11-28: estado en memoria, aceptando reinicios en Vercel.
- 2026-12-01: en Vercel hay varias instancias simultáneas y la memoria no
  puede ser consistente; el estado del modo demo se guarda en Upstash Redis.
  En local, sin variables de Redis, sigue en memoria.

Requisitos: T-02.

## D-011

**Acceso de residentes solo por membresía** · 2026-12-04 · Vigente

- No existe rol de plataforma por defecto (se eliminó "Cliente"); solo el
  equipo de Vivania tiene rol de plataforma.
- Propietarios y residentes obtienen acceso únicamente con una membresía
  otorgada por la administración (miembros o personas de la unidad).
- El registro libre está permitido, pero la cuenta queda pendiente hasta
  que la administración vincule el correo.
- Un usuario inactivo no puede iniciar sesión ni conservar una sesión.
- Una futura solicitud de ingreso por código debe terminar en una membresía
  aprobada por un administrador (no se construye por ahora).

Requisitos: F0-12, F0-13, F1-07.

## D-012

**Coeficientes: sugerencia por área y valor 0 pendiente** · 2026-12-03 ·
Vigente

- El coeficiente puede sugerirse según el área privada (art. 27), por
  unidad o recalculando toda la copropiedad; el redondeo por mayor residuo
  deja la suma en 100 % exacto.
- Una unidad activa puede quedar en 0 % mientras se registran las demás; el
  resumen la marca como pendiente.

Requisitos: F1-02, F1-03.

## D-013

**Bajas lógicas** · 2026-11-28 · Vigente

Copropiedades y unidades se inactivan en lugar de borrarse, para conservar
historial y evidencia. Se reactivan desde la edición.

## D-014

**Importación de unidades por CSV** · 2026-11-28 · Vigente

Se acepta CSV guardado desde Excel (punto y coma y coma decimal). La lectura
directa de `.xlsx` queda aplazada para no añadir dependencias.

Requisitos: F1-04, F1-05.

## D-015

**Valores por defecto del reglamento** · 2026-11-28 · Vigente

Quórum 50 % (se exige superarlo), mayoría calificada 70 %, poderes sin
límite y morosos con derecho a voto. Restringir el voto a morosos muestra
una advertencia jurídica.

Requisitos: F1-11.

## D-016

**Validación "tenant first"** · 2026-11-28 · Vigente

En los casos de uso de una copropiedad, primero se exige la copropiedad
activa y después el permiso, porque los permisos dependen del rol de la
membresía.

Requisitos: T-01.

## D-017

**Convenciones de código** · 2026-11-30 · Vigente

Líneas de máximo 80 columnas, una operación por línea y clases de Tailwind
largas divididas con `cn()`. Detalle en `AGENTS.md`.

Requisitos: T-06.

## D-018

**Roles de asamblea y derecho de voto** · 2026-12-05 · Vigente

- "Operador de mesa" y "Moderador" son roles de copropiedad: se otorgan con
  la membresía, igual que Propietario o Residente. Cada persona tiene un
  solo rol por copropiedad.
- El derecho de voto y el coeficiente salen de la relación persona–unidad
  (propietario), no del rol. Un propietario que hace de operador o
  moderador conserva sus unidades y su voto.
- Vincular a una unidad a alguien que ya es miembro no cambia su rol.
- Por ahora ambos roles consultan las unidades (solo lectura) y el
  Moderador también lee el reglamento. Los permisos propios de la asamblea
  (mesa de registro, panel del moderador) se añaden en las Fases 2 y 3.
- "Mis unidades" se otorga a todos los roles de copropiedad: muestra las
  unidades vinculadas a la persona, sea cual sea su rol.

Requisitos: F1-13, F1-14.

## D-019

**Historial persona–unidad e inactivación de miembros** · 2026-12-06 · Vigente

- Una relación con una unidad no se borra: se finaliza con una fecha de fin
  (venta, fin de arriendo) y queda en el historial de la unidad (D-013).
- La fecha de fin puede ser futura (fin de arriendo programado). La relación
  sigue vigente hasta ese día inclusive; solo las vigentes cuentan para la
  tabla de unidades, la búsqueda por persona y "Mis unidades".
- La fecha de fin no puede ser anterior a la de inicio, y una relación ya
  terminada no se vuelve a finalizar.
- La misma persona puede volver a vincularse a la unidad (por ejemplo, de
  arrendatario a propietario): se crea una relación nueva. Solo se impide
  tener dos relaciones vigentes con la misma unidad.
- Finalizar una relación no toca la membresía: la persona puede tener otras
  unidades o un rol de asamblea. Si ya no debe entrar, se inactiva como
  miembro.
- Un miembro inactivo conserva su rol y sus relaciones con unidades, pero no
  puede entrar a esa copropiedad y su sesión termina en la siguiente
  petición (D-011). Se reactiva desde el mismo diálogo de miembros.
- Vincular de nuevo a una unidad a un miembro inactivo lo reactiva (la
  administración le está dando acceso otra vez).

Requisitos: F0-10, F1-08.

## D-020

**Pruebas automáticas: e2e contra Postgres y Vitest en el frontend** · 2026-12-06 · Vigente

- Las pruebas e2e del backend (`pnpm test:e2e`) corren contra la API real
  (`AppModule` completo) y un Postgres con las migraciones aplicadas
  (`DATABASE_URL`). No se simula ningún repositorio: el aislamiento entre
  copropiedades se prueba donde ocurre.
- Cada suite crea sus propios datos (copropiedades, usuarios, membresías y
  unidades con un sufijo único) y los borra al terminar. El seed no se
  toca, así que se pueden correr sobre la base de desarrollo.
- Los errores de dominio y de permisos responden 422 con su código
  (`Unit.NotExists`, `Auth.NoAutorizado`, `Condominium.AccessDenied`...);
  las pruebas verifican el código y que los datos de la otra copropiedad
  sigan iguales en la base.
- El frontend usa Vitest con Testing Library sobre jsdom (`pnpm test`).
  Son dependencias solo de desarrollo: no cambian lo que se despliega
  (D-014 aplica a dependencias de ejecución).
- Se prueban las funciones puras (`lib/`), los componentes con su
  comportamiento visible (los repositorios se simulan) y el emulador del
  modo demo, que debe mantener el mismo aislamiento que la API.
- Los flujos completos en navegador (Playwright) quedan para cuando haya
  integración continua (T-05).

Requisitos: F0-14, F1-17, T-05.

## D-021

**`docs/plan/` es la única fuente de requisitos; sin OpenSpec** · 2026-12-06 · Vigente

- Requisitos, diseño detallado, decisiones y seguimiento viven solo en
  `docs/plan/`: el tablero y la bitácora en `README.md`, los requisitos y
  el diseño de cada fase en su archivo, las decisiones aquí y los
  requisitos comunes en `transversales.md`.
- Se retiran la carpeta `openspec/` y las skills `openspec-*` de
  `.agents/skills/`. Tener dos lugares para lo mismo generaba confusión
  sobre cuál era la fuente de verdad.
- Lo que había en `openspec/` eran las especificaciones de los endpoints
  de usuarios de la plantilla inicial (listar, consultar, actualizar
  usuario y perfil). Ya estaban implementados y cubiertos por el código,
  así que no había nada pendiente que migrar. Quedan en el historial de
  git si se necesitan.
- Cuando una fase empiece a construirse, su diseño (modelo de datos,
  flujos, preguntas abiertas) se escribe en el archivo de la fase, junto a
  los requisitos que lo motivan.

Requisitos: todas las fases.

## D-022

**Asamblea: borrador, estados y hora de Colombia** · 2026-12-07 · Vigente

- La asamblea se crea en **Borrador** con tipo (ordinaria o
  extraordinaria), modalidad presencial (única en el MVP, D-003), fecha,
  hora y lugar. Mientras está en borrador se edita libremente.
- Al **convocarla** queda fija: la fecha, la hora y el lugar anunciados no
  se cambian. Si hay que moverla, se hará con una nueva convocatoria
  (por definir cuando llegue el envío por correo, F2-06).
- La fecha y hora deben ser futuras al crear, editar y convocar.
- Estados y transiciones permitidas:
  Borrador → Convocada → En registro → En curso ⇄ Suspendida →
  Finalizada. Además, En registro → Finalizada (la reunión no alcanzó el
  quórum) y Suspendida → Finalizada (no se reanuda). Finalizada no cambia.
- En la Fase 2 solo se usa Borrador → Convocada (`POST
  /assemblies/:id/convene`). Las transiciones del día del evento las
  conducen el Moderador y la administración en la Fase 3, con sus propios
  permisos.
- Todas las copropiedades están en Colombia (UTC-5, sin horario de
  verano): la fecha y la hora se escriben y se muestran en hora de
  Colombia, sin importar la zona del navegador, y se guardan como un
  instante (`timestamptz`).
- Permisos nuevos (menú Copropiedad > Asambleas): `acceso`, `nuevo`,
  `editar` y `convocar` para el administrador de plataforma y el de la
  copropiedad. El Operador de mesa y el Moderador solo consultan. El
  propietario verá sus asambleas en su vista (F2-11).
- Aún no hay borrado ni anulación de asambleas.

Requisitos: F2-01, F2-02.

## D-023

**Nombres de los roles de administrador: Webadmin y Administrador** · 2026-12-08 · Vigente

- El rol global de la plataforma (antes «Administrador») se llama
  **Webadmin**.
- El administrador de una copropiedad (antes «Administrador de
  copropiedad», id fijo `a0000000-...0003`) se llama **Administrador**,
  como lo nombra la Ley 675.
- Se renombran con la migración `20261208120000_rename_admin_roles`. Las
  migraciones nuevas no deben buscar roles por nombre: usan el id fijo o el
  alcance (`scope`).
- En la lista de roles el alcance (Plataforma / Copropiedad) va en su propia
  columna.

Requisitos: F0 (roles y permisos).

## D-024

**Orden del día: editable hasta que termine el primer punto** · 2026-12-08 · Vigente

- El orden del día se arma en borrador y sigue editable después de
  convocar: al iniciar la asamblea, esta puede decidir agregar, quitar o
  reordenar puntos. Se permite hasta que termine el primer punto (pedido de
  Dubian, 2026-12-08). La fecha, la hora y el lugar sí quedan fijos al
  convocar (D-022).
- Mientras los puntos no tengan estado (llegan en la Fase 3), solo una
  asamblea finalizada bloquea el orden del día; la Fase 3 añade el bloqueo
  al cerrar el primer punto. Error: `Assembly.AgendaLocked`.
- Un punto se elimina de verdad (antes de terminar el primer punto no hay
  votos) y los demás se renumeran. El orden se guarda completo: el cliente manda todos
  los puntos en su nuevo orden.
- Un punto se vota si tiene pregunta y mayoría. Las opciones son fijas en
  el MVP (Sí, No, Abstención); opciones editables quedan para después.
- La mayoría es simple o calificada. El porcentaje de la calificada no se
  copia en el punto: se lee del reglamento (F1-11) y se aplica al votar
  (Fase 3).
- Los puntos habituales (verificación del quórum, aprobación del orden del
  día, presidente y secretario, comisión verificadora del acta) se agregan
  al inicio con un botón y se omiten los que ya están, comparando el
  título sin tildes ni mayúsculas. El quórum no se vota; los demás, por
  mayoría simple.
- Máximo 50 puntos por asamblea.

Requisitos: F2-03, F2-04, F2-05.

## D-025

**Convocar: antelación, padrón congelado y constancia por correo** · 2026-12-09 · Vigente

- Antelación en el reglamento: la ordinaria exige al menos 15 días
  calendario (Ley 675, art. 39) y la extraordinaria un valor configurable;
  ambas 15 por defecto. Los días se cuentan en el calendario de Colombia
  y no se deja convocar por debajo del mínimo.
- Al convocar se congela el padrón: una copia de cada unidad activa (tipo,
  torre, número, coeficiente) y de sus propietarios vigentes (D-018).
  Cambios posteriores en unidades o personas no alteran la asamblea. Las
  unidades sin propietario quedan en el padrón y cuentan en el
  coeficiente total, pero nadie vota por ellas (salvo poder, tanda 4).
- No se convoca con unidades de coeficiente pendiente (0 %, D-012).
- La convocatoria va por correo a cada propietario, una vez aunque tenga
  varias unidades. Se envía después de confirmar la convocatoria: un
  correo que falla no la deshace. Cada envío deja constancia (enviado o
  fallido, motivo, id del proveedor, intentos y hora) y los fallidos se
  pueden reenviar mientras la asamblea está convocada.
- La lista de constancias muestra correos, así que exige el permiso
  `convocar`; el padrón se consulta con `acceso`.
- Morosos: la copropiedad aún no registra la cartera; cuando exista, el
  padrón marcará la unidad según `delinquentCanVote`.

Requisitos: F2-06, F2-09.

## D-026

**Documentos previos y poderes** · 2026-12-10 · Vigente

- Archivos en almacenamiento privado detrás de una interfaz: Vercel Blob
  en producción y disco local en desarrollo. Solo PDF, JPG o PNG de hasta
  10 MB; el tipo se comprueba por el contenido, no por el nombre. Se
  descargan a través de la API, que valida la copropiedad y el permiso.
- Los archivos se suben por partes de 1 MB con el componente
  `FileUpload` (pausar, reanudar, progreso), a la tabla `Uploads`. La
  carga completa devuelve una llave que el documento o el poder consumen
  una sola vez; el servidor valida orden, tamaño y tipo en cada parte.
  Así el modo demo en Vercel también acepta 10 MB.
- Documentos de la asamblea: los adjunta y borra quien tiene `editar`
  mientras la asamblea no ha finalizado (máximo 20); los consulta quien
  tiene `acceso`. La convocatoria por correo lista sus títulos y remite a
  Vivania para consultarlos.
- Poderes: los otorga un propietario del padrón congelado (D-025) a
  cualquier persona, identificada con nombre, cédula y correo; no a sí
  mismo. Lo registra el propietario desde la app o la administración con
  el documento firmado. Un propietario tiene a lo sumo un poder pendiente
  o aprobado por asamblea; puede revocarlo y otorgar otro.
- Todo poder empieza pendiente; la administración lo aprueba o lo
  rechaza con motivo. El límite `maxProxiesPerPerson` del reglamento se
  aplica al aprobar, contando los poderes aprobados del mismo apoderado
  (mismo correo o cédula). Sin límite si el reglamento no lo fija.
- Los poderes se registran y revisan mientras la asamblea está convocada
  o en registro. El poder escaneado muestra datos personales: verlo exige
  `editar`.

Requisitos: F2-07, F2-08.

## D-027

**QR personal y vista del propietario** · 2026-12-11 · Vigente

- Cada persona tiene un QR por asamblea, firmado por el servidor. Está
  habilitada si es propietaria del padrón congelado (D-025) y no delegó
  con un poder aprobado, o si es apoderada con al menos un poder
  aprobado. Quien delegó no tiene QR: lo tiene su apoderado.
- El QR es un JWT con su propia llave (`QR_SECRET`; si falta, se deriva
  de `JWT_SECRET` con HMAC), audiencia `vivania:assembly-qr`, la
  asamblea (`asm`) y la persona (`user:<id>` o `doc:<cédula>` si el
  apoderado no tiene cuenta). Vence 7 días después de la fecha de la
  asamblea. Un token de sesión nunca vale como QR ni al revés.
- El QR se muestra mientras la asamblea está convocada, en registro, en
  curso o suspendida; al finalizar ya no se muestra.
- Al aprobar un poder, el apoderado recibe un correo con el enlace
  público `/asistencia/<token>`, que dibuja su QR sin iniciar sesión
  (sirve a quien no tiene cuenta en Vivania). Si el correo falla, la
  aprobación se mantiene.
- «Mis asambleas» (permiso `/mis-asambleas/acceso`, para todo rol de
  copropiedad y el Webadmin): lista las asambleas convocadas en las que
  la persona es propietaria o apoderada, y el detalle muestra su QR, sus
  unidades con el coeficiente total, el poder que otorgó (otorgar o
  revocar mientras se reciben poderes), los poderes que recibió, el
  orden del día y los documentos para descargar. Quien no participa
  recibe `Assembly.NotExists`.

Requisitos: F2-10, F2-11.

## D-028

**PWA instalable, sin datos privados en caché** · 2026-12-12 · Vigente

- Vivania se instala como aplicación desde el navegador (manifest de
  Next.js en `app/manifest.ts`, íconos normales y «maskable», ícono de
  inicio para iPhone). Abre en `/dashboard` a pantalla completa; sin
  sesión el layout protegido lleva a `/login`.
- El service worker (`public/sw.js`) guarda solo archivos públicos: los
  de `/_next/static` (llevan hash), los íconos y la página
  `/offline.html`. Las páginas con sesión y las respuestas de `/api` y
  `/mock-api` nunca se guardan, porque son datos privados y el celular
  puede ser compartido. Sin conexión, una página muestra «Sin conexión».
- Excepción: el pase público `/asistencia/<token>` (D-027) se guarda en
  el celular al abrirlo, para mostrar el QR en la entrada aunque no haya
  señal. El token ya está en el enlace del correo.
- Instalar: en Chrome, Edge y Android se usa el aviso nativo del
  navegador; en iPhone y iPad se muestran los pasos de Safari
  (Compartir → Agregar a inicio). Entradas: «Instalar aplicación» en el
  menú del usuario y una invitación que se puede cerrar en «Mis
  asambleas». Ya instalada, no se ofrece.
- Las notificaciones push quedan para F5-05; la cámara para leer QR
  llega con la mesa de registro (Fase 3) y no requiere la instalación.

Requisitos: F2-12.

## D-029

**Conducir la asamblea: estados del día y avance de puntos** · 2026-12-13 · Vigente

- Tandas de la Fase 3 y respuestas a sus preguntas abiertas acordadas
  con Dubian (ver [fase 3](fase-3-ejecucion-presencial.md#preguntas-resueltas)).
- Permiso `/asambleas/conducir` para el Webadmin, el Administrador y el
  Moderador. Con él se abre el registro, se inicia, suspende, reanuda y
  finaliza la asamblea, y se avanzan los puntos.
- El registro se abre desde la convocatoria, sin esperar a la fecha:
  la pantalla advierte si no es el día anunciado.
- Una asamblea en registro que no alcanza el quórum solo se finaliza
  («sin quórum»); la segunda convocatoria (art. 41) queda para la
  Fase 5.
- Los puntos se tratan en orden, uno a la vez y con la asamblea en
  curso: Pendiente → En curso → Terminado. Suspender no cambia el punto
  en curso; finalizar lo termina y deja los pendientes sin tratar.
- El orden del día queda fijo al terminar el primer punto
  (`agendaLockedAt`, `Assembly.AgendaLocked`, completa D-024). Antes, el
  punto en curso no se edita, no se borra ni se mueve.
- Cada cambio queda en la bitácora de la asamblea con la hora y la
  persona, como evidencia para el acta (Fase 4).

Requisitos: F3-08.

## D-030

**Mesa de registro: QR, respaldo manual y varias mesas** · 2026-12-13 · Vigente

- Permiso `/asambleas/mesa` para el Webadmin, el Administrador y el
  Operador de mesa. Se registra con la asamblea en registro, en curso o
  suspendida.
- El operador escanea el QR personal (D-027); la mesa calcula con las
  mismas reglas de «Mis asambleas» qué unidades trae la persona (propias
  sin poder otorgado y las de los poderes aprobados que tiene) y pide
  confirmar antes de registrar.
- Una persona y una unidad se registran una sola vez por asamblea, lo
  garantiza la base de datos aunque trabajen varias mesas a la vez. Si
  un copropietario ya registró una unidad, quien llega después entra con
  las unidades que queden libres.
- El respaldo manual busca por unidad, nombre o cédula del apoderado y
  deja constancia del operador y del método.
- Los poderes pendientes no cuentan en la mesa: deben aprobarse antes.

Requisitos: F3-01, F3-02, F3-03.


## D-031

**Quórum en vivo, salida de la sala y tiempo real** · 2026-12-13 ·
Vigente (el tiempo real por SSE y consultas fue reemplazado por D-036)

- El quórum es el coeficiente de las unidades registradas en mesa que
  siguen en la sala, sobre el total del padrón congelado. Hay quórum
  solo si supera el porcentaje del reglamento (art. 45: «más de la
  mitad»); exactamente la mitad no alcanza.
- La asamblea solo pasa de «En registro» a «En curso» con quórum
  (`Assembly.NoQuorum`). Reanudar una suspendida no lo exige; la
  continuidad del quórum se controla con las verificaciones (tanda 4).
- Salida (F3-05): la mesa la registra al escanear el QR o buscar a la
  persona; el propietario con cuenta puede pulsar «Me retiro» en «Mis
  asambleas». Sus unidades dejan de contar, pero siguen a su nombre: si
  vuelve, la mesa registra el regreso. Cada salida y regreso queda en
  `AssemblyAttendanceMoves` con quién lo registró, para el acta.
- El apoderado sin cuenta sale por la mesa; el «Me retiro» en su pase
  llega cuando el pase quede atado al dispositivo (tanda 4).
- Tiempo real (F3-12): el backend publica eventos SSE en
  `/assemblies/:id/live` que solo avisan «cambió»; la pantalla vuelve a
  leer el quórum y refresca. Si el flujo no llega, o en el modo demo,
  consulta cada 3 s. El aviso vive en memoria: con varias instancias del
  backend hará falta un canal compartido (Redis).
- Demo: siete propietarios de Los Almendros tienen tres apartamentos más
  cada uno, para poder alcanzar el quórum.

Requisitos: F3-04, F3-05, F3-12.


## D-032

**Verificación de presencia y un dispositivo por asistente** · 2026-12-14 · Vigente

- Dispositivo (F3-13): el primer celular que abre el pase después del
  registro en mesa queda atado a la persona (el pase de «Mis asambleas»
  o el enlace `/asistencia/<token>` del apoderado sin cuenta). El
  navegador guarda una llave aleatoria y el servidor solo su hash. Otro
  celular ve «Tu pase está activo en otro celular» y no puede confirmar
  ni retirarse. La mesa puede «Liberar celular»; el siguiente que abra
  el pase queda activo.
- Verificación (F3-06, D-005): quien conduce pulsa «Verificar presencia»
  con la asamblea en curso; se proyecta un QR que cambia cada 20 s
  (HMAC de un secreto por verificación) durante 2 minutos. Se acepta el
  código vigente o el anterior. Una sola verificación abierta a la vez;
  se cierra al vencer, al pulsar «Cerrar verificación» o al suspender o
  finalizar. En esta tanda se lanza a mano; la tanda 5 la lanzará al
  abrir cada votación.
- El QR de sala es un enlace `/verificar/<asamblea>?c=<código>`: se puede
  leer con «Confirmar presencia» en el pase o con la cámara del celular,
  que confirma con el pase guardado en ese celular.
- Estados (F3-07): Presente, Ausente, Se retiró. Al cerrar, quien estaba
  presente, se registró antes de abrirla y no confirmó queda Ausente y
  deja de contar para el quórum. Quien se registra en mesa durante la
  verificación cuenta como confirmado. Un ausente vuelve a contar al
  confirmar en la siguiente verificación o al pasar por la mesa
  («Registrar regreso»).
- Historial (F3-14): cada verificación guarda hora, quién la abrió,
  confirmados, ausentes y el quórum resultante (`AssemblyVerifications`
  y `AssemblyVerificationConfirmations`), para el acta.
- «Me retiro» se hace solo desde el celular atado al pase
  (`POST /attendance/leave`); reemplaza el endpoint con sesión de
  D-031.

Requisitos: F3-06, F3-07, F3-13, F3-14.

## D-033

**Votación desde el celular y mayorías** · 2026-12-14 · Vigente

- Un punto puede tener varias votaciones, una tras otra. Su pregunta
  preparada se vota una sola vez (`Voting.AlreadyHeld`); además, quien
  conduce puede escribir preguntas nuevas según lo que surja en la
  discusión, cada una con su mayoría (simple o calificada). Quedan en la
  bitácora con quién y cuándo, y marcadas como nuevas (`planned`). En una
  asamblea extraordinaria se advierte que solo se decide lo convocado
  (art. 39). Decidido por Dubian el 2026-12-14.
- Quien conduce pulsa «Abrir votación» en el punto en curso. Si no hay quórum, la votación
  no abre (F3-10, `Voting.NoQuorum`). Solo puede haber una votación
  abierta a la vez.
- Al abrirla se lanza una verificación de presencia (D-005), o se usa la
  que ya esté abierta. Mientras esa verificación siga abierta, vota quien
  la confirmó o quien se registró en mesa después de abrirla. Cuando se
  cierra, quien no confirmó ya quedó Ausente y no vota.
- El voto se emite desde el pase en el celular atado (D-032),
  `POST /attendance/vote`. Hay uno por persona y votación, y cuenta por
  todas sus unidades, propias y de poderes. No se puede cambiar y se
  guarda nominal para el acta (`AssemblyBallots`).
- Mientras la votación está abierta, las pantallas solo muestran cuántos
  han votado. Los totales aparecen al cerrarla.
- Al cerrar, primero se cierra su verificación y luego se cuenta el
  resultado:
  - Simple: se aprueba si «Sí» supera la mitad del peso presente. El
    peso presente son quienes siguen en la sala al cerrar, más quienes
    votaron y salieron (art. 45).
  - Calificada: se aprueba si «Sí» llega al menos al porcentaje del
    reglamento sobre el total del padrón (art. 46).
  - La abstención cuenta como presente y no suma al «Sí».
  - El peso es el coeficiente o la unidad, según `votingBasis` del
    reglamento.
- No se puede terminar un punto con su votación abierta
  (`Voting.StillOpen`). Suspender o finalizar la asamblea cierra la
  votación abierta y la cuenta.
- La apertura y el cierre quedan en la bitácora (`VOTING_OPENED`,
  `VOTING_CLOSED`).
- Pendiente pedido por Dubian: cambiar las consultas periódicas (pase
  cada 4 s, quórum en el demo) por WebSockets para no saturar el
  servidor (T-09). El backend ya avisa los cambios por un único servicio
  (`AssemblyLiveService`), y ese canal es el que se cambiaría.

Requisitos: F3-08, F3-09, F3-10.

## D-034

**Preguntas de opción múltiple con una respuesta** · 2026-12-14 · Vigente

- Pedido de Dubian: además de Sí/No/Abstención, una pregunta puede
  tener entre 2 y 10 opciones que escribe quien la prepara (en el orden
  del día) o el moderador (pregunta nueva). No se repiten (sin
  distinguir mayúsculas) y cada una admite hasta 120 caracteres.
- Cada asistente marca una sola opción, o se abstiene; la abstención
  siempre está. El voto pesa igual que en Sí/No (coeficiente o unidad,
  por todas sus unidades) y no se cambia.
- Resultado (decidido por Dubian): gana la opción con más peso solo si
  alcanza la mayoría de la pregunta, la misma regla que el «Sí»
  (simple: más de la mitad de lo presente; calificada: al menos el % del
  reglamento sobre el padrón). Si ninguna la alcanza o hay empate
  arriba, queda «sin decisión» y el moderador puede abrir una segunda
  vuelta con una pregunta nueva (por ejemplo, las dos más votadas).
- Se guarda el peso de cada opción (`optionWeights`) y la ganadora
  (`winner`); el voto nominal guarda `choice = OPTION` y el índice
  (`option`). Una respuesta que no corresponde a la pregunta responde
  `Voting.InvalidChoice`.

Requisitos: F3-09.

## D-035

**Votación cerrada sin quórum: sin efecto** · 2026-12-14 · Vigente

- Decidido por Dubian. Al cerrar una votación, primero se cierra su
  verificación (quien no confirmó queda ausente) y luego se mide el
  quórum (D-031). Si ya no lo hay, el resultado se guarda marcado «sin
  quórum» (`noQuorum`), nada se aprueba ni gana ninguna opción, y la
  pantalla lo muestra con esa etiqueta.
- Los totales se conservan para el acta. Para decidir de nuevo, el
  moderador recupera el quórum (regresos en mesa) y abre una pregunta
  nueva.

Requisitos: F3-09, F3-10.

## D-036

**Tiempo real por WebSocket** · 2026-12-15 · Vigente

- Pedido por Dubian (T-09): durante una votación cientos de celulares
  consultaban el pase cada 4 s y las pantallas el quórum cada 3 s. Ahora
  cada pantalla y cada pase abre un WebSocket en `/api/live` y solo
  vuelve a leer cuando el servidor avisa que algo cambió. Reemplaza el
  SSE `/assemblies/:id/live` de D-031.
- Suscripción: una pantalla (Conducir, mesa, proyectar) se suscribe a la
  asamblea con su sesión (cookie httpOnly; mismo acceso que el quórum);
  un pase se suscribe con su QR firmado, sin sesión, como el apoderado
  sin cuenta. Si el servidor rechaza, el cliente no insiste.
- Los avisos llevan el tema (`assembly`, `attendance`, `presence`,
  `voting`, `ballot`) y nada privado. Las pantallas oyen todo; un pase
  solo el estado de la asamblea, las verificaciones, las votaciones y
  lo que toca a su propia asistencia o voto. Así un registro en mesa no
  hace que todos los celulares consulten.
- Respaldo: si el socket no abre, se cae o la plataforma no lo ofrece,
  se vuelve a consultar como antes (3 s pantallas, 4 s pase). Con el
  socket abierto queda una consulta de seguridad cada 30 s, y al volver a
  la página (celular que sale de reposo) se lee enseguida. Los pases
  esperan hasta 1,5 s al azar para no consultar todos a la vez.
- Backend: `LiveGateway` (librería `ws`) sobre el mismo servidor; Next
  reenvía `/api/live` como el resto de `/api`. El aviso sigue en memoria:
  con varias instancias del backend hará falta Redis pub/sub.
- Demo en Vercel: Vercel Functions ya mantienen WebSockets (Fluid
  Compute, `upgradeWebSocket` de `@vercel/functions`), así que no se
  usa un servicio externo. Los cambios viajan en una lista de Upstash
  guardada junto con cada foto de los datos; cada instancia con sockets
  abiertos la mira una vez por segundo (un `LLEN`). El socket se renueva
  solo cada ~5 min (límite de la función). En `next dev` no hay
  WebSocket y se consulta como antes.

Requisitos: F3-12, T-09.

## D-037

**Vista simple o detallada en «Conducir»** · 2026-12-15 · Vigente

- Pedido por Dubian (T-10): la pantalla de Conducir tiene mucho texto
  para algunos moderadores. Un interruptor «Simple / Detallada» junto a
  «Proyectar» cambia la pantalla; la elección queda en una cookie de ese
  dispositivo (un año), así que el servidor la pinta sin parpadeo.
- La vista detallada es la de siempre y es la inicial. La simple quita
  las explicaciones y deja iconos con números: quórum con personas,
  unidades, retiros y ausentes; votación abierta con el número de votos;
  resultados como totales por respuesta; verificaciones con confirmados
  y ausentes; estado de cada punto con un icono; bitácora plegada. Las
  explicaciones que hacen falta quedan en el texto del botón
  deshabilitado (por ejemplo «Se habilita cuando haya quórum»).
- «Terminar punto» también aparece en Votaciones: habilitado cuando el
  punto en curso no tiene votación abierta; con una abierta se ve
  deshabilitado con «Cierra la votación primero» (D-033).
- La mesa y la pantalla para proyectar no cambian.

Requisitos: F3-08, T-10.

## D-038

**Tema de color elegido por cada persona** · 2026-12-16 · Vigente (revisada el mismo día)

- Pedido por Dubian (T-11): elegir el color del tema entre temas
  predefinidos. Primero quedó en Administración > Apariencia, solo para
  el administrador de la plataforma (PR #42). Dubian lo revisó: la opción
  es para todas las personas y va en el menú de usuario (donde están «Mi
  cuenta» y el modo oscuro), no en la tuerca de Administración.
- Menú de usuario > «Apariencia» abre un diálogo con los temas (vista
  previa clara y oscura) y el modo claro u oscuro. La elección queda en
  una cookie de ese dispositivo (`vivania-theme`, un año), así que el
  servidor pinta `<html data-theme>` sin parpadeo, igual que la vista de
  Conducir (D-037).
- Sin elección, se usa el tema predeterminado de la plataforma:
  `PlatformSettings.theme` (una sola fila), leído con
  `GET /settings/theme` (público). Hoy es «Vivania» y no tiene pantalla
  para cambiarlo. El menú y los permisos `/apariencia/*` se retiraron
  (migración `20261216235000_appearance_per_person`).
- Temas: «Vivania» (verde, predeterminado) y «Naranja» (primario naranja
  con fondos en gris claro). El modo oscuro de ambos usa grises plomo
  (gris azulado medio) en lugar de casi negro; los avisos emergentes
  (snackbar) usan los mismos colores del tema.
- El último ítem del breadcrumb (el título de la opción abierta) va
  siempre en color primary.
- Los colores viven en `globals.css` y la lista en `frontend/lib/themes.ts`
  (igual en `backend/src/domain/setting/theme.ts`). Un tema nuevo se
  agrega en esos tres lugares.

Requisitos: T-11.

## D-039

**Registro de auditoría encadenado y de solo agregar** · 2026-12-17 · Vigente

- Tandas de la Fase 4 y respuestas a sus preguntas abiertas acordadas con
  Dubian (ver [fase 4](fase-4-cierre-acta.md#preguntas-resueltas)); la
  segunda convocatoria se queda en la Fase 4 (cambia lo dicho en D-029).
- Cada registro en mesa, vínculo o liberación de celular, salida,
  regreso, verificación, confirmación y voto, y cada paso de la bitácora
  del día, se guarda en `AssemblyAudit` con fecha y hora, quién lo hizo,
  la huella del celular del pase y el navegador.
- Los registros se encadenan con SHA-256: cambiar o borrar uno rompe la
  cadena desde ahí, y la pantalla lo muestra. La base de datos rechaza
  cambios y borrados (solo se van con su asamblea).
- Se guarda en la misma transacción que el hecho; sin uno no queda el
  otro.
- Solo lo ven quienes tienen `/asambleas/auditoria` (Webadmin y
  Administrador), porque el voto es nominal.
- No se guarda la IP: la huella del celular y el navegador bastan para
  identificar el dispositivo.

Requisitos: F4-04.

## D-040

**Acta en PDF generada en el servidor y regenerable hasta aprobarse** · 2026-12-17 · Vigente

- El acta se genera en el servidor con pdfkit (sin navegador ni servicio
  externo), en tamaño carta, desde los registros de la asamblea: padrón,
  mesa, salidas y regresos, orden del día, votaciones, verificaciones,
  suspensiones y bitácora de auditoría.
- Solo existe cuando la asamblea finalizó. Hasta que se apruebe (tanda 3)
  es un borrador: se vuelve a generar en cada descarga y lo dice en el
  encabezado.
- El quórum de constitución cuenta a quienes se registraron antes del
  inicio y no habían salido. La continuidad (art. 42) se deja con cada
  verificación cerrada, las suspensiones y cada salida y regreso.
- Cada página lleva el sello de la bitácora (F4-04): número de registros
  y hash del último, para comparar el acta con la auditoría.
- La descarga exige `/asambleas/acceso`; el acta no muestra votos
  nominales, solo totales.

Requisitos: F4-01, F4-07.

## D-041

**El acta se aprueba por sus firmantes y queda congelada con su huella** · 2026-12-17 · Vigente

- Después de finalizar, el administrador elige entre los asistentes al
  presidente, al secretario y hasta 5 miembros de la comisión
  verificadora, y escribe un resumen por punto y observaciones.
- Al enviarla a revisión, cada firmante con cuenta la aprueba desde «Mis
  asambleas». Cualquier cambio posterior borra las aprobaciones.
- Si algún firmante no tiene cuenta, el administrador sube el acta
  firmada en papel y con eso queda aprobada.
- Al aprobarse se genera el PDF final una sola vez, se guarda con su
  SHA-256 y no vuelve a cambiar; la bitácora (D-039) registra envío,
  cada aprobación y la huella.
- Publicación: correo a los propietarios del padrón y descarga en «Mis
  asambleas» para quienes participaron; sin enlace público (art. 47).
- Permiso nuevo `/asambleas/acta` para Webadmin y Administrador.

Requisitos: F4-02, F4-03.

## D-042

**El Excel de la asamblea sale de los mismos datos del acta** · 2026-12-18 · Vigente

- Archivo `.xlsx` real (exceljs), generado en el servidor al pedirlo,
  solo con la asamblea finalizada y con el permiso `/asambleas/acceso`.
- Usa los mismos datos que el acta (D-040), así las cifras de ambos
  coinciden; no se guarda ni se congela: el acta aprobada es el
  documento oficial.
- Una hoja por sección: resumen, asistencia por unidad, entradas y
  salidas, verificaciones, orden del día y votaciones.
- Fechas en hora de Colombia como fechas de Excel, para poder filtrar y
  ordenar. Solo totales por votación, sin votos nominales.

Requisitos: F4-06.

## D-043

**La segunda convocatoria se crea sola al finalizar sin quórum** · 2026-12-18 · Vigente

- Si el moderador finaliza desde el registro sin quórum, queda
  convocada una nueva reunión para el tercer día hábil siguiente a las
  8:00 p. m. (Ley 675, art. 41), con el mismo orden del día y padrón.
  Documentos y poderes no se copian.
- Días hábiles: sin domingos ni festivos de Colombia. El sábado es un
  ajuste del reglamento y por defecto cuenta como hábil (lo eligió
  Dubian).
- Quórum: dos o más propietarios presentes o representados. Las
  mayorías calificadas siguen exigiendo el porcentaje del reglamento.
- El aviso por correo cita el art. 41. Una segunda convocatoria sin
  quórum no genera una tercera.

Requisitos: F4-05.


## D-044

**Voto secreto opcional y proposiciones de la sesión** · 2026-12-18 · Vigente

- Cada votación es nominal (predeterminado) o secreta. La pregunta
  preparada lo dice en el orden del día; la que el moderador escribe en
  la sesión lo elige al abrirla.
- En una votación secreta el sistema guarda quién votó, para impedir el
  doble voto, pero no qué votó: la respuesta va aparte, sin persona ni
  hora. Ni la auditoría, ni el acta, ni el Excel, ni el pase del
  propietario la muestran; solo los totales. Lo eligió Dubian con el
  plan de tandas de la Fase 5.
- Las proposiciones y varios las registra el moderador en el punto que
  se está tratando, con quién las propuso. Se numeran por asamblea, no
  se borran y solo se retiran mientras no se hayan votado.
- Una proposición se vota con una pregunta que escribe el moderador
  (sugerida desde su título), con su mayoría, opciones y si es secreta.
  En una asamblea extraordinaria sigue el aviso del art. 39.
- El acta lista las proposiciones de cada punto y marca las votaciones
  secretas y las de una proposición; el Excel suma la columna «Voto» y
  la hoja «Proposiciones».

Requisitos: F5-02, F5-03.
