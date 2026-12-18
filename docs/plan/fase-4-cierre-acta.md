# Fase 4 — Cierre, acta y evidencia

**Objetivo:** que la asamblea quede documentada y se pueda defender ante una
impugnación.

- Estado: ✅ Completa
- Decisiones: [D-001](decisiones.md#d-001), [D-013](decisiones.md#d-013),
  [D-039](decisiones.md#d-039),
  [D-040](decisiones.md#d-040), [D-041](decisiones.md#d-041), [D-042](decisiones.md#d-042),
  [D-043](decisiones.md#d-043)
- Depende de: Fase 3
- Volver al [plan](README.md)

## Requisitos

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| F4-01 | Acta automática en PDF: asistentes, quórum en cada verificación, resultados de cada punto con coeficientes y horarios | ✅ Hecho | PR #48 (D-040): borrador en PDF desde el servidor (pdfkit), botón «Acta» al finalizar |
| F4-02 | Revisión y aprobación del acta por la comisión verificadora | ✅ Hecho | PR #51 (D-041): pantalla «Acta» con firmantes y resúmenes; aprobación en «Mis asambleas» o con el acta firmada en papel; PDF congelado con su huella |
| F4-03 | Publicación del acta a los copropietarios | ✅ Hecho | PR #51 (D-041): correo a los propietarios del padrón y descarga en «Mis asambleas», sin enlace público |
| F4-04 | Registro de auditoría inmutable de cada check-in, verificación y voto (fecha, hora y dispositivo) | ✅ Hecho | PR #47 (D-039): bitácora encadenada por hash, solo agregar (disparador en Postgres), pantalla «Auditoría» |
| F4-05 | Segunda convocatoria cuando no hay quórum (art. 41) | ✅ Hecho | PR #53 (D-043): al finalizar sin quórum se convoca sola para el tercer día hábil, 8:00 p. m., con el mismo orden del día y padrón; decide con dos o más propietarios |
| F4-06 | Exportación a Excel de asistencia y resultados | ✅ Hecho | PR #52 (D-042): «Excel» en el menú de la asamblea finalizada, `.xlsx` con resumen, asistencia, entradas y salidas, verificaciones, orden del día y votaciones |
| F4-07 | Constancia de la continuidad del quórum en el acta (art. 42) | ✅ Hecho | PR #48 (D-040): sección «Continuidad del quórum» con cada verificación, suspensiones, salidas y regresos |

## Criterio de aceptación

Al finalizar la asamblea se descarga un acta con toda la trazabilidad.

## Tandas

Cada tanda es un PR, en orden por dependencias (acordado con Dubian el
2026-12-17, con todas las recomendaciones de abajo):

1. F4-04: registro de auditoría. Va primero porque el acta y el Excel
   salen de él. ✅ PR #47
2. F4-01 + F4-07: acta en PDF con asistentes, quórum de cada
   verificación (continuidad, art. 42), entradas y salidas, y cada punto
   con sus votaciones, coeficientes y horas. ✅ PR #48
3. F4-02 + F4-03: presidente, secretario y comisión verificadora;
   aprobación y publicación del acta. ✅ PR #51
4. F4-06: exportar a Excel asistencia, verificaciones y resultados. ✅ PR #52
5. F4-05: segunda convocatoria (art. 41). ✅ PR #53

## Preguntas resueltas

- PDF: lo genera el servidor. Mientras no se aprueba es un borrador que
  se vuelve a generar; al aprobarse queda congelado con su huella (hash).
- Texto del acta: el secretario agrega un resumen corto por punto y
  observaciones generales, editables hasta la aprobación.
- Dignatarios y comisión: se eligen entre los asistentes después de
  finalizar la asamblea. Cada miembro con cuenta aprueba desde «Mis
  asambleas»; si alguno no tiene cuenta, el administrador sube el acta
  firmada en papel (FileUpload).
- Publicación: al aprobarse, correo a los propietarios del padrón y PDF en
  «Mis asambleas», sin enlace público (plazo legal de 20 días hábiles,
  art. 47).
- Excel: archivo `.xlsx` real con una hoja por sección (D-014 solo evitó
  leer `.xlsx`, no generarlo).
- Segunda convocatoria: se queda en la Fase 4 como última tanda (D-029 la
  había mandado a la Fase 5). Si la asamblea termina sin quórum, se crea
  la reunión para el tercer día hábil a las 8:00 p. m. (festivos de
  Colombia), con el mismo orden del día y padrón; decide con cualquier
  número plural de propietarios, y las mayorías calificadas siguen
  exigiendo el 70 %.

## Diseño

### Registro de auditoría (F4-04, tanda 1)

- Tabla `AssemblyAudit`: un registro por hecho, numerado por asamblea
  (`seq`), con hora, quién lo hizo, la persona afectada, la huella del
  celular del pase (F3-13), el navegador de la petición y un detalle en
  JSON. Cada registro guarda el hash del anterior (`prevHash`) y el suyo
  (`hash`, SHA-256 del contenido en JSON canónico); el primero parte de
  un hash del id de la asamblea.
- Qué queda: registro en mesa (QR o manual, unidades y coeficiente),
  celular vinculado y liberado, salida y regreso (mesa o «Me retiro»),
  verificación abierta, presencia confirmada, verificación cerrada (con
  quórum y ausentes), voto (respuesta, peso y unidades) y los pasos de la
  bitácora del día (registro, inicio, suspensión, puntos, votaciones
  abiertas y cerradas con su resultado).
- Se escribe en la misma transacción que el cambio que registra; un
  candado por asamblea (`pg_advisory_xact_lock`) mantiene el orden aunque
  lleguen dos votos a la vez.
- Inmutable: un disparador rechaza `UPDATE`, `TRUNCATE` y `DELETE`; las
  filas solo se van con su asamblea (que la aplicación nunca borra,
  D-022).
- `GET /assemblies/:id/audit` (permiso `/asambleas/auditoria`: Webadmin y
  Administrador, porque muestra quién votó qué) devuelve los registros y
  si la cadena está íntegra o desde cuál deja de coincidir.
- Pantalla `/asambleas/[id]/auditoria` (botón «Auditoría» en el detalle,
  desde que se abre el registro): estado de la cadena con su sello,
  filtros Mesa, Verificaciones, Votos y Asamblea, y búsqueda por nombre.
- Demo: el mismo algoritmo en `mock-server/audit.ts`; no se cambió
  `MOCK_SEED_VERSION` para no borrar los datos de prueba (el permiso nuevo
  se agrega al cargar el respaldo). Las asambleas anteriores a este cambio
  no tienen registros de auditoría.

### Acta en PDF (F4-01 + F4-07, tanda 2)

- `GET /assemblies/:id/minutes` (permiso `/asambleas/acceso`) responde el
  PDF solo con la asamblea finalizada (`Assembly.NotFinished`). Se arma
  cada vez desde los registros del día: es un borrador hasta la
  aprobación (tanda 3), cuando quedará congelado con su hash.
- Datos en `application/assembly/minutes.ts` (`MinutesData`, quórum de
  constitución, continuidad y resultado de cada votación); dibujo con
  pdfkit en `infrastructure/pdf/minutes-pdf.ts` (tamaño carta, Helvetica).
- Secciones: datos de la reunión (fecha, lugar, convocatoria, inicio,
  cierre, padrón), quórum de constitución (quienes estaban al iniciar,
  art. 45), asistentes con unidades, poderes, coeficiente y hora de
  registro, orden del día, desarrollo de cada punto con sus votaciones
  (mayoría, horas, votantes, pesos, base y resultado), continuidad del
  quórum (art. 42: cada verificación, suspensiones, salidas y regresos),
  cierre y firmas en blanco de presidente y secretario (se llenan en la
  tanda 3).
- Pie de cada página: fecha de generación, número de página y el sello
  de la bitácora de auditoría (registros y hash del último, F4-04).
- Botón «Acta» en el detalle de la asamblea: principal al finalizar, lo
  descarga como `Acta AAAA-MM-DD.pdf`.
- Demo: el mismo armado y dibujo en `mock-server/minutes.ts` y
  `mock-server/handlers/minutes.ts`; pdfkit va en `serverExternalPackages`
  de Next porque lee sus fuentes del disco.

### Revisión, aprobación y publicación (F4-02 + F4-03, tanda 3)

- Tablas `AssemblyMinutes` (estado DRAFT → IN_REVIEW → APPROVED,
  resúmenes por punto, observaciones, huella y archivo congelado) y
  `AssemblyMinutesSigners` (presidente, secretario y hasta 5 de la
  comisión, elegidos entre los asistentes).
- Permiso nuevo `/asambleas/acta` (Webadmin, Administrador): pantalla
  `/asambleas/[id]/acta`, `GET|PUT /assemblies/:id/minutes/review`,
  `POST .../minutes/submit` y `POST|GET .../minutes/signed`.
- Guardar en revisión borra las aprobaciones dadas: los firmantes
  aprueban de nuevo. Enviar a revisión exige presidente y secretario y
  avisa por correo a los firmantes con cuenta.
- Cada firmante aprueba desde «Mis asambleas»
  (`POST /assemblies/:id/mine/minutes/approve`) y ve el borrador
  (`GET .../mine/minutes`). Con la última aprobación el acta se congela.
- Si algún firmante no tiene cuenta, el administrador sube el acta
  firmada (FileUpload, un archivo) y eso la aprueba.
- Al aprobar se dibuja el PDF final (fecha y forma de aprobación, nota
  de cada firmante), se guarda en el almacenamiento de archivos con su
  SHA-256 y desde entonces se sirve ese mismo archivo. Bitácora:
  `MINUTES_SUBMITTED`, `MINUTES_SIGNER_APPROVED`, `MINUTES_APPROVED`.
- Publicación: correo a los propietarios del padrón con enlace a «Mis
  asambleas», donde cualquier participante descarga el acta aprobada.

### Exportación a Excel (F4-06, tanda 4)

- `GET /assemblies/:id/report` (permiso `/asambleas/acceso`, solo
  FINISHED) responde `Asamblea <copropiedad> AAAA-MM-DD.xlsx`, hecho con
  exceljs en `infrastructure/excel/assembly-workbook.ts` desde los mismos
  datos del acta (`MinutesService.data`), así ambos coinciden.
- Hojas: Resumen (datos, padrón, quórum de constitución, firmantes,
  estado del acta y sello de auditoría), Asistencia (una fila por unidad,
  con poder, coeficiente y hora de registro), Entradas y salidas,
  Verificaciones, Orden del día (estado, horas y resumen) y Votaciones
  (mayoría, horas, votantes, pesos, base, necesario y resultado).
- Fechas como fechas reales de Excel con la hora de Colombia; pesos con
  4 decimales si se vota por coeficiente o enteros si es por unidad. Cada
  hoja se imprime horizontal, a una página de ancho.
- Sin votos nominales: solo totales, como el acta (D-040).
- Botón «Excel» en el menú de acciones del detalle, después de «Acta».
  Demo: mismo archivo en `mock-server/report.ts`.

### Segunda convocatoria (F4-05, tanda 5)

- Al pasar de registro a finalizada sin quórum, la API crea otra
  asamblea ya convocada (`Assemblies.second_call_of` apunta a la
  primera, única) con el mismo tipo, modalidad, lugar, orden del día y
  padrón congelado. No copia documentos ni poderes: los propietarios
  vuelven a otorgarlos. Una segunda convocatoria fallida no crea otra.
- Fecha: tercer día hábil después del día de la reunión (o de hoy, si
  se cierra después), a las 8:00 p. m. de Colombia. Se saltan domingos
  y festivos (Ley 51 de 1983, con Semana Santa); el sábado cuenta según
  el reglamento («El sábado cuenta como día hábil», sí por defecto).
  Código en `domain/assembly/second-call.ts` y su espejo
  `frontend/lib/business-days.ts`.
- Quórum de la segunda: dos o más propietarios presentes o
  representados (cada apoderado cuenta por cada propietario que
  representa). Las mayorías de las votaciones no cambian (calificada
  sigue en el % del reglamento).
- Aviso por correo a los propietarios del padrón con la constancia del
  art. 41, tras el commit; se reenvía como cualquier convocatoria.
- Pantallas: el detalle de la primera enlaza la segunda con su fecha;
  la segunda dice «(segunda convocatoria)» y enlaza la primera. Conducir
  y Proyectar muestran propietarios contra «al menos 2». El acta y el
  Excel indican la convocatoria y, si no hubo quórum, la fecha de la
  segunda.
