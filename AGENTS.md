# AGENTS.md

Toda la documentación (producto, dominio, arquitectura, datos) vive en `/docs` —
empezar por `/docs/README.md` antes de tocar código. Código y comentarios en español.

## Comandos

- **Setup:** `cp .env.example .env` (completar `DATABASE_URL` y
  `MUSICBRAINZ_USER_AGENT`), `pnpm install`, `pnpm run db:migrate`, `pnpm run dev`.
- `pnpm run dev` corre Turbopack (`pnpm run dev:webpack` para comparar); el build, el CI y los E2E siguen con webpack. Tailwind solo
  busca clases en `src/` (ADR 0075, `docs/06-operations/dev-server.md`).
- `pnpm run typecheck` — `tsc --noEmit` sobre el proyecto completo, no solo el
  archivo tocado: valida contra `.next/types/` y es lo único que detecta firmas
  viejas de rutas dinámicas de Next 15.
- `pnpm run lint`, `pnpm run build`.
- `pnpm run check:shutdown` — tras `build`: arranca el servidor de producción, le manda `SIGTERM` y comprueba el drenaje
  (readiness 503, aviso previo, salida antes del plazo; ADR 0069). Lo corre el job `build` del CI.
- `pnpm run verify` — verificación local de un cambio: aplica `REVIEW.md` al diff y corre `typecheck`, `lint` y los tests relacionados con el diff
  (`-- --full` suma `build`; `-- --smoke a,b` suma smoke tests, solo contra una BD de scratch). Deja constancia en `.verify/`
  para sellar el commit. El skill `verify` (`.claude/skills/verify/`) lo amplía con smoke tests y recorrido en el navegador.
  Un hook `Stop` del proyecto (`.claude/settings.json`) corre `typecheck` y `lint` al terminar si hay cambios de código y, tras
  3 rondas fallidas, deja de insistir y pide ayuda humana. Detalle y gate de commit: `docs/06-operations/verification.md`.
- Tests de propiedades (`*.property.test.ts`, `fast-check`): corren con `pnpm test` con semilla fija; si fallan imprimen la semilla y el contraejemplo
  (`FC_SEED=<semilla> pnpm exec vitest run <archivo>`). Solo sobre funciones puras; `fast-check` no se importa fuera de los tests. Detalle en
  `docs/06-operations/verification.md`.
- `pnpm run smoke:ci` — los smoke tests de `scripts/smoke-lib/ci-list.ts` en orden, contra una BD de scratch (la misma lista que corre el job `integration`
  del CI con un Postgres efímero). Los smoke tests nuevos usan `runSmoke` (`scripts/smoke-lib/run.ts`): código de salida fiel, limpieza en `finally`.
  `chaos-external` y `chaos-db` prueban la tolerancia a fallos (MusicBrainz/Wikimedia caídos o colgados, cola saturada, pool agotado, bloqueos,
  conexiones terminadas) con `scripts/smoke-lib/chaos.ts`; comparan resultados y orden, nunca milisegundos (ADR 0074, `testing-strategy.md`).
- `pnpm run test:e2e` — flujos críticos en el navegador (Playwright), contra una BD de scratch y un build de producción sin salida a
  internet; rúbrica en `docs/05-features/feature-map.md`. No forma parte de `pnpm test` ni del hook `Stop`. Si cambias un flujo, actualiza el
  feature map y su test en el mismo cambio. Incluye `e2e/a11y.e2e.ts`: axe sobre las páginas y los menús abiertos (`docs/06-operations/accessibility.md`,
  con las reglas de color, nombres y zonas táctiles). Texto petróleo: `text-petrol-text`. `E2E_DEVICE=android|iphone|safari` corre los flujos en
  otro dispositivo, uno por corrida (`docs/06-operations/testing-strategy.md`).
- `pnpm run load -- <escenario>` — pruebas de carga con k6 (binario aparte; `smoke`, `load`, `stress`, `spike`, `soak`, ADR 0095)
  contra `next start` sin salida a internet, sobre una base dedicada `…loadtest…` (nunca la real ni la de scratch). La primera vez,
  `pnpm run load -- --setup` crea, migra y siembra esa base. Solo a mano o por `workflow_dispatch`, nunca en `pnpm test` ni en el CI de
  cada push. Resultados en `load/.results/`; la línea base y cómo leerla en `docs/06-operations/load-testing.md`.
