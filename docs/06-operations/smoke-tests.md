# Smoke tests: fixtures y limpieza

Catálogo por script de los fixtures que crea cada smoke test en `scripts/`, el prefijo con que
se reconocen y la sentencia de limpieza si la corrida se interrumpió. La regla general (los smoke
tests abortan salvo `ALLOW_SMOKE_ON_REAL_DB=1`, preferir una BD de scratch y resetear los artistas
tocados) vive en `AGENTS.md`.


## Ejecución común (`scripts/smoke-lib/`) y job de CI

Los smoke tests migrados usan `runSmoke` (`scripts/smoke-lib/run.ts`): el **código de salida refleja el resultado** (antes varios imprimían
"❌" y terminaban en 0), la limpieza de fixtures corre en un `finally` (antes de empezar, para reintentar tras una corrida interrumpida, y siempre al
terminar, también si el script falló) y los que exigen una BD virgen lo declaran con `pristineCheck`. Migrados: `ingestion`, `routes`, `new-endpoints`,
`artist-by-id`, `unknown-enrichment` y `discography-cache` (estos tres dejaban su fixture sin borrar). El resto ya tenía su propio `try/finally`
y se migra a medida que se toca. Cada script nuevo debe llamar a `assertSmokeAllowed()` primero (`REVIEW.md`, R10) y usar `runSmoke`.

`pnpm run smoke:ci` (`scripts/smoke-lib/ci.ts`) corre en orden la lista `scripts/smoke-lib/ci-list.ts` contra `DATABASE_URL`, solo si el nombre de la BD es
de scratch, y resume el resultado. Es lo que ejecuta el job `integration` de `.github/workflows/ci.yml`: un Postgres 18 efímero (`music_platform_ci`), las
migraciones con `tsx src/db/migrate.ts` y la lista. No toca el job `build`. `ingestion` va primero porque puebla Pink Floyd y `routes` y `new-endpoints` leen
esos datos; exige BD virgen, algo que el servicio efímero garantiza. `ALLOW_SMOKE_ON_REAL_DB=1` lo pone el runner solo a sus procesos hijos.

### Auditoría (2026-11-18, PostgreSQL 18, BD virgen recién migrada, sin `.env`)

Los 41 smoke tests se corrieron uno por uno. La corrida destapó que **`ingestion` estaba roto** (su mock de la búsqueda de artistas no llevaba
`limit`/`offset`, ni `url-rels`, ni el browse de ediciones: MusicBrainz se pide distinto desde varios cambios atrás) y, con él, `routes` y `new-endpoints`; se
actualizaron los mocks. `membership-sync` tenía el mismo defecto (`inc=artist-rels+url-rels`), también corregido.

| Resultado | Smoke tests |
|---|---|
| **En el CI (68)** | `ingestion`, `routes`, `new-endpoints`, `artist-by-id`, `recording-search`, `unknown-enrichment`, `discography-cache`, `album-editions`, `personnel-credits`, `artist-profile`, `artist-lineup`, `artist-discography`, `membership-sync`, `catalog-reports`, `manual-releases`, `artist-photo-suggestions`, `catalog-corrections`, `concert-videos`, `mb-index`, `mb-index-search`, `security-events`, `shared-limits`, `account-settings`, `email-verification`, `google-oauth`, `keep-signed-in`, `password-reset`, `social`, `comment-likes`, `comment-replies`, `artist-comment-topics`, `comment-box`, `content-language`, `notifications`, `diary-social`, `share-relation`, `share-user-content`, `profile-access`, `access-matrix`, `artist-tier-lists`, `duels`, `brackets`, `tournaments`, `musician-tournaments`, `play`, `my-games`, `collection-search`, `collection-spines`, `home-tier-lists`, `tier-list-kinds`, `bracket-groups`, `winner-stays`, `versus`, `official-tournaments`, `entrant-sources`, `leagues`, `live`, `live-versus`, `listen-links`, `concerts`, `community-concerts`, `shared-concerts`, `genres`, `music-awards`, `explore-collections`, `phase4`, `chaos-external`, `chaos-db` (2026-12-06, ADR 0074; `comment-box` desde 2026-12-08; `artist-tier-lists` desde 2026-12-09; `duels` y `brackets` desde 2026-12-10; `tournaments`, `play`, `bracket-groups` y `leagues` desde 2026-12-11; `live` desde 2026-12-12; `my-games` desde 2026-12-13; `collection-search` y `collection-spines` desde 2026-12-14; `profile-access` desde 2026-12-17; `official-tournaments` desde 2026-12-22; `entrant-sources` desde 2026-12-22; `access-matrix` desde 2026-12-29; `content-language`, `mb-index` y `mb-index-search` desde 2026-12-30) |
| **Pasan, fuera del CI por fallar ante un umbral de tiempo (7)** | `community-activity`, `concert-links-tours`, `diary`, `discography-lamina`, `release-calendar`, `tier-laminas`, `year-laminas`: miden con `performance.now()` y fallan por encima de un presupuesto de milisegundos, una fuente de intermitencia en un runner compartido. Para entrar, aplicar el mismo criterio que `notifications` (avisar sobre el presupuesto, fallar solo a 5×) |
| **Pasa, fuera del CI por lentitud (1)** | `top-laminas` (~150 s) |

#### Reparados (2026-11-18)

Los cuatro que fallaban sobre una BD virgen se repararon y entraron al CI (más cuatro que se habían excluido por error: `community-concerts`, `email-verification`,
`keep-signed-in` y `password-reset` no miden tiempos; `Date.now() - x` se usa para fabricar fechas pasadas, no para medir, y la regla del test de la lista ahora solo
mira `performance.now()`/`hrtime`):

- **`recording-search`**: sus mocks eran de antes de `speed-up-search`. Las apariciones de una canción ya no se piden con un browse `/release?recording=`: vienen
  embebidas (`releases`) en la búsqueda de recordings. El mock las embebe y la comprobación pasó de «un browse por versión» a «ningún browse de ediciones». Además migró a
  `runSmoke` con una limpieza por MBID (antes borraba al final y dejaba fixtures si fallaba).
- **`notifications`**: el contador exigía < 10 ms, una medida que depende de la máquina (12,13 ms en una corrida cargada sin que hubiera regresión). Ahora descarta una
  corrida en frío, toma la mejor de 20, **avisa** entre 10 y 50 ms y **falla desde 50 ms** (5× el presupuesto del diseño: lo que delataría un índice perdido o un N+1).
- **`explore-collections`**: «Un disco por década» necesita álbumes de estudio de al menos 6 décadas; sus fixtures caían todos en los 2000 y el resto lo ponía el catálogo
  real, que una BD virgen no tiene. Ahora siembra 6 álbumes de otras décadas (MBID `5e0ce000-…-0000000006d*`, borrados en su limpieza). También arrastraba una categoría de
  premio de género sin el campo que exige desde la migración `0072` (`chk_award_category_genre_field`).
- **`account-settings`**: la identidad musical valida que cada género exista como estilo de la taxonomía (`post-punk`, `jazz`). En una BD virgen no existen: el script
  crea los que falten (MBID `5e0ce000-…-0000000007a0/1`) y borra solo los que creó, sin tocar una taxonomía real cargada.

> Windows: un `process.exit` con el pool de Postgres abierto hace que Node aborte a veces (código 3221226505) después de haber pasado todo. `runSmoke` cierra el
> pool y deja salir al proceso; los scripts sin migrar pueden mostrar ese código en una máquina Windows aunque el resultado sea correcto (en Linux/CI no ocurre).

## Fixtures por script

- `smoke-test-chaos-external.ts` (ADR 0074) crea el artista sintético «Zyxqchaos Ensemble» (MBID
  `5e0ce000-0000-4000-8000-0000000c4a02`) y lo borra al terminar, también si falla. Inyecta fallos en `fetch`: MusicBrainz 503,
  sin red o colgado, Wikimedia caído y cola saturada. Tarda ~1 min. Si se interrumpió:
  `DELETE FROM artist WHERE mbid = '5e0ce000-0000-4000-8000-0000000c4a02';`
- `smoke-test-chaos-db.ts` (ADR 0074) crea el artista sintético «Chaosdb Fixture» (MBID `5e0ce000-0000-4000-8000-0000000c4a01`) y
  lo borra al terminar, también si falla. Baja los límites del pool por entorno (2 conexiones, sentencia 2 s, bloqueo 1 s) y
  provoca los fallos desde una conexión aparte, con `application_name` `smoke-chaos-admin`:
  - pool agotado;
  - `pg_sleep`;
  - `LOCK TABLE artist IN ACCESS EXCLUSIVE MODE` durante ~1 s;
  - `pg_terminate_backend` sobre conexiones del propio pool.

  Solo contra una BD de scratch. Si se interrumpió:
  `DELETE FROM artist WHERE mbid = '5e0ce000-0000-4000-8000-0000000c4a01';`

- `smoke-test-manual-releases.ts` (migración 0104, `add-manual-releases`) crea artistas sintéticos (MBID
  `5e0ce000-0000-4000-8000-00000da7a0*`), discos acreditados a ellos y usuarios `smoke_mr_*`, y los borra al terminar, también si
  falla. Verifica los `CHECK`, el alta sin salir a la fuente, la edición, borrar y ocultar, el cierre de un «Falta un disco»,
  que la sincronización no toque el disco, las coincidencias y la vinculación con MusicBrainz simulado. Si se interrumpió, volver
  a correrlo (limpia antes de empezar) o limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_mr_%';` y después, para los artistas con ese prefijo, sus `release_group`
  (por `credit`), sus `recording` y el `artist`. En el CI.
- `smoke-test-catalog-corrections.ts` (migración 0108, `add-protected-catalog-corrections`) crea artistas, álbumes y
  grabaciones sintéticos (MBID `5e0ce000-0000-4000-8000-00000c0ec7*`), un disco a mano con fuente
  `https://example.test/manual` y usuarios `smoke_cc_*`, y los borra al terminar, también si falla. Verifica que ningún
  camino de escritura pise un dato corregido, revisar, mantener, quitar, el cierre de un reporte corrigiendo y las búsquedas,
  con MusicBrainz simulado. Si se interrumpió, volver a correrlo (limpia antes de empezar): las filas de
  `catalog_correction` retienen a las fichas (`RESTRICT`) y se borran primero. En el CI.
