# Job de mantenimiento

`pnpm run db:maintenance` (`scripts/db-maintenance.ts`, servicio `src/services/maintenance.ts`; openspec
`fix-db-medium-priority`) aplica las retenciones que no dependen de que alguien abra una pantalla. Pensado para correr
periódicamente fuera del tráfico web (por ejemplo, una vez al día). Es idempotente: una segunda ejecución seguida no borra
nada más.

| Qué borra | Regla | Además, en código |
| --- | --- | --- |
| Sesiones | `expires_at` pasado | Limpieza oportunista en el login (`cleanupExpiredSessions`) |
| Tokens de restablecimiento de contraseña | `expires_at` pasado | — |
| Tokens de verificación de email | `expires_at` pasado | — |
| Tokens de cambio de email | `expires_at` pasado | — |
| Alias de nombre de usuario | `expires_at` pasado | Se borran también al volver a renombrarse |
| Notificaciones | Leídas de más de 90 días; cualquiera de más de 180 | Al abrir la propia bandeja (`pruneNotifications`) |
| Medición de compartir (`share_event`) | Más de 12 meses | Tras cada registro nuevo (`pruneShareEvents` con `after()`) |

Imprime cuántas filas borró de cada tipo. Respeta los límites por sentencia de `docs/06-operations/slow-queries.md`.

Las promesas de la política de privacidad (notificaciones y medición de compartir) se cumplen ya en código; el job las
extiende a las bandejas que nadie abre y a los periodos sin actividad. `pnpm run db:cleanup-sessions` sigue existiendo y
cubre solo sesiones y tokens de contraseña y verificación.

Hoy no está programado en ningún servidor: cuando lo haya, el scheduler del entorno lo invoca con `DATABASE_URL`.
