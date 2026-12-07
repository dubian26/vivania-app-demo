# Fase 2 — Preparación de la asamblea

**Objetivo:** dejar una asamblea lista para el día del evento.

- Estado: 🔄 En curso
- Decisiones: [D-001](decisiones.md#d-001), [D-003](decisiones.md#d-003),
  [D-004](decisiones.md#d-004), [D-008](decisiones.md#d-008),
  [D-022](decisiones.md#d-022)
- Depende de: F1-13 (roles de Operador de mesa y Moderador) y F1-14 (vista
  del propietario), ambos hechos en PR #10
- Diseño detallado: en la sección [Diseño](#diseño) de este archivo (D-021)
- Volver al [plan](README.md)

## Requisitos

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| F2-01 | Crear asamblea: ordinaria o extraordinaria, modalidad presencial, fecha, hora y lugar | ✅ Hecho | PR #15 (D-022): se crea en borrador y se edita hasta convocarla; fecha y hora futuras, en hora de Colombia |
| F2-02 | Estados de la asamblea: Borrador → Convocada → En registro → En curso → Suspendida → Finalizada | ✅ Hecho | PR #15 (D-022): máquina de estados completa en el dominio; la API expone Borrador → Convocada. Las transiciones de ejecución se usan en la Fase 3 |
| F2-03 | Orden del día: puntos ordenados, indicando cuáles se someten a votación | ⬜ Pendiente | |
| F2-04 | Votación por punto: pregunta, opciones (SI / NO / Abstención en el MVP) y mayoría requerida (simple o calificada) | ⬜ Pendiente | La mayoría calificada toma el porcentaje del reglamento (F1-11) |
| F2-05 | Plantilla de puntos habituales: verificación del quórum, aprobación del orden del día, elección de presidente y secretario, comisión verificadora del acta | ⬜ Pendiente | |
| F2-06 | Convocatoria por correo con constancia de envío y validación de la antelación legal | ⬜ Pendiente | |
| F2-07 | Documentos previos adjuntos a la convocatoria (estados financieros, presupuesto, informe de gestión) | ⬜ Pendiente | Definir almacenamiento de archivos |
| F2-08 | Poderes: el propietario lo otorga desde la app o sube el documento; la administración lo aprueba o rechaza; se aplica el límite del reglamento | ⬜ Pendiente | |
| F2-09 | Padrón congelado al convocar: unidades, coeficientes y quién puede votar por cada una | ⬜ Pendiente | Cambios posteriores en unidades no alteran la asamblea |
| F2-10 | QR personal firmado de cada asistente habilitado, válido solo para esa asamblea | ⬜ Pendiente | Base del check-in en mesa (D-004) |
| F2-11 | Vista del propietario: asamblea, sus unidades, sus poderes y su QR | ⬜ Pendiente | |
| F2-12 | PWA instalable (manifest y service worker) | ⬜ Pendiente | D-008 |

## Criterio de aceptación

El administrador crea la asamblea con su orden del día y la convoca, y cada
propietario ve en su celular la asamblea, sus unidades, sus poderes y su QR.

## Tandas

Cada tanda es un PR, en orden por dependencias (acordado el 2026-12-07):

1. F2-01 + F2-02: crear la asamblea y sus estados. ✅ PR #15
2. F2-03 + F2-04 + F2-05: orden del día, votación por punto y plantilla.
3. F2-09 + F2-06: convocar (padrón congelado y correo con constancia).
4. F2-07 + F2-08: documentos previos y poderes.
5. F2-10 + F2-11: QR personal y vista del propietario.
6. F2-12: PWA instalable (sin dependencias; puede ir en cualquier momento).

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
- Al convocar se enganchan después el padrón congelado (F2-09), el correo
  y la validación de la antelación (F2-06).

## Preguntas abiertas

Respuestas acordadas el 2026-12-07; se registran como decisión cuando se
construya su tanda:

- Antelación mínima de la convocatoria: un campo del reglamento, con 15
  días calendario por defecto para la ordinaria (Ley 675, art. 39) y un
  valor configurable para la extraordinaria (también 15 por defecto). No
  se deja convocar por debajo del mínimo. (Tanda 3)
- Documentos adjuntos y poderes escaneados: Vercel Blob detrás de una
  interfaz de almacenamiento (disco local en desarrollo); solo PDF, JPG o
  PNG de hasta 10 MB. (Tanda 4)
- A quién se otorga el poder: a cualquier persona. Si es externa, se
  registra con nombre, cédula y correo para recibir su QR; aplica el
  límite de poderes del reglamento. (Tanda 4)