- `smoke-test-concert-videos.ts` (migración `0110`, `add-concert-videos-phase1`) crea un artista sintético (MBID
  `5e0ce000-0000-4000-8000-fb00000000*`), tres discos suyos y usuarios `smoke_video_*`, y los borra al terminar (también si
  falla). Si se interrumpió, volver a correrlo (limpia antes de empezar).
- `smoke-test-artist-photo-suggestions.ts` (migración `0106`, `add-artist-photo-suggestions`) crea artistas sintéticos (MBID
  `5e0ce000-0000-4000-8000-fa…`), cuentas `smoke_photo_*` y sus reportes; Commons y Wikidata van mockeados. Al terminar, o
  a mano: borrar las `app_user` `smoke_photo_%` (quita sus reportes), las filas de `catalog_curation_action` cuyo
  `target_id` sea uno de esos artistas, y después los `artist` con `mbid LIKE '5e0ce000-0000-4000-8000-fa%'`. En el CI.
- `smoke-test-catalog-reports.ts` (migración 0101, `add-catalog-data-reports`) crea artistas, álbumes y grabaciones sintéticos
  (MBID `5e0ce000-0000-4000-8000-00000ca7a0*`) y usuarios `smoke_cr_*`, y los borra al terminar, también si falla. Verifica los
  `CHECK` y el único parcial de abiertos, el tope diario, el doble cierre, el aviso, la exportación y la actualización forzada de un
  álbum y de un artista con MusicBrainz simulado. Si se interrumpió, volver a correrlo (limpia antes de empezar) o limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_cr_%'; DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000ca7a0%';
  DELETE FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000ca7a0%'; DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000ca7a0%';`
  (en ese orden: borrar las cuentas quita sus reportes, que referencian el catálogo con `RESTRICT`). En el CI.
- `smoke-test-recording-search.ts` crea un artista, dos grabaciones y dos álbumes sintéticos (MBID `aaaaaaaa-0000-4000-8000-9100000000*`,
  `bbbbbbbb-…`, `cccccccc-…` y `dddddddd-…`) y los borra al terminar con una limpieza por MBID, también si falla. Si se interrumpió, volver a correrlo
  (limpia antes de empezar).

- `smoke-test-unknown-enrichment.ts` / `smoke-test-artist-by-id.ts` crean un
  stub "Farruko" (`9b90d5a6-8b3f-4e2d-9f11-7e0c0d3a1a01`) y
  `smoke-test-discography-cache.ts` un artista de prueba — borrarlos si se
  corrió en la BD real.
- `smoke-test-social.ts` crea tres usuarios `smoke-social-*` (público, privado
  y seguidor) y los borra al terminar; si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke-social-%';`.
- `smoke-test-diary.ts` crea un usuario `smoke-diary-*` y un artista sintético `Smoke Diary Artist *` (con una foto de
  prueba) y los borra al terminar, también si falla (primero sus escuchas y pendientes). Si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke-diary-%'; DELETE FROM artist WHERE name LIKE 'Smoke Diary Artist %';`
  (el `ON DELETE CASCADE` limpia escuchas y pendientes). Verifica el ciclo de una escucha (nace `private`, contexto
  inferido, ampliación, borrado, independencia con la valoración) y, desde `redesign-diary-page`, contra Postgres real:
  que el año y el mes se cuentan en la zona `tz` (una escucha de las 22:00 del 30/9 en America/Santiago cae en
  septiembre con la zona y en octubre en UTC, también en los meses disponibles), la foto del artista y la carátula del
  álbum de una canción (usa, sin escribirla, una canción del catálogo con carátula; si no hay, lo avisa y lo omite),
  `inWantToListen` y que una página de 20 entradas se lee en menos de 50 ms.
- `smoke-test-password-reset.ts` crea dos usuarios `smoke-reset-*` (con
  contraseña local y solo-Google) y los borra al terminar; el `ON DELETE
  CASCADE` limpia sus tokens y sesiones. Si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke-reset-%';`. Mockea el
  transporte de email capturando el token del adaptador `console`; no envía
  correo real.
- `smoke-test-security-events.ts` crea un usuario `smoke_secev_*` y lo borra al terminar (el `ON DELETE CASCADE`
  borra sus eventos). Si se interrumpió, limpiar con `DELETE FROM app_user WHERE username LIKE 'smoke_secev_%';`.
  Cubre el login fallido registrado (y no contra una cuenta inexistente), el `CHECK` de tipos, la retención de 90 días y
  el borrado con la cuenta. Está en el CI.
- `smoke-test-shared-limits.ts` (migración `0105`, ADR 0067) crea claves de rate limiting `smoke_shared:*` (guardadas por
  hash) y servicios `smoke_shared_*` en `external_rate_slot`, y los borra al terminar. Si se interrumpió, limpiar con
  `DELETE FROM external_rate_slot WHERE service LIKE 'smoke_shared_%';` (sus claves de `auth_rate_limit` vencen en segundos y
  las borra la limpieza de vencidos). Cubre la ventana deslizante de `consume_rate_limit`, que la clave se guarda como SHA-256,
  la limpieza y el borrado por clave, y que reservas simultáneas de `reserve_rate_slot` salen espaciadas. Está en el CI.
- `smoke-test-mb-index-search.ts` (`docs/03-data/musicbrainz-local-index.md`) crea `<esa base>_smoke_search_mbindex` y guarda stubs con mbid
  `5e0ce0d0-…` en la base de `DATABASE_URL`; borra las dos cosas al terminar. Si se interrumpió:
  `DROP DATABASE IF EXISTS "<base>_smoke_search_mbindex";`,
  `DELETE FROM release_group WHERE mbid::text LIKE '5e0ce0d0-%';` y `DELETE FROM artist WHERE mbid::text LIKE '5e0ce0d0-%';`.
- `smoke-test-mb-index.ts` (`docs/03-data/musicbrainz-local-index.md`) no escribe en la base de `DATABASE_URL`: crea al lado
  `<esa base>_smoke_mbindex` y `<esa base>_smoke_mbindex_dest`, y el rol sin acceso `smoke_mbindex_reader`, y los borra al terminar. Si se interrumpió, `DROP DATABASE IF EXISTS "<base>_smoke_mbindex";`, lo mismo con `…_dest`, y `DROP ROLE IF EXISTS smoke_mbindex_reader;`. Carga un volcado mínimo
  inventado desde un `.tar.bz2` (necesita `bzip2`), busca artistas y discos, y comprueba que las cargas fallidas (menos filas, tabla que
  falta, columnas distintas, volcado derivado, dos a la vez) dejan respondiendo el índice anterior. Está en el CI.
- `smoke-test-keep-signed-in.ts` crea un usuario `smoke_keep_*` y lo borra al terminar (el `ON DELETE
  CASCADE` limpia sus sesiones). Si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_keep_%';`. Necesita la migración `0058` aplicada.
  Verifica la duración y la renovación por uso de las sesiones mantenidas, que las no mantenidas no se
  renuevan y caducan, la rotación que conserva la elección y que una sesión anterior a la columna
  queda como mantenida. `smoke-test-google-oauth.ts` además cubre `remember=0`, la reautenticación y la intención de Lámina
  (alta nueva y cuenta existente van a armarla, un valor inválido se descarta y el callback no la lee de su query) y la de discografía
  (alta nueva y cuenta existente van a la propia con su usuario, con las dos manda la Lámina, un valor inválido se descarta) y la de año
  (alta nueva y cuenta existente van a su año, con la de discografía manda esa, un valor inválido se descarta).
- `smoke-test-account-settings.ts` crea usuarios `smoke_acct_*` y los borra al terminar (el `ON
  DELETE CASCADE` limpia alias, tokens y sesiones). Si faltan, crea los estilos `post-punk` y `jazz`
  (MBID `5e0ce000-0000-4000-8000-0000000007a0/1`) que exige la identidad musical y borra solo los que creó:
  `DELETE FROM genre WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000007a%';`. Si se interrumpió, limpiar con
  `DELETE FROM user_role_action WHERE actor_id IN (SELECT id FROM app_user WHERE username LIKE
  'smoke_acct_%'); DELETE FROM moderation_action WHERE actor_id IN (SELECT id FROM app_user WHERE username LIKE
  'smoke_acct_%'); DELETE FROM app_user WHERE username LIKE 'smoke_acct_%';` (las dos primeras sentencias
  suelta las filas de auditoría del caso de eliminación bloqueada, que referencian al actor con
  `RESTRICT`). Ejecuta contra Postgres real el SQL que las pruebas unitarias mockean (cambio de
  usuario, cambio de email, contraseña, Google, sesiones, identidad musical y, en la Fase 3, cuenta
  desactivada en todas las superficies, reactivación, exportación y eliminación en cascada) y los datos
  personales opcionales (país, ciudad y pronombres: `CHECK` de la base, los tres estados de pronombres
  y su privacidad según el acceso al perfil). Necesita al menos un álbum en el catálogo.
- `smoke-test-email-verification.ts` crea usuarios `smoke_verify_*` y los
  borra al terminar (el `ON DELETE CASCADE` limpia tokens y sesiones). Si se
  interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_verify_%';`. Captura el
  token de verificación del adaptador `console`; no envía correo real.
