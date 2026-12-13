# Fase 2 — Preparación de la asamblea

**Objetivo:** dejar una asamblea lista para el día del evento.

- Estado: ✅ Completa
- Decisiones: [D-001](decisiones.md#d-001), [D-003](decisiones.md#d-003),
  [D-004](decisiones.md#d-004), [D-008](decisiones.md#d-008),
  [D-022](decisiones.md#d-022), [D-024](decisiones.md#d-024),
  [D-025](decisiones.md#d-025), [D-026](decisiones.md#d-026),
  [D-027](decisiones.md#d-027), [D-028](decisiones.md#d-028)
- Depende de: F1-13 (roles de Operador de mesa y Moderador) y F1-14 (vista
  del propietario), ambos hechos en PR #10
- Diseño detallado: en la sección [Diseño](#diseño) de este archivo (D-021)
- Volver al [plan](README.md)

## Requisitos

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| F2-01 | Crear asamblea: ordinaria o extraordinaria, modalidad presencial, fecha, hora y lugar | ✅ Hecho | PR #15 (D-022): se crea en borrador y se edita hasta convocarla; fecha y hora futuras, en hora de Colombia |
| F2-02 | Estados de la asamblea: Borrador → Convocada → En registro → En curso → Suspendida → Finalizada | ✅ Hecho | PR #15 (D-022): máquina de estados completa en el dominio; la API expone Borrador → Convocada. Las transiciones de ejecución se usan en la Fase 3. PR #22: roadmap de estados en el detalle |
| F2-03 | Orden del día: puntos ordenados, indicando cuáles se someten a votación | ✅ Hecho | PR #20 (D-024): puntos numerados que se agregan, editan, reordenan y eliminan en borrador y, ya convocada, hasta que termine el primer punto |
| F2-04 | Votación por punto: pregunta, opciones (SI / NO / Abstención en el MVP) y mayoría requerida (simple o calificada) | ✅ Hecho | PR #20 (D-024): la mayoría calificada muestra el porcentaje del reglamento (F1-11); se aplica al votar (Fase 3) |
| F2-05 | Plantilla de puntos habituales: verificación del quórum, aprobación del orden del día, elección de presidente y secretario, comisión verificadora del acta | ✅ Hecho | PR #20 (D-024): el botón «Puntos habituales» los pone al inicio y omite los que ya están |
| F2-06 | Convocatoria por correo con constancia de envío y validación de la antelación legal | ✅ Hecho | PR #21 (D-025): antelación del reglamento (15 días por defecto); un correo por propietario con su constancia (enviada o fallida, id del proveedor) y reenvío de las fallidas |
| F2-07 | Documentos previos adjuntos a la convocatoria (estados financieros, presupuesto, informe de gestión) | ✅ Hecho | PR #23 (D-026): PDF, JPG o PNG de hasta 10 MB en almacenamiento privado; el correo de convocatoria lista sus títulos |
| F2-08 | Poderes: el propietario lo otorga desde la app o sube el documento; la administración lo aprueba o rechaza; se aplica el límite del reglamento | ✅ Hecho | PR #23 (D-026): a cualquier persona (nombre, cédula y correo); pendiente → aprobado o rechazado; límite al aprobar. La pantalla del propietario llega con F2-11 |
| F2-09 | Padrón congelado al convocar: unidades, coeficientes y quién puede votar por cada una | ✅ Hecho | PR #21 (D-025): copia de las unidades activas y sus propietarios vigentes; cambios posteriores en unidades no alteran la asamblea |
| F2-10 | QR personal firmado de cada asistente habilitado, válido solo para esa asamblea | ✅ Hecho | PR #27 (D-027): JWT con llave propia, por persona y asamblea; el apoderado aprobado lo recibe por correo. Base del check-in en mesa (D-004) |
| F2-11 | Vista del propietario: asamblea, sus unidades, sus poderes y su QR | ✅ Hecho | PR #27 (D-027): «Mis asambleas»; el propietario otorga o revoca su poder |
| F2-12 | PWA instalable (manifest y service worker) | ✅ Hecho | PR #28 (D-008, D-028): se instala desde el navegador (aviso nativo o pasos en iPhone); página sin conexión; el pase QR público abre sin señal |

## Criterio de aceptación

El administrador crea la asamblea con su orden del día y la convoca, y cada
propietario ve en su celular la asamblea, sus unidades, sus poderes y su QR.

## Tandas

Cada tanda es un PR, en orden por dependencias (acordado el 2026-12-07):

1. F2-01 + F2-02: crear la asamblea y sus estados. ✅ PR #15
2. F2-03 + F2-04 + F2-05: orden del día, votación por punto y plantilla.
   ✅ PR #20
3. F2-09 + F2-06: convocar (padrón congelado y correo con constancia).
   ✅ PR #21
4. F2-07 + F2-08: documentos previos y poderes. ✅ PR #23
5. F2-10 + F2-11: QR personal y vista del propietario. ✅ PR #27
6. F2-12: PWA instalable. ✅ PR #28

## Diseño

### Asamblea (F2-01, F2-02)

- Tabla `Assemblies` (por copropiedad): `type` (`ORDINARY`,
  `EXTRAORDINARY`), `modality` (`IN_PERSON`), `scheduledAt`
  (`timestamptz`), `location` (hasta 150), `status` y `convenedAt`.
- API: `GET /assemblies/search` (paginada, filtro por estado, más
  reciente primero), `GET /assemblies/:id`, `POST /assemblies`,
  `PUT /assemblies` (solo borradores) y `POST /assemblies/:id/convene`.
  La fecha y la hora viajan como `date` (`YYYY-MM-DD`) y `time` (`HH:mm`)
  en hora de Colombia.
- Errores: `Assembly.NotExists`, `Assembly.NotDraft`,
  `Assembly.DateInPast`, `Assembly.InvalidTransition`.
- Pantalla `/asambleas` (menú Copropiedad): lista con filtro por estado,
  crear, editar el borrador y convocar con confirmación. El modo demo
  trae una asamblea ordinaria en borrador en Los Almendros.
- Al convocar se valida la antelación, se congela el padrón (F2-09) y se
  envía el correo (F2-06); ver la sección de convocatoria.

### Orden del día (F2-03, F2-04, F2-05)

- Tabla `AgendaItems` (por asamblea, borrado en cascada): `position`,
  `title` (hasta 200), `description` (hasta 1000), y para los puntos que
  se votan `question` (hasta 300) y `majority` (`SIMPLE`, `QUALIFIED`).
  Las opciones son fijas en el MVP: Sí, No y Abstención.
- API bajo `/assemblies/:id/agenda`: `GET` (puntos en orden, si se puede
  editar y el porcentaje de mayoría calificada del reglamento), `POST`
  (al final), `PUT /:itemId`, `DELETE /:itemId` (renumera),
  `PUT /order` (todos los puntos, una sola vez) y `POST /usual-items`.
  Consultar exige `/asambleas/acceso`; cambiar, `/asambleas/editar`.
- Se edita hasta que termine el primer punto de la asamblea (D-024); la
  Fase 3 aplica ese corte cuando los puntos tengan estado.
- Errores: `Assembly.AgendaLocked`, `Assembly.AgendaItemNotExists`,
  `Assembly.AgendaOrderMismatch`, `Assembly.AgendaTooLong` (máximo 50)
  y `Assembly.UsualItemsPresent`.
- Pantalla `/asambleas/[id]`: datos de la asamblea con sus acciones y el
  editor del orden del día (subir, bajar, editar, eliminar, nuevo punto y
  puntos habituales). Las tarjetas de `/asambleas` llevan a esta página.
  El modo demo trae el orden del día completo de la asamblea de ejemplo.

### Convocatoria (F2-06, F2-09)

- Reglamento: `ordinaryNoticeDays` (mínimo 15, art. 39) y
  `extraordinaryNoticeDays` (1 a 90), ambos 15 por defecto.
- `POST /assemblies/:id/convene`: valida la antelación en días
  calendario de Colombia (`Assembly.NoticeTooShort`), exige unidades
  activas (`Assembly.EmptyRoll`) sin coeficiente pendiente
  (`Assembly.PendingCoefficients`), y en una transacción pasa a Convocada
  y congela el padrón (`AssemblyRollUnits` + `AssemblyRollOwners`).
  Después envía un correo por propietario y guarda la constancia en
  `AssemblyNotices`.
- `GET /assemblies/:id/roll` (`/asambleas/acceso`),
  `GET /assemblies/:id/notices` y `POST /assemblies/:id/notices/resend`
  (`/asambleas/convocar`, porque muestran correos).
- Pantalla: en el detalle de una asamblea convocada se ven la
  convocatoria por correo (estado por propietario, reenviar fallidas) y
  el padrón congelado. El modo demo no envía correos: registra cada uno
  como enviado.

### Documentos y poderes (F2-07, F2-08)

- Almacenamiento privado detrás de `FileStorage`: Vercel Blob cuando
  existe `BLOB_READ_WRITE_TOKEN`, disco local (`FILE_STORAGE_DIR`) en
  desarrollo. Las claves son
  `condominiums/<id>/uploads/<id>/file` y nunca salen en la API.
- Carga por partes (componente `FileUpload`): el navegador envía el
  archivo en partes de 1 MB a `POST /uploads` (multipart: `fileName`,
  `start`, `total`, `type` y luego el archivo). Tabla `Uploads` con
  estado `UPLOADING → COMPLETED → USED`, bytes recibidos y partes. Con
  `GET /uploads/status?fileName=&size=` se reanuda desde lo que ya tiene
  el servidor; `POST /uploads/finalize` une las partes si faltó;
  `DELETE /uploads?key=` (o `fileName` y `size`) cancela. Cada parte
  debe empezar donde termina lo recibido (`Upload.OutOfOrder`) y pesar
  hasta 2 MB (`Upload.ChunkTooLarge`).
- Solo PDF, JPG o PNG de hasta 10 MB: la extensión se revisa en cada
  parte y el tipo real por los primeros bytes al recibir la primera y al
  unir el archivo (`Upload.Missing`, `Upload.TooLarge`,
  `Upload.InvalidType`). La carga completa entrega una `key` que el
  documento o el poder consumen una sola vez y solo su dueño en la misma
  copropiedad (`Upload.NotExists`, `Upload.Incomplete`).
- Tabla `AssemblyDocuments`: título (hasta 150), nombre del archivo,
  tipo, tamaño y clave. API bajo `/assemblies/:id/documents`: `GET`,
  `POST`, `GET /:docId/file` y `DELETE /:docId`. Consultar y descargar
  exige `acceso`; adjuntar y borrar, `editar`, hasta que la asamblea
  finaliza (`Assembly.Finished`); máximo 20 (`Assembly.TooManyDocuments`).
  `POST` recibe JSON `{ title, uploadKey }`.
- Tabla `AssemblyProxies`: otorgante (propietario del padrón congelado),
  apoderado (nombre, cédula, correo y usuario si ya existe), estado
  `PENDING | APPROVED | REJECTED | REVOKED`, origen `OWNER | ADMIN`,
  documento firmado opcional y revisión (quién, cuándo, motivo).
- API bajo `/assemblies/:id/proxies`: `GET` (con unidades y coeficiente
  del otorgante y los propietarios que aún pueden otorgar), `POST`
  (administración, `editar`; JSON con apoderado, `grantorUserId` y
  `uploadKey` opcional), `POST /mine` y `DELETE /mine` (el
  propietario otorga o revoca el suyo), `PUT /:proxyId/review`
  (`editar`) y `GET /:proxyId/file` (`editar`).
- Errores: `Proxy.Closed`, `Proxy.NotOwner`, `Proxy.AlreadyGranted`,
  `Proxy.SelfGrant`, `Proxy.NotExists`, `Proxy.NotPending`,
  `Proxy.NotActive`, `Proxy.LimitReached`, `Proxy.NoFile`.
- Pantalla `/asambleas/[id]`: secciones «Documentos de la asamblea»
  (adjuntar, descargar, eliminar) y, ya convocada, «Poderes» (registrar,
  aprobar, rechazar con motivo y ver el poder firmado). En el modo demo
  los archivos se guardan en Upstash Redis (o en memoria) en segmentos de
  1 MB; como cada parte es una petición, también admite 10 MB en Vercel.
- Pendiente: las cargas abandonadas en `UPLOADING` no se limpian solas;
  hará falta una tarea periódica que borre las viejas y sus partes.

### QR personal y vista del propietario (F2-10, F2-11)

- Reglas en `domain/assembly/attendee.ts` (`attendanceOf`): unidades
  propias del padrón, poder otorgado activo, poderes recibidos (por
  usuario o correo), si participa, si está habilitado y el motivo si no
  (`DELEGATED`, `PENDING_PROXY`). La mesa de registro (F3-01) usará las
  mismas reglas.
- `AttendeeQrService` firma y verifica el pase (D-027). La verificación
  devuelve la asamblea y la persona; F3-01 la usará en la mesa.
- API: `GET /assemblies/mine`, `GET /assemblies/:id/mine` y
  `GET /assemblies/:id/mine/documents/:docId/file`, con permiso
  `/mis-asambleas/acceso`. Respuesta del detalle: asamblea, nombre de la
  copropiedad, orden del día (título y si se vota), documentos, unidades
  y coeficiente, poder otorgado, poderes recibidos, `proxiesOpen`, `qr`
  (`token`, `expiresAt`) y `noQrReason` (`DELEGATED`, `PENDING_PROXY` o
  `CLOSED`).
- Al aprobar un poder se envía al apoderado el correo «Ver mi código QR»
  con `FRONTEND_URL/asistencia/<token>`.
- Pantallas: `/mis-asambleas` (menú Copropiedad) y
  `/mis-asambleas/[id]`, con el QR primero en el celular. El propietario
  otorga su poder con el mismo diálogo de la administración, sin elegir
  otorgante. Página pública `/asistencia/[token]`. El QR se dibuja en el
  navegador con la librería `qrcode`.
- Modo demo: mismos endpoints; el pase es un token firmado del modo demo
  con `typ: "assembly-qr"` y no envía correos.

### PWA instalable (F2-12)

- `app/manifest.ts` (`/manifest.webmanifest`): nombre, `start_url`
  `/dashboard`, `display: standalone`, colores del tema, íconos en
  `public/icons/` (192 y 512, normales y «maskable») y accesos directos
  a «Mis asambleas» y «Mis unidades». El layout raíz agrega el ícono de
  iPhone, `appleWebApp`, `themeColor` y `lang="es"`.
- `public/sw.js`, registrado por `components/pwa/pwa-setup.tsx` solo en
  producción (`next start` o Vercel). Primero caché para `/_next/static`
  e íconos; red para las páginas con `/offline.html` de respaldo; red y
  copia local para `/asistencia/*`. Nada de `/api`. `next.config.ts`
  sirve `/sw.js` sin caché. Para invalidar todo, subir `VERSION`.
- `lib/pwa-install.ts` guarda el aviso `beforeinstallprompt` y el modo
  (`installed`, `prompt`, `ios`, `manual`); `hooks/use-install-app.ts`
  lo expone. `InstallAppDialog` muestra los pasos cuando no hay aviso
  nativo y `InstallAppBanner` invita en «Mis asambleas» (solo con aviso
  nativo o en iPhone/iPad; al cerrarla no vuelve en ese navegador).

## Preguntas abiertas

Respuestas acordadas el 2026-12-07; se registran como decisión cuando se
construya su tanda:

- Antelación mínima de la convocatoria: resuelta en D-025 (tanda 3).
- Documentos adjuntos y poderes escaneados: resuelta en D-026 (tanda 4).
- A quién se otorga el poder: resuelta en D-026 (tanda 4).