- `pnpm run db:restore-drill` — restaura la última copia diaria en una base aparte y la compara con la original, que solo se lee (`-- --exact`:
  copia nueva, todo idéntico). Detalle en `docs/06-operations/backup-restore.md`.
- `pnpm run db:migration-drill` — aplica las migraciones pendientes sobre una copia de la base principal, que solo se lee, y comprueba datos,
  bloqueos y esquema final. Correrlo antes de aplicar una migración nueva a la base real (`docs/06-operations/migrations.md`).
- `pnpm run api:contracts` — regenera `src/lib/api/contracts/manifest.json` (qué esquema zod usa el cliente para cada ruta y método, ADR 0073).
  Correrlo tras añadir o cambiar una llamada a `apiFetch`; `manifest.test.ts` falla si quedó viejo. Cada respuesta de un route handler en los tests y
  de los E2E se valida contra ese esquema: los mocks de servicios devuelven datos con la forma real (`sampleOf(Schema, overrides)` de
  `src/test/contract-fixtures.ts`, ids con `testUuid`). Una ruta que el cliente no llama va a `src/lib/api/contracts/uncovered.ts` con su motivo.
  Detalle y contratos de proveedor (MusicBrainz/Wikimedia/ListenBrainz): `docs/06-operations/contract-testing.md`.
- `pnpm run i18n:client-messages` — regenera `src/i18n/client-messages.json` (qué textos recibe el
  cliente en cada ruta, ADR 0048). Correrlo tras tocar un componente cliente que use
  `useTranslations` o al crear una página; `src/i18n/client-messages.test.ts` falla si quedó viejo.
- CI corre, en este orden: `pnpm install --frozen-lockfile && typecheck && lint && test && build`
  (`.github/workflows/ci.yml`). No corre migraciones.
- La verificación de integración manual son los smoke tests en `scripts/`
  (requieren Postgres real vía `DATABASE_URL`; mockean
  `global.fetch`, no salen a internet real):
  `smoke-test-google-oauth.ts` además mockea `next/headers` (cookie jar en
  memoria) para ejercitar los route handlers reales de OAuth fuera de Next, y
  setea credenciales de Google falsas en `process.env` — no necesita una app
  OAuth real; cubre alta nueva, identidad existente, email colisionado,
  `email_verified=false` y retorno a `/<locale>/search` (ver `auth.md` sección 6).

```bash
  npx tsx --env-file=.env scripts/smoke-test-*.ts
```

`src/db/index.ts` lee `DATABASE_URL` directo de `process.env` — sin
`--env-file=.env` el script falla aunque `.env` exista.
Correr `smoke-test-ingestion.ts` primero: `smoke-test-routes.ts` y otros
necesitan datos ya poblados (ej. un artista "Pink Floyd" existente).
`smoke-test-ingestion.ts` exige una BD de scratch **virgen** (aborta si Pink
Floyd ya tiene la discografía sincronizada): no es idempotente y forzar el
reset marcaría discos reales como fuera de la discografía. `smoke-test-routes.ts`
stubea `next/server.after` y elige su release-group por mbid, así que no depende
de cuál de las filas con el mismo título haya en la BD.

> **⚠️ Los smoke tests ESCRIBEN fixtures en la BD y contaminan el catálogo.**
> Mockean `global.fetch`, así que ingieren datos sintéticos (mbid falsos, álbumes
> de prueba) y, en el caso de `smoke-test-ingestion.ts`, marcan el artista con
> `discography_synced_at` — dejándolo "congelado" con datos falsos y evitando que
> la app re-ingiera la discografía real desde MusicBrainz (incidente real con
> Pink Floyd en 2026-08).
> **Por defecto los smoke tests ABORTAN** (`scripts/assert-smoke-allowed.ts`,
> fail-closed): hay que habilitarlos explícitamente con `ALLOW_SMOKE_ON_REAL_DB=1`,
> idealmente contra una **BD de scratch** (otro `DATABASE_URL`). Si se usó la BD
> real, **resetear** los artistas tocados antes de cerrar:
>
> - `UPDATE artist SET discography_synced_at = NULL WHERE name = '<artista>';`
> - borrar los `release_group` sintéticos creados (mbid `*-0000-4000-8000-*` o
>   ajenos a la discografía real).
>
> Cada smoke test crea fixtures con un prefijo propio (MBID `5e0ce000-…` o usernames `smoke_*`) y
> los borra al terminar, también si falla. Qué crea cada uno y la sentencia de limpieza si se
> interrumpió está en `docs/06-operations/smoke-tests.md`: aplicar la del script tocado si se usó
> la BD real.