- `smoke-test-community-activity.ts` crea usuarios `smoke_act_*` y seis álbumes sintéticos (MBID
  `5e0ce000-0000-4000-8000-0000000ac0xx`) con valoraciones, comentarios, reseñas y bloqueos, y los borra al terminar
  (también si falla; además limpia al empezar los restos de una corrida interrumpida). Si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_act_%'; DELETE FROM release_group WHERE mbid::text LIKE
  '5e0ce000-0000-4000-8000-0000000ac0%';` (el `ON DELETE CASCADE` limpia lo demás). Verifica el riel "Con más
  conversación esta semana" (`listTrendingConversations`: umbral de 2 personas distintas, sin contar respuestas,
  contenido oculto, cuentas desactivadas ni perfiles privados, bloqueo en ambas direcciones por lector, ventana de 7
  días y la lectura sin caché bajo 50 ms), el filtro `kind` de "Recientes" (`listCommunityActivity`) y que
  "Recientes" y el feed (`listFeed`, con un seguimiento sintético) no muestran comentarios ni reseñas ocultos por
  moderación, también con `kind`, y que una reseña restaurada vuelve.
- `smoke-test-comment-likes.ts` crea un artista sintético (MBID `5e0ce000-0000-4000-8000-0000000007c0`) y
  usuarios `smoke_like_*` con sus comentarios y likes, y los borra al terminar (también si falla; el `ON
  DELETE CASCADE` limpia comentarios, likes, bloqueos y restricciones). Si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_like_%'; DELETE FROM artist WHERE mbid::text LIKE
  '5e0ce000%';`. Necesita la migración `0062` aplicada. Verifica el conteo con umbral, `likedByMe`, el orden
  y la cifra de Comentarios populares, que las cuentas desactivadas no cuentan, bloqueos, comentario propio y
  oculto, la suspensión social y las cascadas.
- `smoke-test-duels.ts` (cambio `add-tournaments-phase1`, tramo A) crea tres artistas sintéticos (MBID
  `5e0ce000-0000-4000-8000-00000000d0e1…3`) y usuarios `smoke_duel_*` con duelos, votos y comentarios, y los borra al terminar
  (también si falla). Si se interrumpió, limpiar con `DELETE FROM app_user WHERE username LIKE 'smoke_duel_%';`, después
  `DELETE FROM comment WHERE duel_id IN (SELECT id FROM duel WHERE a_ref IN (SELECT id FROM artist WHERE mbid::text LIKE
  '5e0ce000-0000-4000-8000-00000000d0e%'));`, `DELETE FROM duel WHERE a_ref IN (…mismo subselect…);` y `DELETE FROM artist WHERE
  mbid::text LIKE '5e0ce000-0000-4000-8000-00000000d0e%';`. Necesita la migración `0112` aplicada. Verifica la forma canónica del
  par y su índice único (orden invertido y creaciones simultáneas), el voto único (cambiar y retirar), el reparto solo para quien
  votó, los comentarios con el lado votado del autor, la dirección propia del comentario y el borrado de una cuenta.
- `smoke-test-brackets.ts` (cambio `add-tournaments-phase1`, tramo B) crea seis artistas sintéticos (MBID
  `5e0ce000-0000-4000-8000-00000000b7a1…6`) y un usuario `smoke_bracket_*` con valoraciones y cuadros, y los borra al terminar (también si
  falla; la cascada del usuario limpia cuadros, ítems, elecciones y valoraciones). Si se interrumpió, limpiar con `DELETE FROM app_user WHERE
  username LIKE 'smoke_bracket_%';`, luego los torneos de esos artistas (ver la cabecera del script: desde `0114` sobreviven a los cuadros y
  referencian el catálogo con `RESTRICT`) y `DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7a%';`. Necesita las
  migraciones `0113` y `0114` aplicadas. Verifica el ajuste del tamaño a los participantes, la siembra por las notas del dueño, las elecciones (ganador que no
  llega, cambiar una borra las dependientes), la FK compuesta del ganador, que cambiar la siembra borra las elecciones, la visibilidad
  (nace privado) y la imagen solo texto.
- `smoke-test-tournaments.ts` (cambios `add-tournaments-phase2` y `add-anonymous-tournament-play`, que suma el cuadro de vista previa y guardar lo
  jugado sin sesión: elecciones aplicadas, existente intacto, descartadas si no encajan; y `add-tournament-stats`, las estadísticas por
  participante con cifras conocidas) crea cuatro artistas sintéticos (MBID
  `5e0ce000-0000-4000-8000-00000000b7b1…4`) y siete usuarios `smoke_tourn_*` con cuadros, elecciones, un duelo y un voto, y los borra al terminar (también si falla): primero los
  usuarios, después el duelo y el torneo (sobreviven a los cuadros y referencian el catálogo con `RESTRICT`) y al final los artistas. Si se
  interrumpió, aplicar las sentencias de la cabecera del script. Necesita la migración `0114`. Verifica que crear un cuadro crea su torneo,
  «Arma la tuya» (visibilidad, mismos participantes, el existente, un cuadro por cuenta y torneo en la base), que lo automático no cuenta,
  los triggers que marcan el resultado como viejo, el cuadro de la comunidad desde 3 jugadas, que la moderación y la desactivación dejan de
  contar, el palmarés y los duelos del catálogo, el perfil, la imagen solo texto y que sin cuadros públicos no hay página.
- `smoke-test-musician-tournaments.ts` (cambio `add-musician-tournaments`) crea diez artistas sintéticos (personas, un stub, grupos y
  «varios»; MBID `5e0ce000-0000-4000-8000-00000000b8a0…9`) con formaciones e instrumentos, y tres usuarios `smoke_music_*`, y los borra al
  terminar (también si falla): usuarios, torneos y artistas, en ese orden. Si se interrumpió, aplicar las sentencias de la cabecera del
  script. Necesita la migración `0120`. Verifica las sugerencias por instrumento, quién puede participar, los `CHECK`, la siembra sin notas,
  «Arma la tuya», la comunidad sin nota media, la lista, el palmarés, el perfil, Juegos y las imágenes.
- `smoke-test-leagues.ts` (cambio `add-tournaments-phase5`) crea ocho artistas sintéticos (MBID `5e0ce000-0000-4000-8000-0000000016a1…8`)
  y usuarios `smoke_leagues_*` (uno con rol de moderador y 23 votantes), con ligas `Liga smoke *`, y los borra al terminar (también si
  falla): primero la auditoría de moderación y los usuarios, después las ligas, los duelos y al final los artistas. Si se interrumpió,
  aplicar las sentencias de la cabecera del script. Verifica la migración 0116 (ventana de voto y su trigger, índice parcial del par), el
  cierre perezoso con los puntos T7, la tabla, el límite de ligas en curso, ascenso y descenso, moderación e imagen.
- `smoke-test-live.ts` (cambio `add-tournaments-phase6`) crea ocho artistas sintéticos (MBID `5e0ce000-0000-4000-8000-0000000017a1…8`) y
  usuarios `smoke_live_*` (uno moderador, uno editorial, una cuenta de 5 días y 14 votantes), con torneos `En vivo smoke *`, y los borra al
  terminar (también si falla): primero la auditoría de moderación y los usuarios, después los torneos, los duelos y al final los artistas. Si se
  interrumpió, aplicar las sentencias de la cabecera del script. Verifica la migración 0117, quién puede crear, la ventana de voto, el cierre
  perezoso con sus cuatro criterios (también con dos lecturas a la vez y con dos rondas vencidas), la señal de voto inflado, la moderación, la
  imagen y el guion del video.
- `smoke-test-live-versus.ts` (cambio `add-versus-live`) crea dos artistas y dos discos sintéticos con sus canciones (MBID `5e0ce000-0000-4000-8000-0000000e5a**`)
  y usuarios `smoke_livevs_*`, con duelos `Duelo en vivo smoke *`, y los borra al terminar (también si falla). Si se interrumpió, aplicar las sentencias de la
  cabecera del script. Verifica la migración 0133, qué compite, el tope compartido, el marcador que no sale antes del cierre, el cierre con un cruce empatado, el
  desempate por votos, el empate sin votos, y cómo lo ven la lista de Torneos, Mis juegos, la página del cruce y la imagen.
- `smoke-test-listen-links.ts` (cambio `add-tournament-listen-links`) crea cuatro artistas sintéticos (MBID `5e0ce000-0000-4000-8000-0000000018a1…4`) y
  cuatro usuarios `smoke_listen_*` (uno moderador), con un cuadro, una liga `Liga escuchar smoke *` y un torneo `En vivo escuchar smoke *`, y los borra al
  terminar (también si falla): primero la auditoría de moderación y los usuarios, después los torneos, los duelos y al final los artistas. Si se interrumpió,
  aplicar las sentencias de la cabecera del script. Necesita la migración `0121`. Verifica quién edita, qué se acepta, que «Arma la tuya» ve los
  enlaces, que siguen en la temporada siguiente, que no salen en un duelo directo, reportar, retirar, restaurar y los `CHECK` de la base.
- `smoke-test-entrant-sources.ts` (cambio `add-tournament-entrant-sources`) crea un premio `smoke-entrants-*` con cuatro ceremonias, nueve artistas sintéticos
  (MBID `5e0ce000-0000-4000-8000-00000000b7f1…9`) y un usuario `smoke_entrants_*` con cuatro listas, y los borra al terminar (también si falla). Si se
  interrumpió, aplicar las sentencias de la cabecera del script. Verifica qué categorías y listas se ofrecen (4 o más resueltos, publicadas, del tipo), el
  orden de nominados, ganadores y listas, que un nominado sin resolver se omite y que una categoría o lista de otro tipo se rechaza.
- `smoke-test-official-tournaments.ts` (cambios `add-official-tournaments`, `add-official-tournament-highlight` y `add-official-tournament-delete`; el último verifica el borrado —borrador, retirado, publicado y jugado rechazados, registro— y limpia `official_tournament_deletion` de sus usuarios; el segundo verifica el destaque: recién publicado, vencido a los 45 días, ya jugado, retirado y republicado; mueve la fecha de la acción `publish` y la devuelve) crea cuatro artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b7d1…4`),
  cuatro usuarios `smoke_official_*` (uno con rol `admin`) y, si no existe, la cuenta `exploracion` (solo la borra si la creó él), y los borra al terminar
  (también si falla): primero los cuadros oficiales de prueba y su rastro, después los usuarios, el torneo y los artistas. Si se interrumpió, aplicar las
  sentencias de la cabecera del script. Verifica quién puede armarlo, que nace sin publicar y solo lo ve el admin, publicar, la página, la lista con su marca,
  «Arma la tuya» con campeón propio, que el original no cuenta como jugada, que retirar lo cierra aunque otros hayan publicado su cuadro, y el rastro.
- `smoke-test-bracket-groups.ts` (cambio `add-tournaments-phase4`) crea ocho artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b7e1…8`)
  y cuatro usuarios `smoke_groups_*` con un cuadro de grupos de 8 y tres «Arma la tuya», y los borra al terminar (también si falla): primero
  los usuarios, después el torneo y al final los artistas. Si se interrumpió, aplicar las sentencias de la cabecera del script. Verifica la
  migración 0115 (formato del torneo, ronda 0), el rechazo de grupos con menos de 8 y de la eliminación antes de tiempo, los cruces primero
  contra segundo, el borrado de lo que dependía de un grupo cambiado, la comunidad con grupos y la imagen del cuadro.
