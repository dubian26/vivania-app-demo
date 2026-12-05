# Fase 3 — Ejecución presencial (núcleo del MVP)

**Objetivo:** realizar una asamblea real de principio a fin en la sala.

- Estado: ⬜ Pendiente
- Decisiones: [D-004](decisiones.md#d-004), [D-005](decisiones.md#d-005),
  [D-006](decisiones.md#d-006), [D-007](decisiones.md#d-007)
- Depende de: Fase 2
- Volver al [plan](README.md)

## Requisitos

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| F3-01 | Mesa de registro: el operador escanea el QR personal y ve nombre, unidades, coeficiente y alertas; al confirmar, la persona queda "Registrada" | ⬜ Pendiente | D-004 |
| F3-02 | Check-in manual de respaldo por cédula o unidad, con constancia del operador | ⬜ Pendiente | D-007 |
| F3-03 | Varios operadores de mesa a la vez, sin registros duplicados por unidad | ⬜ Pendiente | D-005 |
| F3-04 | Quórum en vivo: coeficiente presente sobre el total, comparado con el umbral del reglamento | ⬜ Pendiente | |
| F3-05 | Registro de salida (escaneo o "Me retiro") que resta del quórum | ⬜ Pendiente | |
| F3-06 | Verificación con QR dinámico: se lanza al abrir cada votación, rota cada ~20 s, ventana de 2 min, una confirmación por persona desde el dispositivo del check-in | ⬜ Pendiente | D-005 |
| F3-07 | Estados del asistente: Habilitado → Registrado → Confirmado → Ausente; quien no confirma sale del quórum y no vota | ⬜ Pendiente | D-005 |
| F3-08 | Panel del moderador: abrir la asamblea, avanzar puntos, lanzar verificaciones, abrir y cerrar votaciones, suspender y reanudar | ⬜ Pendiente | |
| F3-09 | Votación ponderada por coeficiente (incluidos los poderes) o por unidad según el reglamento; resultado contra la mayoría requerida | ⬜ Pendiente | D-001 |
| F3-10 | Votaciones bloqueadas mientras no haya quórum | ⬜ Pendiente | |
| F3-11 | Pantalla para proyectar: quórum, punto actual, QR dinámico, avance de la votación y resultados | ⬜ Pendiente | |
| F3-12 | Tiempo real: SSE en el backend; consultas periódicas en el modo demo | ⬜ Pendiente | |
| F3-13 | Un solo dispositivo activo por unidad durante la asamblea | ⬜ Pendiente | Evita que dos personas voten por la misma unidad |
| F3-14 | Historial de cada verificación: hora, quórum confirmado y presentes | ⬜ Pendiente | Evidencia de la continuidad del quórum (art. 42) para el acta |

## Criterio de aceptación

Se puede hacer una asamblea de prueba con varios celulares: registro en
mesa, quórum en vivo, verificación, votación y resultados por coeficiente.