## Base de datos / migraciones

- Migraciones SQL a mano, numeradas en `/drizzle/`, aplicadas en orden por
  `pnpm run db:migrate` y registradas en `_migrations`. **Nunca editar un `.sql`
  ya aplicado** — un cambio de esquema va en un archivo nuevo.
- **No usar `drizzle-kit generate`** (ver ADR 0005); `drizzle.config.ts` solo
  sirve para `drizzle-kit studio` / introspección puntual.
- Cambiar el esquema = nuevo archivo `NNNN_descripcion.sql` + espejo manual en
  `src/db/schema.ts` (que exporta los tipos `*Row` que usa el resto del
  código) + actualizar `docs/03-data/sql-model.md`.
- Tablas en singular y `snake_case`; PK siempre `UUID` (ADR 0003); `mbid` de
  MusicBrainz como columna única para upsert idempotente; `updated_at` lo
  mantiene un trigger — nunca actualizarlo a mano desde la app.
- Los códigos de error de Postgres se leen con `pgErrorCode` / `isUniqueViolation` (`src/db/errors.ts`): drizzle
  envuelve el error y el `code` queda en `cause` (ESLint lo exige). No loguear `error.message` de una consulta en la base: usar
  `safeErrorMessage` (el de drizzle trae los parámetros).
- `src/db/query-counter.ts` cuenta las consultas por petición: en `next dev` avisa en consola (`[db] … posible N+1`) cuando
  una misma sentencia se repite; un aviso nuevo tras un cambio se corrige (consulta por lote), no se ignora.
  `countQueries(fn)` mide un flujo desde un script. Detalle en `docs/06-operations/verification.md`.
- Reglas de negocio críticas (coherencia estrellas↔detallada, unicidad de
  rating por usuario/objetivo) viven como `CHECK`/índices únicos parciales en
  SQL, no solo en la capa de aplicación — no relajarlas "para simplificar".

## Arquitectura (resumen)

- Patrón central (`src/services/catalog/`, "cacheo bajo demanda"): consultar
  la base propia primero; solo si falta, pedir a MusicBrainz y cachear el
  resultado. Aplica también a artistas "stub" (`type='unknown'`, créditos de
  feat. no visitados aún).
- `src/services/musicbrainz/client.ts` es el **único** punto de salida a
  MusicBrainz: cola de rate limit (≥1.1s entre requests) y exige
  `MUSICBRAINZ_USER_AGENT` o lanza error. No construir URLs de MusicBrainz en
  otro lugar. La cola tiene backpressure (ADR 0065): el trabajo en segundo plano de los servicios
  del catálogo se programa con `scheduleBackground` (`@/lib/background`), no con `after()` directo
  (ESLint lo exige), y se descarta bajo carga; lo que una persona espera pasa primero y falla rápido.
  El turno de las tres APIs externas y el rate limiting de entrada se comparten entre instancias en
  Postgres (ADR 0067, `src/db/shared-limits.ts`); `consumeAuthAttempt` es asíncrona y ESLint exige el `await`.
- `src/services/wikimedia/client.ts` es el **único** punto de salida a Wikidata,
  Wikipedia y Commons (perfil de artista, ADR 0021): exige `WIKIMEDIA_USER_AGENT` o
  lanza error, y serializa las requests. Solo se llega a Wikidata desde la relación
  `wikidata` que declara MusicBrainz, nunca buscando por nombre. La foto del artista
  sale solo de Commons con licencia libre verificada, nunca de la miniatura de un
  resumen de Wikipedia.
- `src/services/listenbrainz/client.ts` es el **único** punto de salida a
  ListenBrainz (calendario de lanzamientos de Inicio, ADR 0029): exige
  `LISTENBRAINZ_USER_AGENT` o lanza error. El feed vive en
  `release_calendar_entry`, aparte del catálogo: solo lo que se muestra entra como
  stub de release-group. `scripts/sync-release-calendar.ts` fuerza la sincronización.