- `smoke-test-winner-stays.ts` (cambio `add-winner-stays-format`) crea seis artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b8e1…6`) y
  cuatro usuarios `smoke_stays_*` con una partida de cinco y tres «Arma la tuya», y los borra al terminar (también si falla): primero los usuarios,
  después el torneo y al final los artistas. Si se interrumpió, aplicar las sentencias de la cabecera del script. Verifica la migración 0129, el
  orden de entrada, lo que el formato rechaza, el borrado de los duelos posteriores, el resultado del torneo sin cuadro de la comunidad, que no
  suma en las cifras de los cuadros, la actividad, Mis juegos y la imagen.
- `smoke-test-versus.ts` (cambios `add-versus-albums` y `add-versus-artists`) crea tres artistas, once álbumes con sus pistas (MBID `5e0ce000-0000-4000-8000-0000000c99**`) y tres
  usuarios `smoke_versus_*` con tres duelos y sus «Arma la tuya», y los borra al terminar (también si falla): primero los usuarios, después los torneos y
  al final los álbumes, las canciones y los artistas. Si se interrumpió, aplicar las sentencias de la cabecera del script. Verifica las migraciones 0131 y 0132, el
  alta y lo que rechaza, los cruces saltados, el empate y su respuesta, lo jugado sin cuenta, el resultado de la comunidad, la ficha de los dos discos,
  las exclusiones, la actividad, Mis juegos y la imagen; y entre artistas, la propuesta de canciones, lo que es de los dos, los dos modos y su ficha.
- `smoke-test-play.ts` (cambios `add-tournaments-phase3` y `split-play-hub-phase1`) crea seis artistas, dos álbumes (MBID `5e0ce000-0000-4000-8000-00000000b7c1…8`) y dos géneros sintéticos (`…b7ca` y `…b7cb`) y
  cinco usuarios `smoke_play_*` con duelos, votos (algunos fechados hace un mes), un cuadro, tier lists, un Top y seguimientos, y los borra al
  terminar (también si falla): primero los usuarios, después los duelos y el torneo y al final los artistas, los géneros y los álbumes. Si se interrumpió, aplicar las
  sentencias de la cabecera del script. Verifica el orden de los duelos populares (la semana antes que el total), que «Para jugar» no
  ofrece duelos ya votados ni torneos ya jugados, las páginas y los filtros de Torneos, la visibilidad, los filtros y la destacada de la pestaña de tier lists, los cuadros de quienes sigue y la imagen
  «Mi voto» (sin quién vota ni el reparto). Los estantes son globales: busca lo sembrado sin asumir una BD vacía.
- `smoke-test-collection-search.ts` (cambio `redesign-collection-vitrina-phase2`) crea un usuario `smoke_colsearch_*`, dos artistas y tres
  álbumes sintéticos (MBID `5e0ce000-0000-4000-8000-0000000c9c**`) con tres copias y una búsqueda, y los borra al terminar (también si falla).
  Si se interrumpió, aplicar las sentencias de la cabecera del script. Verifica que el buscador de la colección y de la búsqueda ignora tildes,
  apóstrofos y signos, que `%` y `_` no son comodines y que los conteos por formato coinciden con la lista.
- `smoke-test-collection-spines.ts` (cambio `redesign-collection-vitrina-phase3`) crea un usuario `smoke_spines_*`, dos artistas y cinco
  álbumes sintéticos (MBID `5e0ce000-0000-4000-8000-0000000c9d**`) con seis copias, y los borra al terminar (también si falla). Simula la
  descarga de la carátula. Si se interrumpió, aplicar las sentencias de la cabecera del script. Verifica el orden de Lomos y sus páginas,
  y que el color solo vale con la carátula vigente, no pisa una que cambió y se borra con el retiro.
- `smoke-test-profile-access.ts` crea un artista y tres álbumes sintéticos (MBID `5e0ce000-0000-4000-8000-00000000e51*`) y siete usuarios
  `smoke_access_*` (un dueño público, uno privado y un visitante por relación) y los borra al terminar. Comprueba que cada visitante ve en el
  perfil lo mismo con la resolución compartida en la petición que sin ella. Si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_access_%';`,
  `DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000e51%';` y
  `DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000e51%';`.
- `smoke-test-access-matrix.ts` (`access-matrix.md`) crea un artista, seis álbumes, un género y dos conciertos sintéticos (MBID
  `5e0ce000-0000-4000-8000-00000000ac**`), una liga y cinco usuarios `smoke_matrix_*`, y los borra al terminar (también si falla). Sube una
  imagen al storage local y la borra: en un worktree necesita `pnpm run uploads:link`. Si se interrumpió, aplicar las sentencias de la
  cabecera del script. Verifica que nadie más que su dueño lee o cambia cada recurso de la API.
- `smoke-test-my-games.ts` (cambio `split-play-hub-phase2`) crea ocho artistas y dos álbumes sintéticos (MBID `5e0ce000-0000-4000-8000-00000000c9a1…b`) y
  dos usuarios `smoke_mygames_*` con cuadros (uno de grupos), una tier list, un Top, una liga, un torneo en vivo y duelos, y los borra al terminar
  (también si falla): primero la liga y el torneo en vivo, que sobreviven a su dueño. Si se interrumpió, aplicar las sentencias de la cabecera del
  script. Verifica cada tipo a medias, terminado y oculto, que lo votado o ajeno no aparece, las pestañas, las páginas, lo pendiente y que el
  número de consultas no crece con las tarjetas.
- `smoke-test-home-tier-lists.ts` (cambio `split-play-hub-phase3`) crea siete artistas sintéticos con sus discos (MBID
  `5e0ce000-0000-4000-8000-0000000c9b**`) y tres usuarios `smoke_hometier_*` con notas, tier lists, un cuadro y un torneo en vivo, y los borra al
  terminar (también si falla). Si se interrumpió, aplicar las sentencias de la cabecera del script. Verifica el estante de Inicio (quienes sigue,
  respaldo de la comunidad, moderación), el umbral y la caducidad del aviso de discografía casi valorada, que sus consultas no crecen con los
  artistas, la tier list desde un cuadro y el torneo en vivo de «Para jugar».
- `smoke-test-comment-box.ts` (cambio `redesign-comment-box-phase3`) crea un artista y un álbum sintéticos (MBID
  `5e0ce000-0000-4000-8000-0000000cb001` / `…cb002`) y usuarios `smoke_cbox_*` con valoraciones, una reseña, marcas,
  comentarios y likes, y los borra al terminar (también si falla). Si se interrumpió, limpiar con `DELETE FROM app_user
  WHERE username LIKE 'smoke_cbox_%'; DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000cb%';
  DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000cb%';` (primero los usuarios: su cascada libera el
  álbum). Verifica el total y el conteo por tema (sin respuestas ni ocultos), el orden «Más apreciados» con likes
  umbralizados y su paginación, y la valoración pública del autor (reseña visible, destacada o compartida con perfil
  público; nunca solo para seguidores, con perfil privado, con la reseña oculta ni en artista).
- `smoke-test-content-language.ts` (cambio `add-content-language`) crea un artista y un álbum sintéticos (MBID
  `5e0ce000-0000-4000-8000-0000000c1001` / `…c1002`) y usuarios `smoke_clang_*`, y los borra al terminar (también si falla). Comprueba el idioma
  guardado al publicar y editar, el que devuelve cada lectura, los `CHECK` de `0134` y el relleno, que **recorre toda la base**: asigna idioma a
  cualquier texto que no lo tenga. Si se interrumpió: `DELETE FROM app_user WHERE username LIKE 'smoke_clang_%';` y borrar el `release_group` y el
  `artist` con MBID `5e0ce000-0000-4000-8000-0000000c1%`.
- `smoke-test-concerts.ts` crea un artista sintético (MBID `5e0ce000-0000-4000-8000-0000000c0e01`) y usuarios
  `smoke_concert_*` con sus conciertos, seguimientos y un bloqueo, y los borra al terminar (también si falla). Si se
  interrumpió, limpiar con `DELETE FROM app_user WHERE username LIKE 'smoke_concert_%'; DELETE FROM artist WHERE mbid =
  '5e0ce000-0000-4000-8000-0000000c0e01';` (el `ON DELETE CASCADE` limpia conciertos, seguimientos y bloqueos). Necesita
  la migración `0091`. Verifica los `CHECK` de `0091`, el alta con la audiencia por defecto, el orden por fecha parcial,
  los totales, la visibilidad por visitante (anónimo, seguidor, perfil privado, bloqueo), la cifra del panel del
  artista, "Aplicar a lo existente" sin tocar `updated_at`, la exportación y las cascadas de cuenta y artista.
- `smoke-test-shared-concerts.ts` simula MusicBrainz (no sale a internet), crea dos artistas sintéticos (MBID
  `5e0ce000-0000-4000-8000-00000000bc0*`), conciertos con MBID `5e0ce000-0000-4000-8000-00000000bce*` y usuarios
  `smoke_sc_*`, y los borra al terminar (también si falla). Si se interrumpió, limpiar con `DELETE FROM app_user WHERE
  username LIKE 'smoke_sc_%'; DELETE FROM concert WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000bc%'; DELETE FROM
  artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000bc%';`. Necesita la migración `0092`. Verifica los `CHECK`
  y el único de `0092`, la sincronización de eventos (qué se importa, enlace del cartel por mbid sin stubs, idempotencia),
  la pestaña (próximos, pasados, cancelados), "Estuve ahí" (crear, enlazar un recuerdo existente, idempotencia, rechazos,
  quitar con y sin edición), la cifra con umbral, la lista por visitante (anónimo, seguidor, bloqueo) y el `ON DELETE SET
  NULL` del recuerdo.
