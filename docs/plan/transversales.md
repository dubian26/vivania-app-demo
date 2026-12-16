# Requisitos transversales

Reglas que aplican a todas las fases. Se revisan al cerrar cada fase.

Volver al [plan](README.md).

| ID | Requisito | Estado | Evidencia / notas |
|---|---|---|---|
| T-01 | Seguridad por copropiedad: copropiedad activa antes que el permiso; menús y permisos nuevos creados con migraciones de Prisma | ✅ Hecho | D-016; vigente desde PR #1, reforzado en PR #3 y PR #9 |
| T-02 | Modo demo sincronizado: cada endpoint nuevo tiene su handler en `frontend/mock-server/` y datos en el seed | ✅ Hecho | Persistencia en Upstash Redis (D-010, PR #5); revisar en cada fase |
| T-03 | Interfaz responsive, probada en celular y escritorio | ✅ Hecho | D-008; revisar en cada fase |
| T-04 | Pruebas unitarias de los casos de uso del backend, en especial cálculos de quórum, mayorías y coeficientes | ✅ Hecho | Revisar en cada fase |
| T-05 | Pruebas de extremo a extremo automatizadas (backend con Postgres y flujos del frontend) | 🟡 Parcial | D-020: e2e del backend contra Postgres (PR #12); faltan los flujos en navegador y la integración continua |
| T-06 | Convenciones de código: 80 columnas, una operación por línea, `cn()` para clases largas | 🟡 Parcial | D-017. Código de las fases cumple; el código anterior tenía 211 avisos `max-len` en el frontend y 137 en el backend (medido 2026-11-30) |
| T-07 | Arquitectura limpia en el backend (dominio, aplicación, infraestructura) | ✅ Hecho | Revisar en cada fase |
| T-09 | Tiempo real con WebSockets en lugar de consultas periódicas (pase del asistente cada 4 s, quórum cada 3 s en el demo) | ✅ Hecho | D-036: WebSocket `/api/live` en el backend y en el demo de Vercel; avisos por tema; consultas solo como respaldo |
| T-10 | Pantallas con menos texto: vista simple con iconos y botones, elegida por cada persona | 🟡 Parcial | D-037: vista simple o detallada en «Conducir»; falta evaluar las demás pantallas |
| T-11 | Personalización: cada persona elige el tema de color entre temas predefinidos | ✅ Hecho | D-038: menú de usuario > Apariencia, guardado por dispositivo; temas «Vivania» (verde, predeterminado) y «Naranja» (fondos gris claro), modo oscuro en grises plomo |
| T-08 | Documentación al día: `AGENTS.md` y este plan se actualizan con cada cambio | ✅ Hecho | Este plan desde 2026-12-05 |