- `src/services/cover-art.ts` solo genera miniaturas 250px — nunca resolución
  completa (decisión de licencia documentada en `docs/03-data/data-licensing.md`,
  no solo optimización). No construir URLs de carátula a mano en otro lugar.
  `src/services/catalog/cover-mirror.ts` mantiene el espejo propio en el
  storage (ADR 0018), con scripts operativos `scripts/{backfill,revalidate}-cover-mirror.ts`
  y `scripts/takedown-cover.ts`.
- Todo route handler se envuelve con `src/lib/with-error-handling.ts` →
  respuesta uniforme `{ error, code }` ante excepciones no controladas
  (`docs/04-api/errors.md`). También abre el contexto de la petición (`requestId`, `x-request-id`) y mide latencia.
- Toda ruta y método de la API se clasifica por quién puede llamarla en `scripts/smoke-lib/access-matrix.ts` (un test lo exige). Si nombra
  un recurso con dueño (`owned`) o una clave compartida (`scoped`), suma su caso a `scripts/smoke-test-access-matrix.ts`: un pedido válido
  que al dueño le funciona y a otra cuenta no. Detalle en `docs/06-operations/access-matrix.md`.
- Registro y métricas (ADR 0071, `docs/06-operations/observability.md`): en el servidor se registra con `log` de
  `@/lib/log` (ESLint prohíbe `console` en `src/`), con campos en vez de datos en el mensaje (`log.error("…", { error })`)
  y sin datos personales en el texto. Una métrica nueva se define con `@/lib/metrics` y etiquetas de valores acotados (nunca
  ids ni URLs); si una alerta de `docs/06-operations/observability-alerts.yml` la usa, un test exige que exista.
- Los route handlers leen el cuerpo con `readJsonBody` / `readBodyText` / `readBodyBytes`
  (`src/lib/http/request-body.ts`, tope de tamaño; ESLint prohíbe `request.json()`). Headers de seguridad,
  auditoría de dependencias y pendientes de seguridad: `docs/06-operations/security.md`.
- En Next 15, `params` de rutas dinámicas es `Promise<{ id: string }>` —
  `await params` obligatorio. Ningún smoke test detecta esto si mockea el
  input a mano; solo `tsc --noEmit`/`next build` lo atrapan (ver
  `docs/02-architecture/code-walkthrough.md`).

## Ramas, worktrees y commits (trabajo en paralelo)

Cuando haya varios agentes trabajando en paralelo:

- Cada agente trabaja en su propio **Git worktree** y en su propia rama creada desde `main`.
- Prefijos de rama: `feature/<slug>`, `fix/<slug>`, `chore/<slug>`, `docs/<slug>`.
- Nunca trabajar simultáneamente en el mismo working tree con otro agente.
- Nunca hacer checkout de otra rama dentro del worktree asignado a otro agente.
- Nunca commitear directamente a `main`.
- Cada agente es responsable únicamente de los cambios y commits que él mismo haya generado.
- Si aparecen cambios sin commitear que no fueron generados por el agente actual, no modificarlos, no commitearlos y no intentar "rescatarlos". Avisar al usuario.
- Solo crear commits o hacer push cuando el usuario lo solicite explícitamente.
- Los mensajes de commit deben estar en inglés y seguir Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, etc.).
- No añadir manualmente trailers de coautoría que atribuyan el trabajo a otro agente, modelo o persona que no haya participado realmente en el commit.
- La identidad Git (`user.name` / `user.email`) debe permanecer configurada con la identidad del usuario.

## Workflow de cambios

- Cambios no triviales se gestionan con OpenSpec: `openspec/` + comandos
  `.opencode/commands/opsx-*` (propose → explore → update → apply → archive).
  Esto planifica el cambio — no sustituye actualizar `/docs`.
- **Toda modificación de código que afecte una regla de negocio
  (`business-rules.md`), el modelo de dominio (`domain-model.md`), un
  contrato de API (`04-api/contracts.md`/`errors.md`) o una decisión de
  arquitectura, debe actualizar ese documento en el mismo cambio, no
  después** — con o sin OpenSpec de por medio.
- Convenciones de nombres/formatos en `docs/02-architecture/conventions.md`;
  decisiones de arquitectura en `docs/02-architecture/adr/` — un ADR nuevo se
  agrega, nunca se reescribe uno existente.