- `smoke-test-community-concerts.ts` simula MusicBrainz (no sale a internet), crea dos artistas sintéticos (MBID
  `5e0ce000-0000-4000-8000-00000000cc0*`), conciertos de la comunidad con ellos, un concierto de MusicBrainz con MBID
  `5e0ce000-0000-4000-8000-00000000cce*` y usuarios `smoke_cc_*` (uno moderador), y los borra al terminar (también si
  falla). Si se interrumpió, limpiar con `DELETE FROM moderation_action WHERE actor_id IN (SELECT id FROM app_user WHERE
  username LIKE 'smoke_cc_%'); DELETE FROM app_user WHERE username LIKE 'smoke_cc_%'; DELETE FROM concert WHERE mbid::text
  LIKE '5e0ce000-0000-4000-8000-00000000cc%' OR id IN (SELECT concert_id FROM concert_performer WHERE artist_mbid::text LIKE
  '5e0ce000-0000-4000-8000-00000000cc%'); DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000cc%';`.
  Necesita las migraciones `0093` y `0094`. Verifica los `CHECK` y la columna generada `city_key`, los requisitos para crear (cuenta
  nueva, sin verificar, suspendida) y el límite de 24 horas, la plausibilidad, el duplicado exacto (también con pedidos
  simultáneos), la confirmación (3 personas que cuentan, cuentas que no cuentan, setlist del mismo y de otro artista,
  pegajosa), la visibilidad con y sin sesión y el enlace en el perfil, "Compartir este concierto", los candidatos, los
  reportes, ocultar y restaurar, la fusión manual (recuerdo repetido sin enlace, `updated_at` conservado) y la fusión
  automática con MusicBrainz.
- `smoke-test-concert-links-tours.ts` simula MusicBrainz (no sale a internet), crea dos artistas sintéticos (MBID
  `5e0ce000-0000-4000-8000-00000000dd0*`), conciertos y una gira con MBID `5e0ce000-0000-4000-8000-00000000dd*`, un
  concierto de la comunidad con esos artistas y usuarios `smoke_ct_*` (uno con 500 recuerdos), y los borra al terminar
  (también si falla). Si se interrumpió, limpiar con `DELETE FROM app_user WHERE username LIKE 'smoke_ct_%'; DELETE FROM
  concert WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000dd%' OR id IN (SELECT concert_id FROM concert_performer
  WHERE artist_mbid::text LIKE '5e0ce000-0000-4000-8000-00000000dd%'); DELETE FROM concert_series WHERE mbid::text LIKE
  '5e0ce000-0000-4000-8000-00000000dd%'; DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000dd%';`.
  Necesita la migración `0095`. Verifica los `CHECK` de `0095` por su nombre, giras y festival padre desde la
  sincronización (un padre existente no se pisa, un reprogramado no crea festival), las páginas de la gira y del festival,
  "Estuve ahí" con la gira, las sugerencias de enlace (día ±1, mes, año, ciudad, país, artista, tope, descarte), enlazar
  (inválido, conflicto, descartado, confirmación), desvincular, cascadas y la lectura de sugerencias bajo 100 ms con 500
  recuerdos.
- `smoke-test-artist-comment-topics.ts` crea un artista y un álbum sintéticos (MBID
  `5e0ce000-0000-4000-8000-0000000009a0` / `...09a1`) y usuarios `smoke_topic_*`, y los borra al terminar
  (también si falla; el `ON DELETE CASCADE` limpia los comentarios). Si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_topic_%'; DELETE FROM release_group WHERE
  mbid::text LIKE '5e0ce000%'; DELETE FROM artist WHERE mbid::text LIKE '5e0ce000%';`. Necesita la
  migración `0065` aplicada. Verifica los tres `CHECK` de tema y el índice, el relleno a `general`, el
  tema por defecto y los rechazos `INVALID_TOPIC`, el filtro con paginación, que editar no cambia el tema
  y que el feed, la actividad de la comunidad, "Comentarios populares" y la exportación de datos traen el
  tema.
- `smoke-test-share-user-content.ts` crea un artista, un álbum y una edición sintéticos (MBID
  `5e0ce000-0000-4000-8000-00000000c0a*`) y usuarios `smoke_share_*`, y los borra al terminar (también si falla). Si se
  interrumpió, limpiar con `DELETE FROM app_user WHERE username LIKE 'smoke_share_%'; DELETE FROM release_group WHERE
  mbid::text LIKE '5e0ce000-0000-4000-8000-00000000c0a%'; DELETE FROM artist WHERE mbid::text LIKE
  '5e0ce000-0000-4000-8000-00000000c0a%';`. Necesita las migraciones `0079` y `0080`. Verifica los objetivos de reseña,
  comentario, lista, Camino, colección y huella como anónimo, la dirección de un comentario (respuesta a su raíz, oculto,
  cuenta desactivada, bloqueo), que una lista o un Camino ocultos no se leen desde la vista ajena y qué eventos de
  compartir se borran al eliminar una cuenta.
- `smoke-test-share-relation.ts` crea un artista y un álbum sintéticos (MBID `5e0ce000-0000-4000-8000-00000000c0b*`) y
  usuarios `smoke_rel_*`, y los borra al terminar (también si falla). Si se interrumpió, limpiar con `DELETE FROM app_user
  WHERE username LIKE 'smoke_rel_%'; DELETE FROM release_group WHERE mbid::text LIKE
  '5e0ce000-0000-4000-8000-00000000c0b%'; DELETE FROM artist WHERE mbid::text LIKE
  '5e0ce000-0000-4000-8000-00000000c0b%';`. Necesita las migraciones `0079` a `0081`. Verifica la marca de valoración
  compartida (sin tocar `rating.updated_at`, idempotente, cascada, valoración de artista), los objetivos de valoración y
  escucha como anónimo y como dueño, la página de relación por visitante, `?escucha=`, el estado para la hoja, el perfil
  privado y los eventos que se borran con la cuenta.
- `smoke-test-top-laminas.ts` crea un artista y once álbumes sintéticos (MBID `5e0ce000-0000-4000-8000-00000000c0c*`) y
  usuarios `smoke_lam_*`, y los borra al terminar (también si falla). Si se interrumpió, limpiar con `DELETE FROM app_user
  WHERE username LIKE 'smoke_lam_%'; DELETE FROM release_group WHERE mbid::text LIKE
  '5e0ce000-0000-4000-8000-00000000c0c%'; DELETE FROM artist WHERE mbid::text LIKE
  '5e0ce000-0000-4000-8000-00000000c0c%';`. Necesita las migraciones `0079` a `0083`. Verifica los `CHECK` de `0083`, el tope
  con pedidos en paralelo, el orden, que una Lámina no aparece en las superficies de listas, las notas por visitante, la
  moderación, el feed, el gesto de hacer pública y los eventos con la cuenta. Desde `add-top-n-lamina-phase2` también crea
  usuarios `smoke_lam_*`, discos, ediciones, canciones y artistas con MBID `5e0ce000-0000-4000-8000-0000000c1*` y canciones
  `Smoke Tiempos *` (2.000 discos y 2.000 canciones, los borra al terminar, también si falla; si se interrumpió, sumar
  `DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c1%'; DELETE FROM recording WHERE title LIKE
  'Smoke Tiempos %' OR mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c1%'; DELETE FROM artist WHERE mbid::text LIKE
  '5e0ce000-0000-4000-8000-0000000c1%';`). Necesita la taxonomía de géneros cargada. Verifica el orden de cada fuente, cada
  filtro, la zona del año de escucha, la lista ajena, las opciones, el alta y el lote atómicos, que lo armado nace privado y
  que cada lectura queda bajo 150 ms con 2.000 valoraciones de discos y 2.000 de canciones. Desde `add-top-n-lamina-phase3`
  también verifica la lectura de inspiración de "Arma la tuya" (pública, privada, para seguidores, oculta, propia, inexistente y
  de un bloqueo).
- `smoke-test-discography-lamina.ts` crea artistas y discos sintéticos (MBID `5e0ce000-0000-4000-8000-00000000d*`) y usuarios `smoke_disc_*`, y los borra al
  terminar (también si falla). Si se interrumpió, limpiar con `DELETE FROM app_user WHERE username LIKE 'smoke_disc_%'; DELETE FROM release_group WHERE
  mbid::text LIKE '5e0ce000-0000-4000-8000-00000000d%'; DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000d%';`. Necesita la migración
  `0084`. Verifica el umbral de 3 discos de la sección principal, el dato real de cada disco, la visibilidad por visitante con y sin marca (seguidor, anónimo,
  bloqueo, perfil privado), que la marca no abre la página de relación, que se mantiene al día, el progreso sin conteos con y sin Recorrido, quitar la marca, las
  entradas, los eventos y las cascadas, y la lectura bajo 100 ms con 200 discos. Desde `add-discography-lamina-phase2` también crea artistas, discos,
  ediciones y canciones `Smoke Canción Disc *` (con el mismo prefijo de MBID; las canciones se borran por título: si se interrumpió, sumar
  `DELETE FROM recording WHERE title LIKE 'Smoke Canción Disc%';` después de borrar los discos) y verifica el umbral D9, los discos solo con canciones, la
  numeración entre medios, las preferencias (`CHECK` de `0085`, secciones, vista, que sobreviven a quitar la marca), la Lámina de álbum por visitante y la
  lectura bajo 150 ms con 50 discos de 15 pistas. Necesita la migración `0085`. Desde `add-discography-lamina-phase3` también verifica que la
  discografía del dueño existe sin valoraciones, con sus discos por valorar, que la Lámina de un álbum sin valorar existe solo para él y que una seguidora
  no recibe esa lista.
