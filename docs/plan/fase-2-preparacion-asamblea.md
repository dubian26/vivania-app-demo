# Fase 2 — Preparación de la asamblea

**Objetivo:** dejar una asamblea lista para el día del evento.

- Estado: ⬜ Siguiente
- Decisiones: [D-001](decisiones.md#d-001), [D-003](decisiones.md#d-003),
  [D-004](decisiones.md#d-004), [D-008](decisiones.md#d-008)
- Depende de: F1-13 (roles de Operador de mesa y Moderador) y F1-14 (vista
  del propietario), ambos hechos en PR #10
- Diseño detallado: pendiente; se escribirá en este archivo (D-021)
- Volver al [plan](README.md)

## Requisitos

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| F2-01 | Crear asamblea: ordinaria o extraordinaria, modalidad presencial, fecha, hora y lugar | ⬜ Pendiente | |
| F2-02 | Estados de la asamblea: Borrador → Convocada → En registro → En curso → Suspendida → Finalizada | ⬜ Pendiente | Las transiciones de ejecución se usan en la Fase 3 |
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

## Preguntas abiertas

- Antelación mínima de la convocatoria a validar (ordinaria y
  extraordinaria) según la ley y el reglamento de cada copropiedad.
- Dónde guardar los documentos adjuntos y los poderes escaneados.
- ¿El poder se otorga a otro propietario, a cualquier persona registrada o
  también a alguien externo?
