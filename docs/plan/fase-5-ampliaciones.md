# Fase 5 — Ampliaciones posteriores al MVP

**Objetivo:** completar el módulo de asambleas y abrir otras modalidades.

- Estado: 🔄 En curso
- Decisiones: [D-003](decisiones.md#d-003), [D-044](decisiones.md#d-044)
- Volver al [plan](README.md)

## Requisitos

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| F5-01 | Elección de candidatos o planchas: consejo de administración, revisor fiscal, comité de convivencia | ⬜ Pendiente | |
| F5-02 | Voto secreto o nominal, configurable en cada votación | ✅ Hecho | PR #PRNUM (D-044): «Votación secreta» en el punto y en la pregunta nueva; la respuesta se guarda sin persona ni hora |
| F5-03 | Proposiciones y varios creadas durante la sesión | ✅ Hecho | PR #PRNUM (D-044): panel «Proposiciones» en Conducir, se votan con su propia pregunta y quedan en el acta y el Excel |
| F5-04 | Turnos de palabra desde el celular, con cola y cronómetro | ⬜ Pendiente | |
| F5-05 | Notificaciones push | ⬜ Pendiente | Requiere la PWA (F2-12) |
| F5-06 | Decisiones por comunicación escrita (art. 43) | ⬜ Pendiente | Reutiliza el motor de votación |
| F5-07 | Encuestas informales no vinculantes | ⬜ Pendiente | |
| F5-08 | Modalidad mixta o virtual, con integración de video | ⬜ Pendiente | D-003 |
| F5-09 | Simulacro de asamblea para que los propietarios practiquen | ⬜ Pendiente | |
| F5-10 | Estadísticas históricas de participación | ⬜ Pendiente | |

## Tandas acordadas (2026-12-18)

Dubian aprobó este orden con todas las recomendaciones:

1. F5-02 + F5-03: voto secreto o nominal y proposiciones de la sesión.
2. F5-01: elección de candidatos o planchas (cociente electoral para
   cuerpos de varios miembros, mayoría simple para cargos únicos).
3. F5-04 + F5-05: turnos de palabra y notificaciones push (Web Push
   estándar, sin Firebase).
4. F5-06 + F5-07: comunicación escrita (art. 43, plazo de un mes) y
   encuestas no vinculantes.
5. F5-09 + F5-10: simulacro (sin acta ni estadísticas) y estadísticas
   de participación.
6. F5-08: modalidad mixta o virtual con enlace a una reunión externa.