- `smoke-test-tier-list-kinds.ts` (`add-tier-list-kinds`) crea una banda con dos bateristas y un guitarrista y otra banda vacía, sintéticos (MBID
  `5e0ce000-0000-4000-8000-0000000019c*`), usuarios `smoke_tierkinds_*` e imágenes de elementos propios en el storage configurado (el driver local en
  desarrollo y en el CI), y los borra al terminar (también si falla; limpia también antes de empezar). Si se interrumpió, volver a correrlo o limpiar con
  `DELETE FROM moderation_action WHERE actor_id IN (SELECT id FROM app_user WHERE username LIKE 'smoke_tierkinds_%');`, las filas de `image` de sus
  elementos (`SELECT image_id FROM tier_custom_item WHERE owner_id IN (…)`), `DELETE FROM app_user WHERE username LIKE 'smoke_tierkinds_%';` y
  `DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000019c%';`; los archivos que queden en el storage los barre
  `scripts/sweep-orphan-images.ts`. Necesita la migración `0126`. Verifica sus `CHECK` y triggers (instrumento solo en artistas, elemento propio solo en
  una personalizada, tope de 50 en la base, quitar un elemento borra el elemento propio), las tier lists de artistas (integrantes, seguidos, a mano, por la
  nota), de músicos (integrantes por instrumento, lo mejor de un instrumento, sus bandas, nunca por la nota), las personalizadas (nombre, texto para la imagen,
  subir, reemplazar y quitar la imagen sin dejar huérfanas, tope, imagen para compartir, «Arma la tuya» sin imágenes) y la moderación (reportar solo en una
  pública y nunca lo propio, retirar y restaurar la imagen, ocultar, auditoría, borrado en cascada con sus imágenes).
- `smoke-test-artist-tier-lists.ts` (`add-artist-community-tiers`) crea tres artistas, discos y una canción sintéticos (MBID
  `5e0ce000-0000-4000-8000-0000a7e700*`) y usuarios `smoke_atier_*`, y los borra al terminar (también si falla; limpia también antes de empezar). Si se
  interrumpió, volver a correrlo o limpiar con `DELETE FROM app_user WHERE username LIKE 'smoke_atier_%';` y, por MBID, `release_group`, `recording` y
  `artist` con `LIKE '5e0ce000-0000-4000-8000-0000a7e700%'`. Verifica la pertenencia de una tier list a un artista (crédito principal en todos los ítems
  ubicados: mezcla, solo bandeja, colaboración, canciones, disco donde es invitado, ítem ajeno en la bandeja), la visibilidad compartida con el
  descubrimiento de listas (perfil privado, cuenta desactivada, moderación, seguidores, bloqueo en las dos direcciones), el orden, la cantidad, la
  paginación, la vista previa y «Ver la tuya». No mide tiempos: entra en el CI.
- `smoke-test-tier-laminas.ts` crea tres artistas y sus discos sintéticos (MBID `5e0ce000-0000-4000-8000-00000000e0*`, con la discografía ya
  sincronizada: no sale a MusicBrainz) y usuarios `smoke_tier_*`, y los borra al terminar (también si falla). Si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_tier_%'; DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000e0%';
  DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000e0%';`. Necesita las migraciones `0079` a `0086`. Verifica los `CHECK` de
  `0086`, el prellenado por tramos (sin En vivo ni discos de invitado), la bandeja, el tope de 50, la disposición atómica y su rechazo con pedidos en
  paralelo, que no toca valoraciones ni se mueve con ellas, las etiquetas, que no aparece en las superficies de listas ni se lee como Top N, la bandeja y
  las notas por visitante, la moderación, el objetivo de imagen (10 carátulas y el resto en texto), el gesto, el feed, la exportación, los eventos con la
  cuenta y la lectura bajo 150 ms con 50 discos. Desde `add-tier-list-lamina-phase2` también crea un disco con su edición y canciones con el mismo
  prefijo (si se interrumpió, sumar `DELETE FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000e0%';` después de borrar los discos) y
  verifica las tier lists de canciones de un disco (orden, grabación repetida, disco sin pistas), lo elegido en la vista previa (tipo, inexistente,
  ubicación por la nota), la vista previa de hasta 50 y el alta a mano (nivel, bandeja, repetido, tope con pedidos en paralelo). Desde
  `add-tier-list-lamina-phase3` también crea un tercer usuario `smoke_tier_*` (lo cubre la misma limpieza) y verifica "Arma la tuya" desde una tier list
  ajena (mismos ítems por la nota propia, sin bandeja ni notas, etiquetas con y sin copia, para seguidores, oculta, bloqueo, propia y de otro tipo) y el
  resumen para el formulario (`getTierInspiration`).
- `smoke-test-year-laminas.ts` crea artistas, discos y una canción sintéticos (MBID `5e0ce000-0000-4000-8000-00000000f0*`) y usuarios `smoke_year_*` con
  escuchas, y los borra al terminar (también si falla). Si se interrumpió, limpiar con `DELETE FROM app_user WHERE username LIKE 'smoke_year_%'; DELETE FROM
  release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000f0%'; DELETE FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000f0%';
  DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000f0%';`. Necesita las migraciones `0079` a `0087`. Verifica los `CHECK` de `0087`,
  los meses de "Tu año en discos" en la zona horaria (una escucha de fin de mes), el orden por mes, las cifras (disco nuevo, artista descubierto y no), que
  canciones y artistas no entran en el calendario, la visibilidad con y sin la marca por año (anónimo, seguidora, perfil privado, bloqueo), la zona guardada en
  la marca, el gesto y dejar de compartir, la exportación, los eventos con la cuenta y la lectura bajo 100 ms con 1.000 escuchas. Desde
  `add-year-in-discs-phase2` (migración `0088`) también verifica el Top 5 (prellenado por nota, guardado y su validación, lo elegido que deja de valer,
  volver al automático), ocultar y mostrar (calendario, cifras, Top 5, anónimo, ocultos y notas solo para el dueño, el diario intacto), los `CHECK` de
  `0088` y la imagen con hasta 10 carátulas. Desde `add-year-in-discs-phase3` (migración `0089`) también crea cuatro usuarios `smoke_year_*` más (los cubre
  la misma limpieza) y verifica los `CHECK` de `0089`, el aviso de diciembre (fuera y dentro de la ventana, repetido, preferencia apagada, cuenta desactivada,
  sin escuchas, `--dry-run`, en "Novedades" sin contador y con su enlace; el envío se acota a las cuentas del smoke) y la tarjeta de Inicio y el diario
  (diciembre y enero, descartada, ya compartido, discos ocultos, sin escuchas).
- `smoke-test-comment-replies.ts` crea un artista y un álbum sintéticos (MBID
  `5e0ce000-0000-4000-8000-0000000009b0` / `...09b1`) y usuarios `smoke_reply_*`, y los borra al terminar
  (también si falla; el `ON DELETE CASCADE` limpia comentarios, respuestas, likes y bloqueos). Si se
  interrumpió, limpiar con `DELETE FROM app_user WHERE username LIKE 'smoke_reply_%'; DELETE FROM
  release_group WHERE mbid::text LIKE '5e0ce000%'; DELETE FROM artist WHERE mbid::text LIKE '5e0ce000%';`.
  Necesita las migraciones `0065` y `0066` aplicadas. Verifica los `CHECK` de respuesta, que la respuesta
  cuelga de la raíz y hereda el tema, la respuesta en un álbum (copia el álbum, sin tema, con su aviso `comment_reply`; `add-album-song-comment-replies`), el rechazo con raíz oculta / bloqueo, `replyCount` (sin ocultas ni
  cuentas desactivadas), que el listado solo trae raíces, el hilo en orden cronológico, que el feed, la
  actividad de la comunidad, el rastro propio y "Comentarios populares" no muestran respuestas (aunque una
  tenga más likes que cualquier raíz), los likes sobre respuestas, la exportación y las cascadas.