- Si el código y `/docs` contradicen, el código real + el ADR más reciente
  mandan, y la inconsistencia se corrige en la documentación (ver ADR 0006).
- No introducir dependencias nuevas sin justificación explícita en el cambio.

## Páginas informativas y legales (obligatorio al cambiar funcionalidades)

Acerca de, Fuentes de datos, Ayuda, Directrices, Términos, Privacidad y Cookies (`/about`, `/about/data-sources`,
`/help`, `/guidelines`, `/terms`, `/privacy`, `/cookies`) son una promesa pública sobre lo que la aplicación hace.
Texto en `messages/{es,en}/{info,legal}.json`; registro, fechas y estado de revisión legal en `src/lib/info-pages.ts`;
guía completa y mapa de "qué cambio obliga a tocar qué página" en `docs/05-features/info-pages.md` (ADR 0060).

- **Si implementas o modificas una funcionalidad que afecte lo que esos textos afirman, actualízalos en el mismo cambio**:
  datos personales o su visibilidad/retención/borrado, cookies o `localStorage`, sesión y seguridad, proveedores externos,
  fuentes de datos y licencias, carátulas/fotos, moderación y reportes, funciones que la Ayuda describe, edad, correos que se
  envían. Mantén la lógica, el tono y la estructura ya escritos; no los reescribas desde cero.
- Cambia **ambos idiomas** (mismas secciones, listas, filas y enlaces: un test lo exige), actualiza la fecha de la página en
  `INFO_PAGES` y, si resuelves un punto de la sección "Por definir", quítalo de ella.
- **No inventes** políticas, plazos, garantías, certificaciones ni medidas de seguridad. Si falta información (entidad legal,
  jurisdicción, proveedor, plazo), agrégala a "Por definir" en vez de afirmarla.
- Una cookie nueva debe aparecer en la tabla de `/cookies`; un test compara esa tabla con las cookies que define el código.
- No se enlaza `/about/data-sources` desde el pie: el pie solo conserva la atribución corta que exige la licencia
  (`docs/03-data/data-licensing.md`).
- `pendingLegalReview` pasa a `false` solo cuando una persona con criterio legal revisó el documento.

## Antes de dar un cambio por terminado

- [ ] `pnpm run typecheck && pnpm run lint && pnpm run build` pasan.
- [ ] `pnpm run verify` pasa sobre el árbol final (incluye los ítems de `REVIEW.md` que dispara el diff: un ítem en `FALLA`
      se corrige; uno en `REVISAR` se revisa contra su Check). Un test inestable no se reintenta ni se le pone `sleep`: se
      arregla la causa o se elimina documentando el motivo.
- [ ] El mensaje de commit lleva el trailer `Verified: …` con lo que realmente pasó (`node --import tsx scripts/verify/seal.ts
      --suggest` lo propone) o `Verified: none: <motivo>`. Es independiente de las líneas de atribución, que siguen las reglas de
      la sección de commits. El gate está en modo `observe` (solo registra); se activa con `pnpm run verify:hooks`.
- [ ] Si se tocó `catalog/` o `musicbrainz/`, se corrieron los smoke tests
      relevantes contra una **BD de scratch** (`DATABASE_URL` distinto +
      `ALLOW_SMOKE_ON_REAL_DB=1`); si se usó la BD real, se **resetearon los
      artistas tocados y se borraron los fixtures** antes de cerrar (ver
      `docs/06-operations/smoke-tests.md`).
- [ ] Si se tocó el esquema, hay un `.sql` nuevo (no editado) + `schema.ts`
      sincronizado, y `pnpm run db:migration-drill` pasa.
- [ ] Si se tocó un contrato de `/api/catalog/*`, `docs/04-api/contracts.md` y/o
      `errors.md` quedaron actualizados en el mismo cambio.
- [ ] Si el cambio afecta una regla de negocio, el modelo de dominio, un
      contrato de API o una decisión de arquitectura, el documento
      correspondiente en `/docs` quedó actualizado en el mismo cambio.
- [ ] Si el cambio afecta lo que dicen las páginas informativas o legales (datos personales, cookies, proveedores,
      fuentes de datos, moderación, funciones de la Ayuda), el texto en `messages/{es,en}/{info,legal}.json` y su fecha en
      `src/lib/info-pages.ts` quedaron actualizados en el mismo cambio.