- `smoke-test-explore-collections.ts` crea álbumes sintéticos (MBID `5e0ce000-0000-4000-8000-0000000009c*`, y `…-0000000006d*` para los
  de otras décadas que necesita «Un disco por década») y listas
  de plantillas `smoke-*` bajo `@exploracion` (crea la cuenta si falta y la borra solo si la creó), y los borra al terminar
  (también si falla; las plantillas reales solo se ejecutan en lectura). Si se interrumpió, limpiar con
  `DELETE FROM user_list WHERE id IN (SELECT list_id FROM user_list_featured WHERE template_key LIKE 'smoke-%');
  DELETE FROM user_list WHERE title LIKE 'Smoke oficial%'; DELETE FROM user_list WHERE title IN ('Smoke CHECK', 'Smoke CHECK 2', 'Smoke CHECK 3', 'Smoke manual'); DELETE FROM editorial_action WHERE actor_id IN (SELECT id
  FROM app_user WHERE username LIKE 'smoke_feat_%'); DELETE FROM app_user WHERE username LIKE 'smoke_feat_%';
  DELETE FROM explore_collection_sync WHERE template_key LIKE 'smoke-%'; DELETE FROM release_group WHERE
  mbid::text LIKE '5e0ce000-0000-4000-8000-0000000009c%' OR mbid::text LIKE '5e0ce000-0000-4000-8000-0000000009e%';`. Necesita las migraciones `0069`, `0070` y `0071`. Verifica los `CHECK` y el
  `rank` no único, la generación idempotente con reemplazo completo sin tocar `user_list.updated_at`, el mínimo de
  álbumes, la rotación por período, la vigencia y el tope del riel, el lock, la conservación ante fallo y la exclusión de
  la consola editorial y del feed. Desde `add-collection-presenters` también ejecuta contra Postgres real los presentadores de Premios y de Novedades esenciales (cartela por disco, resumen, enlace y grupos por mes con datos reales) y comprueba que consultan por lote, no por disco. Desde `add-remaining-collection-presenters` también crea tres usuarios `smoke_feat_rank_*` con valoraciones y reseñas sintéticas (las borra por `ON DELETE CASCADE`) y tres discos `5e0ce000-0000-4000-8000-0000000009e5…9e7`, y comprueba las cifras de los rankings (solo el período, solo reseñas visibles), el aniversario según el período, la década y la era. Desde `redesign-collections-hub` también verifica que una colección sin álbumes no se lista en el riel, la página de colecciones, la Inicio anónima ni el archivo (y que la consola la marca `empty`), las familias con contenido (`listCollectionFamilies`) y los resúmenes del hub (`listCollectionSummaries`: solo las generadas con presentador propio). Las oficiales de prueba llevan un álbum para entrar en el riel. Desde `explore-popular-now` también crea cuatro usuarios `smoke_feat_pop_*` (uno desactivado; los borra al terminar, también si falla, y el `ON DELETE CASCADE` limpia sus escuchas, valoraciones, reseñas y favoritos; el `LIKE 'smoke_feat_%'` de arriba los cubre) y tres discos `5e0ce000-0000-4000-8000-0000000009f4…9f6` (los cubre la limpieza `…09f%` de abajo), y verifica la popularidad contra Postgres real (personas distintas, tope, escucha privada y cuenta desactivada que no cuentan, ventana de 30 días), el orden «Populares» y las personas de `popular-month`. Desde `redesign-family-view` también crea cuatro discos sintéticos `5e0ce000-0000-4000-8000-0000000009f0…9f3` (los borra al terminar, también si falla; limpiar con `DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000009f%';`) y verifica el orden por defecto de los listados (estudio con carátula, estudio sin carátula, sencillo y, al final, el disco por salir) y `listFamilyGenres` (hasta 12 géneros, sin repetir, con caché). Desde `redesign-explore-genre-portraits` también ejecuta contra Postgres real la lectura de retratos por familia de géneros (`listFamilyPortraits`: un artista por sonido sin repetir, entre 1 y 3 por escena, solo fotos con crédito y sin retirar, selección estable y caché en memoria). Desde `redesign-explore-decades` también crea nueve discos sintéticos en la década de 1880 (ocho, ya publicados) y de 2070 (uno por salir) (`5e0ce000-0000-4000-8000-0000000009f7…9ff`, los cubre la limpieza `…09f%` de arriba; los borra al terminar, también si falla) y verifica las carátulas por década (`listDecadeCovers`: solo estudio con carátula, hasta 4, estable, caché), los años de una década (`listDecadeYears`), el filtro `?anio=` (y que rechaza un año ajeno), que dentro de una década el año no desempata en «Destacados» (los iguales salen por id) y que fuera de ella sí, y los géneros de los 1990s (`listDecadeGenres`: hasta 12, sin repetir, con caché, los de Rock antes que los de Clásica). Desde `redesign-decade-view` también verifica que un año con solo lanzamientos por salir no da chip (`listDecadeYears`), los tipos del corte (`listDecadeCategories`) y, contra el catálogo real, década × género (`listAlbumsByGenre` con `decade` y `year`: solo discos de esa década, el tipo `studio` entre los tipos del corte, un género desconocido da vacío). Desde `unify-explore-collections` (migraciones `0069`–`0071`) también verifica el riel único con las dos clases mezcladas y tope 10, la familia obligatoria al destacar a mano, la familia que la generación escribe en la fila, el orden como secuencia única sobre los dos orígenes y que `/lists` → Destacadas no muestra ninguna colección. Desde `localize-collection-titles` también verifica los títulos es/en de las colecciones generadas reales, `findGeneratedCollection` (pública, oculta, curada o personal), `generatedRefsFor`, que la lista de guardadas expone plantilla y período y la presenta bajo Explorar sin la cuenta curadora, y que la pestaña de listas de `@exploracion` no incluye las generadas. Desde `split-explore-collections` también verifica los riles por separado (editorial / automático) con topes propios, el orden por grupo sin mover al otro, la página de colecciones, el archivo (fecha, familia, listas que dejan de ser públicas) y que `/lists` → Destacadas no muestra automáticas. Desde `add-day-zero-collections` también crea un premio sintético `smoke-premio` (ceremonia 2099), entradas de calendario y estudios con MBID `5e0ce000-0000-4000-8000-000000009d*` (limpiar con `DELETE FROM award WHERE slug = 'smoke-premio'; DELETE FROM release_calendar_entry WHERE release_group_mbid::text LIKE '5e0ce000-0000-4000-8000-000000009d%'; DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-000000009d%';`) y verifica `grammy-winners`, `upcoming`, `anniversaries`, la forma de `genre-spotlight`, la resolución de carátulas contra un CAA simulado (sin red) y que la vista previa no escribe. Desde `manage-explore-featured-console` también cubre la consola editorial (destacar, elegibilidad, permisos, auditoría,
  vigencia, orden atómico y su conflicto, quitar, herencia de peso y pausar/reanudar). Desde `redesign-explore-cross-phase1` también crea ocho discos, cuatro géneros `smoke-cruce-*` y dos
  artistas con MBID `5e0ce000-0000-4000-8000-0000000009b*` (limpiar con ese `LIKE` en `release_group`, `genre` y `artist`, en ese orden) y verifica el cruce de género y década: qué discos entran, el tope
  por artista, la década que se ofrece y la carátula retirada. Desde `redesign-explore-cross-phase2` reutiliza ese prefijo para dos artistas y cinco discos, con tres usuarios
  `smoke_feat_uno_*`, y verifica un disco por artista en los rankings, las plantillas que la portada deja fuera y que la consola marca las mismas que se ven. **Pausa y reanuda la plantilla real
  `one-per-decade`**: si se interrumpe en medio, reanudarla desde `/admin`. **Ojo:** `scripts/sync-explore-collections.ts` y `scripts/seed-discovery.ts` generan
  las colecciones reales: en la BD real son el comportamiento esperado, no un fixture.
- `smoke-test-music-awards.ts` carga un premio sintético `smoke-premio` desde una carpeta temporal (no toca
  `data/awards/`) con MBID `5e0ce000-0000-4000-8000-00000000a8xx`, bloquea `global.fetch` durante la carga y
  borra todo al terminar (también si falla). Si se interrumpió, limpiar con
  `DELETE FROM award WHERE slug LIKE 'smoke-%'; DELETE FROM recording WHERE mbid::text LIKE '5e0ce000%';
  DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000%'; DELETE FROM artist WHERE mbid::text LIKE
  '5e0ce000%';` (el `ON DELETE CASCADE` de `award` limpia ceremonias, categorías y nominaciones). Necesita la
  migración `0068`. Verifica los `CHECK`, la carga idempotente (`xmin` sin cambios en la segunda corrida), que la
  carga no consulta MusicBrainz, los stubs desde la semilla (créditos y disco ancla), que un archivo inválido aborta
  sin escribir, la lectura de ceremonia e historia (predecesora y sucesora), el `ON DELETE SET NULL` y el borrado de
  una ceremonia que ya no está en los archivos. Desde `add-four-music-awards` (migración `0073`) también verifica los
  `CHECK` de `award.voting` y `award_ceremony.source_url`, que la carga los escribe de forma idempotente (`xmin` igual en
  la segunda corrida), `voting` y `sourceUrl` en la lectura de la ceremonia y la ceremonia más reciente por premio
  (`listLatestCeremoniesByAward`, con un segundo premio sintético `smoke-otro`). Desde `add-grammy-hall-of-fame` (migración
  `0074`) también crea un salón de la fama sintético `smoke-salon` (más `smoke-tipo` y `smoke-malo`, que borra el propio script)
  con MBID `5e0ce000-0000-4000-8000-00000000a806…a810` (los cubre la misma limpieza `…a8%`) y verifica los `CHECK` de `kind`,
  `edition` nula y `held_on` del año anterior, la carga idempotente (`xmin` igual), la lectura de la clase, que el salón no aparece
  en las tarjetas de premios, en "Los más premiados" ni en el puntaje de destacados (`competitionNominations`) y que se rechaza una
  clase con gala futura o con número de edición.
- `smoke-test-notifications.ts` crea un artista sintético (MBID `5e0ce000-0000-4000-8000-00000000a9a0`), cinco
  discos (`…a9b0`, `…a9b1`, `…a9b2`, `…a9c0` el de un comentario con hito y `…a9d0` el de los premios), dos premios
  sintéticos (`smoke-notif-premio`, de competencia, y `smoke-notif-salon`, un salón de la fama) y usuarios
  `smoke_notif_*`, y los borra al terminar (también si falla). Si se interrumpió, limpiar con
  `DELETE FROM moderation_action WHERE actor_id IN (SELECT id FROM app_user WHERE username LIKE 'smoke_notif_%');
  DELETE FROM app_user WHERE username LIKE 'smoke_notif_%';
  DELETE FROM award WHERE slug LIKE 'smoke-notif-%';
  DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000a9%';
  DELETE FROM artist WHERE mbid = '5e0ce000-0000-4000-8000-00000000a9a0';` (el `ON DELETE CASCADE` limpia
  notificaciones, seguimientos, comentarios, listas, preferencias y restricciones, y el del premio sus ceremonias y
  avisos; la primera sentencia suelta el `RESTRICT` de `moderation_action.actor_id`). Necesita las migraciones
  `0075`, `0076` y `0077`. Verifica contra Postgres real
  cada fuente de emisión (respuestas a la raíz y a participantes, nuevo seguidor, solicitud y aceptación, moderación de
  comentario y de suspensión social, hitos de likes y de guardados, lanzamientos, premios), los `CHECK` y los únicos
  parciales,
  las cascadas de retracción, los filtros de privacidad (actor desactivado, bloqueo, respuesta o comentario oculto,
  lista oculta, disco retirado, moderación exenta y sin moderador), la agrupación por hilo y por día en la zona `tz`,
  la lectura aparte de la raíz para el enlace al hilo, la paginación por cursor sin saltos, la solicitud pendiente que
  se acepta al volver a seguir un perfil que se hizo público, visto vs. leído, los defectos de preferencias por tipo,
  las pestañas "Para ti" / "Novedades", el contador que no suma novedades, `newReleases`, la escala de hitos (10, 25, solo el hito que se cruza, sin hitos atrasados en un comentario que ya los había pasado, el destino de un hito en un comentario de álbum,
  repetición), aislamiento entre destinatarios y el contador bajo 10 ms con 100 seguidores. Desde
  `add-notification-digest-and-awards` también verifica los avisos de premios (nominación, victoria, Salón de la Fama,
  la historia fuera de la ventana de 30 días que no avisa, la ceremonia anunciada que solo emite nominaciones, una
  entrada por ceremonia con la victoria por delante, la carga repetida, la corrección que oculta la entrada sin borrar
  la fila y la preferencia única `artist_award`), el resumen semanal con un transporte simulado (opt-in, email
  verificado, semana vacía, todo leído, doble corrida, fallo de una entrega, `--dry-run`) y la baja firmada (token
  válido, alterado, firmado con otro secreto y de una cuenta inexistente).
- `smoke-test-release-calendar.ts` mockea ListenBrainz, MusicBrainz y Cover Art Archive, crea
  artistas y release-groups con MBID `5e0ce000-0000-4000-8000-000000008*` y usuarios `smoke_cal_*`,
  **respalda el calendario de lanzamientos y lo restaura al terminar** (también si falla) y borra sus
  fixtures. Si se interrumpió, limpiar con
  `DELETE FROM app_user WHERE username LIKE 'smoke_cal_%'; DELETE FROM release_calendar_entry WHERE
  release_group_mbid::text LIKE '5e0ce000%'; DELETE FROM release_group WHERE mbid::text LIKE
  '5e0ce000%'; DELETE FROM artist WHERE mbid::text LIKE '5e0ce000%';` y volver a correr
  `scripts/sync-release-calendar.ts`. Necesita las migraciones `0063` y `0076` aplicadas. Verifica el lock, las
  exclusiones (sencillo, en vivo, reedición, sin carátula, no indexado), que solo lo mostrado entra al
  catálogo, la selección personal ("Anunciado", catálogo a 150 días, relleno "Destacado"), el
  reemplazo de la ventana, que un fallo conserva el calendario y, desde `add-notification-milestones-and-releases`,
  los avisos de lanzamiento (seguidor, colaboración con un segundo artista principal, repetición sin duplicados,
  ventana de 14 días, anunciado, sencillo con y sin la opción activa, reedición sin aviso, riel sin sencillos y
  fan-out de 500 seguidores).
- `smoke-test-album-editions.ts` y `smoke-test-personnel-credits.ts` (fixtures
  compartidos en `scripts/smoke-album-fixtures.ts`) crean un álbum, ediciones,
  grabaciones, obras, un sello y artistas con MBID sintéticos `5e0ce000-0000-4000-8000-*`
  y los borran al terminar (también si fallan). Si se interrumpieron, limpiar con
  `DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000%'; DELETE FROM work WHERE
  mbid::text LIKE '5e0ce000%'; DELETE FROM recording WHERE mbid::text LIKE '5e0ce000%';
  DELETE FROM label WHERE mbid::text LIKE '5e0ce000%'; DELETE FROM artist WHERE
  mbid::text LIKE '5e0ce000%';` (en ese orden: el `ON DELETE CASCADE` limpia releases,
  pistas, ediciones, créditos, vínculos grabación ↔ obra, créditos de autoría y
  pertenencias). Verifican la ingesta paginada de ediciones, variantes y pistas
  adicionales, el índice único de representativa, la re-canonicalización, los créditos
  de personal y la autoría de obras (compositores y letristas).
- `smoke-test-artist-discography.ts` crea dos bandas, un artista invitado y cientos de
  release-groups con el mismo prefijo sintético `5e0ce000-0000-4000-8000-*` y los borra al
  terminar (también si falla); si se interrumpió, la limpieza de arriba lo cubre. Verifica la
  discografía paginada sin bootlegs, los tipos crudos, la marca de fuera de la discografía (sin
  borrar) y su reversión, la primera visita parcial de un artista con más de 300 discos, la
  sincronización interrumpida sin marcas y la simulación sin escritura. Desde
  `refresh-discography-on-new-releases` (necesita la migración `0064` aplicada) también verifica la
  verificación barata de la página 1, el recorrido completo cuando cambia el total o pasan 30 días y la
  solicitud de resincronización desde el calendario de lanzamientos. Para eso inserta entradas en
  `release_calendar_entry` con el mismo prefijo (las borra al terminar). La marca queda acotada a los
  artistas del smoke, sin tocar los reales. Si se interrumpió, a la limpieza de arriba sumar
  `DELETE FROM release_calendar_entry WHERE release_group_mbid::text LIKE '5e0ce000%';`.
- `smoke-test-artist-profile.ts` crea una banda y un integrante con el mismo prefijo
  sintético `5e0ce000-0000-4000-8000-*` (el `ON DELETE CASCADE` limpia enlaces, textos por
  idioma y pertenencias) y los borra al terminar (también si falla); si se interrumpió, la
  limpieza de arriba lo cubre. Mockea MusicBrainz y Wikimedia (no sale a internet ni necesita
  `WIKIMEDIA_USER_AGENT` real). Verifica la ficha con la misma request que las pertenencias,
  los enlaces curados, la foto con crédito, los textos por idioma con respaldo, el lugar con
  país, los `CHECK` de la migración `0054` (y el enlace de setlist.fm, que necesita la `0090`), que un fallo de Wikimedia conserva los datos y el
  retiro de fotos.
- `smoke-test-artist-lineup.ts` crea una banda, tres integrantes o músicos de apoyo, otra banda
  y un solista con el mismo prefijo sintético `5e0ce000-0000-4000-8000-*` (el `ON DELETE
  CASCADE` limpia pertenencias, períodos y apoyo) y los borra al terminar (también si falla); si
  se interrumpió, la limpieza de arriba lo cubre. Mockea MusicBrainz. Verifica los períodos con
  las marcas aparte en una sola request, el apoyo (también a un solista), la clasificación y la
  lectura, la sincronización de integrantes sin tocar al resto de la banda, la actualización que
  suma y quita integrantes y los `CHECK` de la migración `0055`.
- `smoke-test-genres.ts` **carga la taxonomía de géneros real** (`data/genres/taxonomy.json`) más
  6 géneros sintéticos (MBID `5e0ce000-0000-4000-8000-*`, slugs `smoke-*`): cargar solo los
  sintéticos ocultaría los reales. Crea una banda y dos álbumes con el mismo prefijo y, al terminar
  (también si falla), borra artista, álbumes y géneros sintéticos; la taxonomía real queda cargada
  tal como está en el archivo. Si se interrumpió, a la limpieza de arriba sumar
  `DELETE FROM genre WHERE mbid::text LIKE '5e0ce000%';` (después de borrar artistas y álbumes:
  las semillas referencian el género con `RESTRICT`). Mockea MusicBrainz y Wikidata. Verifica la
  carga idempotente, el retiro de un género (oculto, conserva semillas), las semillas de artista y
  de álbum, el QID del álbum desde el browse, la herencia acotada a 3 y Explorar por familia y por
  género con subgéneros. Desde `show-genres` también crea un usuario `smoke_gen_*` (lo borra al terminar;
  si se interrumpió: `DELETE FROM app_user WHERE username LIKE 'smoke_gen_%';`) y verifica los
  géneros de las cabeceras, la página de género, la búsqueda y que la identidad musical se valida
  contra la taxonomía. Desde `add-genre-votes` crea además cuatro votantes `smoke_gen_<sello>_<n>` (también los
  borra al terminar; el `ON DELETE CASCADE` limpia sus valoraciones, votos y restricciones; el mismo `LIKE
  'smoke_gen_%'` los cubre) y verifica los votos de género: elegibilidad, propuesta que reemplaza la herencia, puntaje
  con principal y secundarios, cifras desde 5 votantes, cuenta desactivada, supervivencia del voto, semilla
  neutralizada, tope de 8 y suspensión social. Desde `redesign-genre-page` crea además un álbum sintético
  (`5e0ce000-0000-4000-8000-*7203`, lo cubre el mismo `LIKE` de arriba), listas `… (smoke)` y, de usuarios
  `smoke_gen_<sello>pg_*`, una reseña, valoraciones y un pendiente (todo cae por `ON DELETE CASCADE` al borrar a los
  usuarios y los álbumes; el mismo `LIKE 'smoke_gen_%'` los cubre) y el texto de Wikimedia (`genre_localized_text`) de
  los géneros sintéticos, que cae con ellos. Mockea Wikidata y Wikipedia. El género `smoke-sin-wikidata` se borra dentro
  del propio script. Verifica décadas, subgéneros y sus cantidades, artistas de un subgénero, filtros y órdenes, listas y reseñas (privacidad, bloqueo,
  moderación), huella, que el editor del perfil agrega y quita géneros, y la sincronización del texto "Sobre el género". Necesita la migración `0059` aplicada.
  Desde `add-genre-artist-discovery` crea además seis artistas `Smoke Descubre …` (MBID `5e0ce000-…-73xx`), sus álbumes
  (`…-74xx` y `…-7311`) y usuarios `smoke_gen_<sello>ad_*` (seguidores, valoraciones, favoritos, pendientes y escuchas
  caen por `ON DELETE CASCADE`; el mismo `LIKE 'smoke_gen_%'` los cubre). La sección borra sus artistas y álbumes al
  terminar para no alterar las siguientes. Mockea el browse de discografía de MusicBrainz de un artista sin explorar.
  Verifica tamaño y debut solo con la discografía explorada (sin explorar o con 0 discos no es corta), filtros y órdenes,
  «artista conocido» por cada señal (también por un disco donde colabora), aislamiento entre personas, disco destacado,
  el riel «Para descubrir» (umbral de 4 y exclusión) y el completado de una discografía sin explorar. Desde la
  migración `0060` (herencia de géneros materializada, ADR 0028) también compara, sobre todo el catálogo, la vista
  `release_group_effective_genre` con su definición anterior (diferencia vacía en ambos sentidos) y ejercita los
  triggers de `credit`, `artist_genre_seed` y `genre.kind`; crea álbumes `…-7501`/`…-7502` y los borra al terminar.
  Desde `modernize-genre-page` inserta además cuatro nominaciones `Nominación (smoke)` en una edición de premio existente (si no hay premios cargados, omite
  esa parte) y las borra enseguida; si se interrumpió: `DELETE FROM award_nomination WHERE nominee_text = 'Nominación (smoke)';`. Verifica los niveles de
  «Por dónde empezar», que una nominación no cuenta y la carátula de cada década.
  Necesita la migración `0060` aplicada.
