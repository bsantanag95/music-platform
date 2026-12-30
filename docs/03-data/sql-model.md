# Modelo SQL — music-platform

Versión narrada de `schema.sql`. Para cada tabla: propósito, relaciones, restricciones y por qué existen. La definición completa de columnas y tipos vive en el propio `schema.sql`, versionado junto al código.

## `app_user`

**Propósito:** identidad de quien usa la aplicación — base para valorar, comentar y, más adelante, seguir actividad de otros usuarios.

**Relaciones:** referenciada por `rating`, `comment`, `session` y `auth_identity`.

También puede tener roles de plataforma en `user_role`, restricciones temporales en
`user_restriction`, y ser actor de auditoría de acciones de roles o moderación.

**Audiencia por defecto:** `default_audience` (TEXT nullable, migración `0034`, `CHECK` en
`private` / `followers` / `public`) es una preferencia opcional para el contenido **nuevo** de
biblioteca (favoritos, diario, listas, colección). `NULL` significa "según el tipo": cada tipo
conserva su default (favoritos `public`, listas y colección `followers`, diario `private`), por eso
no hay `DEFAULT` de columna ni backfill. Se aplica solo al crear; nunca reescribe filas existentes.
Precedencia al crear: valor explícito de la petición > `default_audience` > default del tipo.

**Aceptación de los Términos (migración `0096`, cambio `add-terms-acceptance`, ADR 0061):** `terms_accepted_at`
(TIMESTAMPTZ), `terms_version` (TEXT, la fecha de `/terms` vigente al aceptar: `TERMS_VERSION` en `src/lib/terms.ts`) y
`terms_accepted_via` (TEXT, `checkbox` = casilla del registro con email, `notice` = aviso junto al botón de Google). El `CHECK`
`chk_app_user_terms_acceptance` las exige juntas o ninguna. Nulas en las cuentas anteriores y en las creadas por scripts: no
se inventa una aceptación; no hay backfill. `GET /api/me/export` las incluye.

**Cuenta y seguridad (migración `0039`, cambio `rework-account-settings`):** `username_changed_at`
(TIMESTAMPTZ nullable; nulo = nunca cambió el usuario; base del enfriamiento de 30 días) y `locale`
(TEXT nullable, `CHECK IN ('es','en')`; nulo = sin preferencia, se conserva el idioma de la ruta).
`username` sigue siendo `UNIQUE` sensible a mayúsculas por historia; la disponibilidad de un cambio
nuevo compara con `lower()` (ver `username_alias`).

**Identidad musical (migración `0040`, `rework-account-settings` Fase 2):** `self_roles`, `genres` y
`listening_formats` son `TEXT[] NOT NULL DEFAULT '{}'` con `CHECK (cardinality(...) <= N)` (3, 5, 5).
Los valores permitidos **no** se validan en la base (lista cerrada en `src/lib/music-identity.ts`):
agregar un género es cambiar código, no una migración. Desde la migración `0056`
(`add-genre-taxonomy`) las claves de `genres` son **slugs de la taxonomía** (`genre.slug`, 22
estilos; un test las verifica contra `data/genres/taxonomy.json`): la migración reescribió
`soul-funk` → `soul`, `funk` e `indie` → `indie-rock`, `indie-pop` sin duplicados, y aborta en vez
de recortar si una elección migrada supera 5. `show_local_time` (`BOOLEAN NOT NULL DEFAULT
false`) exige `timezone` (`chk_app_user_local_time`). La migración también deja en `NULL` las
`timezone` previas que no existan en `pg_timezone_names` (eran texto libre que ninguna vista mostraba).

**Datos personales (migración `0042`, cambio `profile-personal-info`):** `country` (`TEXT NULL`,
`CHECK (country IS NULL OR country ~ '^[A-Z]{2}$')`: código ISO de dos letras; la lista de países vive en
`src/lib/personal-info.ts`, la base solo asegura el **formato**) y `pronoun_set` (`TEXT NULL`: clave de la
lista cerrada `he`/`she`/`they`, sin `CHECK` de valores, igual que géneros y roles). Un `CHECK`
(`chk_app_user_pronouns_exclusive`: `pronoun_set IS NULL OR pronouns IS NULL`) impide el estado mixto:
o hay una clave de la lista o hay un texto libre («Otro» en `pronouns`), nunca los dos. Sin backfill:
las columnas nacen en `NULL` y `location`/`pronouns` anteriores se conservan (ahora ciudad o región y
«Otro»). La vista del perfil (`getProfileView`) vacía `country`, `location`, `pronouns` y `pronoun_set`
para quien no tiene acceso a un perfil privado.

**Foto de perfil (migración `0045`, openspec `connect-avatar-upload`):** `avatar_image_id`
(`UUID NULL`, `REFERENCES image(id) ON DELETE SET NULL`). Apunta a la fila de `image` que
representa la foto de perfil actual del usuario. `NULL` = sin foto (se muestra el monograma
determinista por username). Al subir una foto nueva, la fila anterior queda huérfana de esta
referencia pero no se borra automáticamente (la limpieza de imágenes sin referencia es un
proceso aparte). Al borrar la foto, se limpia la columna; la fila de `image` queda para
recolección posterior.

**Cuenta desactivada (migración `0041`, `rework-account-settings` Fase 3):** `deactivated_at`
(TIMESTAMPTZ nullable; nulo = cuenta activa). Desactivar solo escribe esta columna y borra las sesiones;
no toca ninguna otra tabla, así que valoraciones, reseñas, comentarios, listas, favoritos, diario y
seguimientos se conservan. Toda consulta que muestre personas filtra con `activeUserCondition()`
(`services/auth/account-status.ts`). Eliminar la cuenta es `DELETE FROM app_user`: las tablas del
usuario declaran `ON DELETE CASCADE`; solo las de auditoría (`moderation_action`, `user_role_action`,
`editorial_action` como actor y `user_list.editorial_*`) usan `RESTRICT`, y por eso una cuenta con
historial no se puede eliminar (Postgres responde `23001`).

**El catálogo no borra contenido de la gente (migración `0100`, openspec `fix-db-medium-priority`):** las claves foráneas
del contenido que escribe o elige la gente hacia `release_group`, `recording` y `artist` son `ON DELETE RESTRICT`:
`rating`, `review`, `comment`, `favorite`, `listen_entry`, `collection_entry`, `wanted_entry`, `want_to_listen_entry`,
`user_list_item`, `user_pinned_item`, `user_list.journey_artist_id`, `artist_follow`, `concert_entry`,
`release_group_genre_vote`, `discography_preference`, `discography_share`, `year_top` y `year_hidden`. Borrar una entidad
del catálogo con contenido de usuarios falla con `23001` en vez de borrarlo en silencio; una futura fusión de duplicados
tendrá que mover antes ese contenido. Los datos derivados del catálogo (créditos, ediciones, semillas y herencia de géneros,
enlaces y textos del artista, pertenencias, `notification.release_group_id`) siguen en cascada. Cada una de esas claves
tiene un índice que empieza por su columna (parcial `WHERE … IS NOT NULL` en las columnas de objetivo excluyentes), igual
que las de `notification`, `content_report`, `moderation_action.user_id`, los resaltados, `user_list_pin.list_id`,
`release_calendar_entry.release_group_id` y `award_nomination.anchor_release_group_id`. Las columnas de auditoría
(`moderated_by`, `editorial_*`) no se indexan: solo se recorren al borrar una cuenta.

**Una posición por persona (migración `0100`):** `uq_user_pinned_item_position` y `uq_user_profile_link_position`,
`UNIQUE (user_id, position)`. El reemplazo de destacados y enlaces bloquea además la fila de `app_user` con
`FOR NO KEY UPDATE`; las altas en listas, Caminos y recorridos bloquean la de `user_list` mientras calculan la posición.

**Última visita al feed (migración `0078`, `redesign-feed-people`):** `feed_seen_at` (TIMESTAMPTZ nullable; nulo =
nunca abrió `/me/feed` desde esa versión). La mueve `PUT /api/me/feed/seen` al abrir la página; las entradas posteriores
a la marca anterior se muestran bajo "Nuevo desde tu última visita". Mismo patrón que `notifications_seen_at`.

## `user_profile_prompt`

**Propósito:** las preguntas del perfil de una persona (capability `profile-music-identity`): hasta 3,
una línea cada una, que la Placa muestra en su ficha.

**Columnas y restricciones:** `user_id` (FK a `app_user`, `ON DELETE CASCADE`), `prompt_key` (de una
lista cerrada validada en la aplicación), `answer` (`CHECK char_length BETWEEN 1 AND 100` y sin `\r`/`\n`),
`position` (`SMALLINT`, `CHECK BETWEEN 0 AND 2`). `UNIQUE (user_id, prompt_key)` impide responder dos
veces la misma pregunta y `UNIQUE (user_id, position)` con `position` 0..2 hace que la base impida una
cuarta. El conjunto se reemplaza completo al guardar (borrado + inserción en una transacción).

## `username_alias`

**Propósito:** reserva del usuario anterior durante 30 días tras un cambio de usuario (capability
`account-username`). Mientras dura, nadie más puede registrarse, darse de alta con Google ni cambiarse a
ese usuario, y `/users/<anterior>` redirige al usuario actual.

**Columnas e índices:** `user_id` (FK a `app_user`, `ON DELETE CASCADE`), `username`, `created_at`,
`expires_at` (`CHECK expires_at > created_at`). `uq_username_alias_lower` es único sobre
`lower(username)`; `idx_username_alias_user` y `idx_username_alias_expires_at` sirven a la limpieza. Los
alias vencidos **no se consultan** (todas las lecturas filtran `expires_at > now()`) y se borran al
renombrar; no hay job.

## `email_change_token`

**Propósito:** cambio de email pendiente de confirmar (capability `account-credentials`). El email de
`app_user` **no cambia** hasta consumir el token.

**Seguridad:** igual que `email_verification_token`: solo el hash SHA-256 del token opaco (el token en
claro viaja únicamente en el enlace del correo al email **nuevo**), TTL de 24 horas, un solo token
vigente por usuario (`uq_email_change_token_user`; un pedido nuevo lo reemplaza con `INSERT … ON
CONFLICT`) y borrado físico al confirmar (`DELETE … RETURNING` dentro de la transacción que actualiza el
email). Guarda `new_email` (ya en minúsculas). `ON DELETE CASCADE`.

## `user_role`

**Propósito:** asignaciones acumulables de roles de plataforma (`moderator`/`admin`/
`editorial_curator`). La ausencia de filas representa a un usuario común. `UNIQUE (user_id, role)`
impide duplicar una asignación.

La asignación inicial se realiza mediante operaciones internas y conserva `granted_by` y
`created_at`; `user_role_action` mantiene el historial de concesiones y revocaciones.

## `user_restriction`

**Propósito:** restricciones temporales con alcance. La primera versión admite `social_activity`:
bloquea nuevas acciones públicas/sociales, pero no el login ni la lectura del contenido propio o
público. La restricción es activa cuando comenzó, no fue revocada y no expiró.

Conserva motivo, actor, fechas de inicio/expiración y revocación. No elimina contenido existente.

## `content_report` y `moderation_action`

`content_report` recibe reportes de comentarios, reseñas, perfiles de usuario, conciertos, enlaces «Escuchar» o elementos propios de una tier list
(`tier_custom_item_id`, `ON DELETE CASCADE`, con `uq_content_report_open_tier_custom_item` para uno abierto por persona y elemento; `0126`) (`comment_id`,
`review_id` o `user_id`, exactamente uno — migración `0024`) y evita reportes pendientes duplicados
por autor y objetivo. `moderation_action` registra ocultaciones/restauraciones, resoluciones y
descartes de reportes y suspensiones/revocaciones sociales con su actor, objetivo (comentario,
reseña, lista, restricción o usuario), motivo y fecha; el `CHECK` de `action` admite `hide`,
`restore`, `report_resolve`, `report_dismiss`, `suspend_social` y `revoke_social` (migración `0023`), y desde la `0126` `hide_image` y
`restore_image` (retirar o restaurar solo la imagen de un elemento propio de una tier list, objetivo `tier_custom_item_id`, `ON DELETE SET NULL`). Los FK del objetivo son `ON DELETE SET NULL` para conservar la auditoría cuando el objetivo desaparece (p. ej. al eliminar una cuenta con restricciones), por eso el `CHECK` admite **como máximo** un objetivo (`num_nonnulls(...) <= 1`, migración `0046`); antes exigía exactamente uno y el `SET NULL` violaba `23514`.

Lo mismo vale para el actor que cierra: `content_report.resolved_by` y `user_restriction.revoked_by` son `ON DELETE SET NULL`, y sus `CHECK` de la `0022` exigían fecha y actor a la par (`(resolved_at IS NULL) = (resolved_by IS NULL)`), así que borrar la cuenta de quien resolvió un reporte o revocó una restricción dejaba la fecha sin actor y fallaba con `23514` (un 500; además saltaba antes que el `RESTRICT` de `moderation_action.actor_id`, que debía dar el 409). La migración `0109` los reemplaza por `chk_content_report_resolved` y `chk_user_restriction_revoked`: *si hay actor, hay fecha* (`resolved_by IS NULL OR resolved_at IS NOT NULL`), y el registro se conserva sin autor, igual que en `catalog_report`. Quien además tiene filas en `moderation_action` sigue sin poder borrarse (`RESTRICT`, `409 ACCOUNT_DELETION_BLOCKED`).

Comentarios, reseñas y listas tienen `moderation_status` (`visible`/`hidden`) para separar la
moderación reversible del borrado físico del autor. `user_list` agrega además `is_official`,
`official_published_by`, `official_published_at` y `official_withdrawn_at` (migración `0023`) para
la publicación editorial; solo una cuenta con permiso administrativo puede establecerlo, y solo
sobre listas de la cuenta curadora `@exploracion` (las listas generales de `/explore`), nunca sobre
listas personales de otros usuarios. Una lista editorial "retirada" conserva `is_official = false`
con `official_withdrawn_at` poblado, lo que la distingue de una lista curadora que nunca fue oficial
y la excluye del descubrimiento público mientras siga retirada.

La migración `0025` (cambio `add-editorial-curator-role`) agrega a `user_list`
`editorial_author_id` (la persona que creó el borrador; el `owner_id` sigue siendo `@exploracion`,
que no puede iniciar sesión), `editorial_submitted_at` y `editorial_submitted_by` (propuesta para
publicación). El estado editorial se deriva por presencia de estas columnas más `is_official` y
`official_withdrawn_at`: **borrador** (`is_official = false`, `official_withdrawn_at IS NULL`,
`editorial_author_id` poblado, `editorial_submitted_at` nulo), **propuesta** (igual, con
`editorial_submitted_at` poblado), **publicada** (`is_official = true`) y **retirada**
(`is_official = false`, `editorial_author_id` poblado, `official_withdrawn_at` poblado). El rol
`editorial_curator` autoriza crear/editar/proponer (`editorial.author`) pero no publicar ni retirar
(`editorial.publish`).

`editorial_action` (migración `0025`) audita las acciones de autoría editorial —creación, edición,
propuesta, publicación y retirada— y, desde `0070`, `feature` / `unfeature` (destacar, quitar, reordenar o
reprogramar una colección destacada de `/explore`) con `actor_id`, `list_id` y `created_at`, siguiendo el patrón de
`user_role_action` y `moderation_action`. El FK a `user_list` es `ON DELETE CASCADE`: al borrar un
borrador nunca publicado desaparece su historial, que no tiene nada público que auditar. Los
borradores nunca publicados (`is_official = false` y `official_withdrawn_at IS NULL`) pueden
borrarse; las listas publicadas o retiradas no.

`official_tournament_deletion` (migración `0122`, `add-official-tournament-delete`) registra los torneos oficiales borrados: `actor_id`
(`ON DELETE RESTRICT`, como el resto de la auditoría), `title`, `entity_type`, `size` y `created_at`. El cuadro ya no existe, así que el título
se copia; `editorial_action` no sirve para esto porque su FK a `user_list` es `CASCADE` y se lleva el rastro con el cuadro.

`password_hash` es nullable para permitir usuarios autenticados mediante proveedores externos.
Cuando tiene valor, contiene únicamente el hash Argon2id de la contraseña local; nunca se guarda la
contraseña en texto plano.

`profile_visibility` (migración `0007`) es `'public'` o `'private'`, con default `'public'`. Define
la visibilidad predeterminada del perfil; las actividades futuras podrán sobrescribirla con una
audiencia propia.

`onboarded_at` (`TIMESTAMPTZ` nullable, migración `0020`, cambio `add-two-door-onboarding`):
nulo = el onboarding de dos puertas (`/welcome`) está pendiente. Se fija al completar o
saltar el flujo. Mientras sea nulo, la redirección post-alta lleva a `/welcome` e Inicio
muestra un enlace pasivo. La migración hace `UPDATE app_user SET onboarded_at = created_at`
— todos los usuarios preexistentes quedan onboardeados y nunca ven `/welcome`.

## `user_profile_link`

**Propósito:** enlaces externos del perfil (migración `0014`, hasta 5 por usuario validados en el
servicio), con orden explícito (`position`).

**Restricciones:** `kind` es un conjunto cerrado con `CHECK` `chk_user_profile_link_kind`:
`bandcamp`, `lastfm`, `discogs`, `instagram`, `youtube`, `soundcloud`, `x`, `tiktok`, `spotify` y
`other` (Enlace). `x`, `tiktok` y `spotify` se añadieron en la migración `0035` (cambio
`add-profile-link-validation`; el `CHECK` original de `0014` era anónimo y esa migración lo
reemplaza) y `website`, idéntico a `other` salvo la etiqueta, se unificó en `other` en la `0036`
(las filas se convirtieron conservando URL y posición). `url` ≤ 400 caracteres.

Solo se guarda la `url` canónica. Para los tipos por usuario (todos salvo `other`) la
URL se construye a partir del usuario que escribió la persona (`https://www.instagram.com/ana`) y el
usuario se vuelve a derivar de la URL cuando hace falta (`src/lib/profile-links.ts`); no hay columna
`handle`. Los enlaces anteriores a esa validación que no coinciden con su tipo se conservan y se
validan al editarlos.

## `user_follow`

**Propósito:** relación unilateral de seguimiento entre usuarios, con solicitudes para perfiles
privados (migración `0007`).

**Relaciones:** `follower_id` y `followed_id` referencian `app_user`.

**Restricciones:**

- `FOREIGN KEY` con `ON DELETE CASCADE` en ambas direcciones.
- `UNIQUE (follower_id, followed_id)` impide más de una relación por pareja.
- `CHECK (follower_id <> followed_id)` impide auto-seguimiento.
- `status` es `'pending'` o `'accepted'`: seguir un perfil público crea `accepted`; seguir un
  perfil privado crea `pending`. Aprobar cambia a `accepted`; rechazar, cancelar o dejar de seguir
  elimina la fila.
- `updated_at` lo mantiene el trigger `trg_user_follow_touch` (reutiliza `fn_touch_updated_at`).

## `artist_follow`

**Propósito:** relación unilateral **usuario → artista** (migración `0021`, cambio
`add-artist-following`, Fase 2 de `redefine-content-hierarchy`). Señal de afinidad,
descubrimiento y organización personal. Distinta de `favorite` con objetivo artista (gusto
declarado) y de `user_follow` (usuario → usuario).

**Relaciones:** `user_id` referencia `app_user`, `artist_id` referencia `artist`; ambas con
`ON DELETE CASCADE`.

**Restricciones:**

- **Sin `status`**: un artista no aprueba solicitudes. Seguir = insertar la fila; dejar de
  seguir = borrarla. Toggle idempotente.
- `UNIQUE (user_id, artist_id)` (`uq_artist_follow_pair`): un usuario sigue a un artista a
  lo sumo una vez.
- Índice `idx_artist_follow_artist` para recuperación por artista.

**Notificaciones de lanzamiento (implementadas en `add-notification-milestones-and-releases`, ADR 0046):** no
necesitaron columnas nuevas aquí. La sincronización del calendario resuelve el fan-out con un
`INSERT … SELECT` sobre `credit` (`role = 'primary'`) → `artist_follow` → `app_user` activo →
`notification_preference`; el aviso vive en `notification` con `release_group_id` y el único
`(recipient_id, release_group_id, kind)` lo hace idempotente. "Seguir" sigue siendo solo la fila de
esta tabla.

## `user_block`

**Propósito:** bloqueo básico entre cuentas (migración `0007`).

**Relaciones:** `blocker_id` y `blocked_id` referencian `app_user`.

**Restricciones:**

- `FOREIGN KEY` con `ON DELETE CASCADE` en ambas direcciones.
- `UNIQUE (blocker_id, blocked_id)` impide bloques duplicados.
- `CHECK (blocker_id <> blocked_id)` impide auto-bloqueo.

Mientras existe un bloqueo, no se pueden crear relaciones de seguimiento en ninguna dirección, se
eliminan las relaciones y solicitudes existentes entre ambas cuentas, y las acciones sociales
restringidas quedan bloqueadas en el backend.

## `auth_identity`

**Propósito:** vincula un `app_user` con una identidad de autenticación externa, comenzando por
Google y preparada para futuros proveedores OAuth/OIDC.

**Relaciones:** pertenece a exactamente un `app_user`.

**Identidad externa:** para proveedores OIDC, `provider_account_id` corresponde al claim `sub` y
`provider` identifica inequívocamente el issuer del proveedor.

**Restricciones:**

- `FOREIGN KEY (user_id)` referencia `app_user(id)`.
- `ON DELETE CASCADE` elimina la identidad cuando se elimina su usuario.
- `UNIQUE (provider, provider_account_id)` garantiza a nivel de PostgreSQL que una identidad
  externa no pueda vincularse a más de un `app_user`.
- `INDEX (user_id)` permite resolver eficientemente todas las identidades vinculadas a un usuario.
- El email del proveedor no sustituye al identificador estable ni produce vinculación automática
  por sí solo.

## `session`

**Propósito:** sesión server-side asociada a un usuario autenticado.

**Seguridad:** almacena únicamente el hash del token opaco enviado en la cookie; el token real
nunca se persiste ni se devuelve en JSON. Las sesiones expiradas no son válidas.

**Política:** hay dos tipos de sesión según `remember` (migración `0058`, ADR 0026). Una sesión
**mantenida** (`remember = true`, el valor por defecto y el de todas las anteriores) dura 30 días desde su
última actividad: la aplicación extiende `expires_at` en la misma escritura acotada (como mucho una cada
10 minutos) que actualiza `last_seen_at`. Una **no mantenida** (`remember = false`) caduca a las 24 horas
de iniciada y no se renueva. `created_at` nunca cambia, así que la autenticación reciente no se ve
afectada. El token se rota después
de autenticarse y ante eventos sensibles, pero no en cada request normal. Un usuario puede tener
varias sesiones activas. La revocación elimina la fila de sesión, individualmente o para todas las
sesiones del usuario. No se añade `revoked_at`: la ausencia de la fila invalida el token
inmediatamente.

**Dispositivo y actividad (migración `0039`):** `device_label` (TEXT nullable, `CHECK length <= 80`) es
una etiqueta legible derivada del User-Agent al crear la sesión (`Chrome · Windows`); **nunca** se
guarda el User-Agent completo ni la IP. `last_seen_at` se actualiza como mucho una vez cada 10 minutos.
Ambas son nulas en las sesiones anteriores, que siguen siendo válidas ("Dispositivo desconocido").

**Limpieza:** las sesiones expiradas se eliminan mediante un job periódico y mediante limpieza
oportunista durante operaciones de autenticación o resolución de sesión. La limpieza oportunista
no debe bloquear la respuesta principal.

**Columnas e índices:** `token_hash` es obligatorio y único para resolver un token opaco sin
persistir el token real. `idx_session_user` permite revocar las sesiones de un usuario y
`idx_session_expires_at` permite localizar sesiones vencidas para el job de limpieza. La FK a
`app_user` usa `ON DELETE CASCADE`. La restricción `expires_at > created_at` impide sesiones ya
vencidas al momento de crearse; la renovación de una sesión mantenida solo adelanta `expires_at`, así que
la restricción se sigue cumpliendo.

## `password_reset_token`

**Propósito:** token de un solo uso para restablecer la contraseña de una cuenta con contraseña
local. Lo genera `POST /api/auth/password/forgot` y lo consume `POST /api/auth/password/reset`.

**Seguridad:** igual que `session`, guarda únicamente el hash SHA-256 del token opaco; el token en
claro solo viaja en el link del correo. La expiración es de 30 minutos y el token es de un solo uso:
el consumo se implementa con un borrado atómico (`DELETE ... WHERE token_hash = ... AND
expires_at > now() RETURNING user_id`), sin columna `used_at`. Pedir un token nuevo elimina los
tokens previos del usuario, de modo que solo el último link emitido es válido.

**Relaciones:** pertenece a exactamente un `app_user`; `ON DELETE CASCADE`.

**Índices:** `uq_password_reset_token_hash` único para resolver el token sin persistirlo;
`uq_password_reset_token_user` único sobre `user_id`, que garantiza a nivel de PostgreSQL un solo
token vigente por usuario (un pedido nuevo reemplaza el anterior con `INSERT ... ON CONFLICT`);
`idx_password_reset_token_expires_at` permite localizar los vencidos para la limpieza. La
restricción `expires_at > created_at` impide tokens ya vencidos al crearse.

**Diferencias con `session`:** una sesión autentica; un token de reset solo autoriza un cambio de
contraseña. Al completarse el reset se eliminan todos los tokens del usuario y todas sus sesiones
(sin autologin). Las cuentas sin `password_hash` (Google) no pueden generar ni consumir tokens
(ADR 0014).

## `email_verification_token`

**Propósito:** token de un solo uso para verificar el email de una cuenta local. Lo genera el
registro (`POST /api/auth/register`) o el reenvío autenticado, y lo consume
`POST /api/auth/email/verify` (change `add-email-verification`).

**Seguridad:** igual que `password_reset_token`, guarda solo el hash SHA-256; el token en claro
viaja únicamente en el link del correo. TTL de 24 h, un solo uso por borrado atómico y un solo token
vigente por usuario (`uq_email_verification_token_user` + `INSERT ... ON CONFLICT`). Pedir un reenvío
reemplaza el token anterior.

**Relaciones:** pertenece a un `app_user`; `ON DELETE CASCADE`.

**Estado asociado:** `app_user.email_verified_at` (TIMESTAMPTZ nullable) registra si el email está
verificado. La migración `0033` hizo backfill de las cuentas preexistentes
(`email_verified_at = created_at`) y las altas de Google se marcan al crearse. La verificación
funciona en modo soft: no bloquea login ni acciones (ADR 0015).

**Índices:** `uq_email_verification_token_hash` único para resolver el token;
`uq_email_verification_token_user` único para un token por usuario;
`idx_email_verification_token_expires_at` para la limpieza. `CHECK (expires_at > created_at)` impide
tokens ya vencidos al crearse.

## `artist`

**Propósito:** representa tanto a una persona como a una banda, o al artista especial "Various Artists" usado en compilados. Un único `type` (`person` | `group` | `various`) evita duplicar la estructura entre ambos casos.

**Relaciones:** se conecta consigo misma a través de `membership` (persona ↔ grupo), y con `release_group`/`recording` a través de `credit`.

**Restricciones:** ninguna a nivel de columna más allá del `CHECK` de `type` — la validación de que una persona no pueda ser su propio grupo vive en `membership`.

**Índices:** por `name`, para búsqueda.

**Evolución (migración `0001_artist_type_unknown.sql`):** `type` admite además `'unknown'`. Se agregó al ingerir créditos (feat., colaboraciones) desde MusicBrainz: se crean filas "stub" con solo `mbid` y `name`, sin gastar una llamada extra a la API solo para conocer si es persona o grupo. Esas filas quedan en `unknown` hasta que alguien visita el perfil de ese artista directamente y se enriquece bajo demanda — el mismo patrón de cacheo aplicado de forma recursiva a los propios créditos.

**Evolución (migración `0050_search_trigram_indexes.sql`, openspec `redesign-scoped-search`):** los stubs que crea la búsqueda cuando MusicBrainz no informa el tipo del artista se guardan como `'unknown'` (antes caían en `'various'`, reservado a Various Artists). La migración corrigió los 369 stubs existentes en ese estado (ninguno tenía discografía sincronizada); el enriquecimiento bajo demanda re-deriva su tipo en la primera visita.

**Discografía completa (migración `0053_artist_discography_sync.sql`, openspec `fix-artist-discography-ingestion`):** `discography_synced_at` indica que hay discografía guardada; `discography_complete_at` (`TIMESTAMPTZ` nullable) que se recorrieron **todas** las páginas del browse de MusicBrainz (con `release-group-status=website-default`, sin bootlegs). Arranca en `NULL` para todos los artistas existentes, porque la ingesta anterior se cortaba en 100 release-groups: la próxima lectura completa la discografía en segundo plano. Una discografía completa se vuelve a sincronizar en segundo plano cuando `discography_complete_at` tiene más de 7 días, con un `pg_advisory_xact_lock` por artista. Las páginas se piden a MusicBrainz fuera de toda transacción; la transacción del candado relee el artista y guarda release-groups, créditos y marcas con su propio ejecutor (ADR 0063).

**Resincronización (migración `0064_artist_discography_refresh.sql`, openspec `refresh-discography-on-new-releases`):** tres columnas nullable, todas aditivas:

- `discography_mb_total` (`INTEGER`, `CHECK >= 0`): el `release-group-count` que informó MusicBrainz en el último recorrido completo no truncado. Con el tope de 20 páginas alcanzado queda en `NULL`. Es la base de la **verificación barata**: si la discografía ocupa más de una página y la página 1 trae el mismo total, se guardan esos 100 release-groups y no se piden los demás. La verificación barata no marca ni desmarca `discography_unlisted_at` y no toca `discography_complete_at`.
- `discography_checked_at` (`TIMESTAMPTZ`): última vez que la discografía se dio por vigente, por recorrido completo o por verificación barata. Los 7 días de frescura se miden desde el más reciente entre esta columna y `discography_complete_at`.
- `discography_refresh_requested_at` (`TIMESTAMPTZ`): al terminar cada sincronización del calendario de lanzamientos (`release_calendar_entry`), se escribe en los artistas con discografía guardada que figuran en una entrada no excluida cuyo release-group no tienen acreditado, salvo que su discografía se haya verificado en las últimas 24 h. Si es posterior a la última verificación, la próxima lectura resincroniza aunque no hayan pasado 7 días, y recorre todas las páginas.

Se recorren todas las páginas, sin atajo, si el total es desconocido, si hay una solicitud pendiente, si el último recorrido completo tiene más de 30 días o desde `scripts/backfill-artist-discography.ts`. `discography_complete_at` conserva su significado (última vez que se recorrieron todas las páginas) porque la página de artista y el descubrimiento de géneros lo leen como «discografía explorada»: pedir un refresco nunca lo vuelve `NULL`.

**Perfil del artista (migración `0054_artist_profile.sql`, openspec `enrich-artist-profile`, ADR 0021):**

- `bio` se renombró **`disambiguation`**: siempre guardó la desambiguación de MusicBrainz ("Chilean
  alternative rock band"), no una biografía. La búsqueda y las sugerencias la usan para distinguir
  homónimos; la página de artista no la muestra.
- **Ficha desde MusicBrainz** (misma request que las pertenencias, `inc=artist-rels+url-rels`):
  `country` (ISO de 2 letras, `CHECK`), `begin_area_name`, `end_area_name`, `life_begin` y
  `life_end` (texto con la precisión de MusicBrainz: `YYYY`, `YYYY-MM` o `YYYY-MM-DD`, `CHECK`) y
  `life_ended`. En una persona, inicio y fin son nacimiento y muerte; en un grupo, formación y
  separación. `profile_synced_at` (`NULL` = pendiente) se renueva cada 30 días en segundo plano.
- **Wikimedia**: `wikidata_id` (`CHECK` `^Q[0-9]+$`) sale solo de la relación `wikidata` de
  MusicBrainz; `wikimedia_synced_at` (`NULL` = pendiente, vigencia de 30 días).
- **Foto**: `photo_url` es la miniatura (≤500 px) de un archivo de Wikimedia Commons con licencia
  libre verificada; `photo_file`, `photo_author` (sin la etiqueta «Credit:» del principio: `photoAuthorOf`; la migración `0125` limpió las filas ya guardadas), `photo_license`, `photo_license_url` y
  `photo_source_url` guardan el crédito obligatorio (`CHECK chk_artist_photo_credit`: una foto
  guardada siempre tiene URL, licencia y enlace al archivo). `photo_blocked_at` es el retiro a
  pedido (`scripts/takedown-artist-photo.ts`): mientras tenga valor, no se asigna foto. `photo_origin` (migración `0106`):
  `wikidata` por defecto, o `curated`, la foto elegida por quien cura (`CHECK chk_artist_photo_curated`: exige archivo).
- **Géneros**: nunca los de MusicBrainz (etiquetas CC BY-NC-SA). Desde la migración `0056` el
  artista tiene géneros semilla de Wikidata P136 en `artist_genre_seed` (ver "Géneros"), que se
  refrescan con `wikimedia_synced_at`.

## `artist_link` (migración `0054`)

**Propósito:** enlaces curados del artista en orden fijo: `official` (sitio oficial), `bandcamp` y
`streaming` (la primera disponible entre Spotify, Apple Music, Deezer y YouTube Music) y, desde la
migración `0090`, `setlistfm` (página del artista en setlist.fm, de la relación `setlistfm` de MusicBrainz;
solo el enlace). Sin redes sociales ni el resto de las relaciones de URL de MusicBrainz. `UNIQUE (artist_id, kind)`, `CHECK`
sobre `kind`, `position` para el orden. La sincronización de la ficha reemplaza el conjunto.

## `artist_localized_text` (migración `0054`)

**Propósito:** textos del artista por idioma de la interfaz (`locale` acotado a `es` y `en`,
`UNIQUE (artist_id, locale)`): `description` (descripción corta de Wikidata, CC0), `summary`
(introducción del artículo de Wikipedia en texto plano, CC BY-SA 4.0) con `summary_title` y
`summary_url` (`CHECK`: un resumen siempre enlaza a su artículo, para la atribución) y
`place_label` (lugar de nacimiento o de formación ya traducido y con su país, "Viña del Mar,
Chile"). Si un idioma no tiene artículo, la lectura usa el resumen del otro e informa su idioma.

## Búsqueda local tolerante (migración `0050_search_trigram_indexes.sql`)

**Propósito:** que la búsqueda por tipo y las sugerencias del buscador encuentren coincidencias locales sin distinguir mayúsculas ni acentos, toleren errores menores y se ordenen (exacta → palabra completa → prefijo → similitud) **antes** de aplicar el tope. El `ILIKE '%q%' LIMIT n` anterior no tenía orden y dejaba fuera coincidencias exactas (buscar `icon` devolvía "Ennio Morricone" antes que la banda "Icon").

**Requisitos:** extensiones `pg_trgm` y `unaccent` (ambas de `contrib` y *trusted* desde PostgreSQL 13: las crea el dueño de la base sin superusuario).

**Función `search_normalize(text)`:** `lower(unaccent('public.unaccent', value))`, declarada `IMMUTABLE`. `unaccent(text)` a secas es `STABLE` (resuelve el diccionario vía `search_path`) y no puede usarse en un índice de expresión; el envoltorio con diccionario explícito sí. La normalización de puntuación y espacios de la consulta se hace en TypeScript (`src/services/catalog/search/normalize.ts`) antes de enviarla.

**Índices GIN `gin_trgm_ops` sobre `search_normalize(...)`:** `artist.name`, `release_group.title`, `recording.title`, `app_user.username` y `app_user.display_name`.

**Función `search_key(text)` e índice `idx_artist_search_key` (migración `0051_artist_search_key.sql`):** `search_normalize` más la misma regla de puntuación que `normalizeSearchText` (apóstrofo interno eliminado, resto de puntuación a espacio), de modo que "AC/DC" y "ac dc" comparten clave. El índice B-tree sobre `search_key(artist.name)` sirve la detección de "artista + título": igualdad del nombre del artista con cada extremo posible de la consulta, en una sola consulta con `= ANY(...)`. Llama a `public.search_normalize` calificado porque desde PostgreSQL 17 las funciones de un índice se evalúan con un `search_path` restringido.

**Columnas `search_text` (migración `0067_search_text_columns.sql`, ADR 0031):** `artist.search_text`, `release_group.search_text` y `recording.search_text` son columnas generadas **guardadas** (`GENERATED ALWAYS AS (public.search_key(nombre o título)) STORED`), cada una con un índice GIN `gin_trgm_ops` (`idx_*_search_text_trgm`). Las mantiene la base en cada `INSERT`/`UPDATE` del nombre: la aplicación nunca las escribe (en `schema.ts` se declaran con `generatedAlwaysAs`, así drizzle las excluye de las inserciones). Sirven las sugerencias de exactamente 2 caracteres, que buscan una palabra que empieza por ellos (`search_text ~ '(^| )ma'`): sobre la expresión de `0050` el índice encuentra los candidatos, pero Postgres recalculaba `unaccent` en cada uno para comprobarlo (100–130 ms con prefijos comunes como "th"); sobre la columna guardada es una comparación de texto. Como `search_key` convierte la puntuación en espacio, el separador espacio cubre "Rock-On". Los índices de `0050` se conservan para las consultas de 3+ caracteres y la búsqueda completa.

## `membership`

**Propósito:** resuelve el caso de referencia del proyecto (Roger Waters / Pink Floyd) — una persona puede pertenecer a uno o más grupos, con rol y período.

**Restricciones:**

- `person_id <> group_id`: un artista no puede ser miembro de sí mismo.
- `left_on >= joined_on` (cuando ambos existen): coherencia temporal.
- `UNIQUE (person_id, group_id)` impide duplicar la misma relación persona/grupo y permite hacer upsert idempotente.
- **Trigger `trg_membership_types`**: valida que `person_id` apunte a un `artist` con `type='person'` y `group_id` a uno con `type='group'`. No es posible expresar esto con un `CHECK` porque requiere consultar otra tabla.

Antes de crear la unicidad, la migración `0006_membership_sync.sql` consolida cualquier duplicado existente: conserva una fila canónica, combina los roles y conserva el intervalo más amplio representable. La inspección previa a aplicar esta migración en `music_platform_scratch` no encontró duplicados.

`artist.memberships_synced_at` es nullable. `NULL` indica que todavía debe intentarse la ingesta de memberships desde MusicBrainz; una fecha indica que la sincronización terminó correctamente y permite leer las relaciones exclusivamente desde PostgreSQL. La request a MusicBrainz sale fuera de toda transacción (ADR 0063): las solicitudes concurrentes del mismo proceso comparten una sola ejecución (`singleFlight`) y, después, una transacción corta toma un `pg_advisory_xact_lock` por artista y relee este flag; si otro proceso ya lo marcó, no escribe. Esa transacción hace upsert de artistas y memberships, elimina solo las relaciones actuales del artista que ya no aparecen en la respuesta válida y marca el flag al final; cualquier error revierte el conjunto completo.

**Resumen derivado (migración `0055_artist_lineup.sql`):** desde `add-artist-lineup-data`, `role`, `joined_on` y `left_on` son un resumen de los períodos de `membership_period` (unión ordenada de instrumentos, sin las marcas `original` ni `additional`; inicio y fin con `mergeMembershipDates`), escrito en la misma transacción. Los consumidores que solo necesitan el par (discografía de una persona, niveles de créditos, API del artista) siguen leyendo `membership`.

`artist.lineup_synced_at` (`NULL` = la alineación nunca se guardó con períodos) se escribe cada vez que se guardan pertenencias, períodos y apoyo; la alineación se renueva junto con la ficha cada 30 días.

## `membership_period`

**Propósito:** una fila por relación `member of band` de MusicBrainz. Un integrante que se fue y volvió tiene varios períodos (Vince Neil en Mötley Crüe: 1981–1992, 1997–2015, 2018–).

**Columnas:** `membership_id` (FK con `ON DELETE CASCADE`), `begin_date` y `end_date` (fecha con su precisión: `YYYY`, `YYYY-MM` o `YYYY-MM-DD`), `ended`, `instruments` (atributos crudos de MusicBrainz, sin las marcas), `is_founder` (atributo `original`) e `is_additional` (atributo `additional`).

**Restricciones:** formato de las fechas y año de fin no anterior al de inicio. Una relación incoherente en MusicBrainz se guarda sin fechas. Las filas se reemplazan completas en cada sincronización del par (nunca se actualizan, por eso no hay `updated_at`).

## `artist_support`

**Propósito:** músicos de apoyo (relaciones `instrumental supporting musician`, `vocal supporting musician` y `supporting musician` de MusicBrainz): una persona que apoya a un artista, grupo o solista, "en álbumes y/o en conciertos". MusicBrainz no distingue apoyo en vivo de apoyo en estudio.

**Columnas:** `musician_id` y `artist_id` (FK a `artist` con `ON DELETE CASCADE`), `kind` (`instrumental` | `vocal` | `general`), `instruments` (instrumentos o tipos de voz crudos), `begin_date`, `end_date`, `ended`.

**Restricciones:** `kind` acotado, `musician_id <> artist_id`, formato y orden de las fechas. Sin unicidad: una sincronización reemplaza las filas de su lado (el apoyo que recibe un grupo; el que da y recibe una persona).

No va en `membership` porque el artista apoyado puede ser una persona (lo que viola `trg_membership_types`) y porque los niveles de créditos del álbum tratan a toda pertenencia como integrante.

## `release_group`

**Propósito:** el álbum como concepto general — el nivel al que pertenecen la valoración y los comentarios de "el álbum", independiente de cuántas ediciones tenga.

**Restricciones:** `category` limitado a `studio`, `single_ep`, `compilation`, `live_other`.

**Tipos originales y discografía (migración `0053`, openspec `fix-artist-discography-ingestion`):**

- `primary_type` (`TEXT` nullable) y `secondary_types` (`TEXT[]` nullable): tipos crudos de
  MusicBrainz (`Album`, `EP`, `Single`, `Broadcast`, `Other` / `Compilation`, `Live`,
  `Soundtrack`, `Remix`, …). `NULL` = todavía no sincronizados; `{}` = sin secundarios. Sin
  `CHECK`, porque MusicBrainz puede agregar tipos. `category` se sigue calculando igual y la
  siguen usando recorridos, búsqueda y la franja de discografía del álbum; las secciones de la
  página de artista se derivan en código (`discographySection`) de estos tipos y del rol del
  crédito.
- `discography_unlisted_at` (`TIMESTAMPTZ` nullable): el release-group quedó **fuera de la
  discografía** — la última sincronización completa de un artista acreditado no lo devolvió
  (solo tiene ediciones bootleg, o MusicBrainz lo fusionó o borró). No se borra: conserva
  créditos, escuchas, valoraciones y colecciones, y su página de álbum sigue funcionando.
  Toda lectura de discografía lo excluye; una sincronización que vuelve a devolverlo le quita
  la marca.

**Géneros (migración `0056`, openspec `add-genre-taxonomy`):** `wikidata_id` (`TEXT` nullable,
`CHECK ^Q[0-9]+$`) es la entidad que MusicBrainz declara en la relación `wikidata` del álbum,
pedida en el mismo browse de discografía (`inc=…+url-rels`); `NULL` si no la declara o dejó de
hacerlo. `genres_synced_at` (`TIMESTAMPTZ` nullable): última sincronización de sus semillas
(`NULL` = nunca, vigencia de 30 días). Un cambio de `wikidata_id` la vuelve a `NULL`.

**Fecha de lanzamiento canónica (`first_release_date` / `first_release_year`, migración `0016`):**
la fecha del **álbum**, derivada de `first-release-date` de MusicBrainz (calculada sobre todas las
ediciones), no de la edición ingerida en `release.release_date`. `first_release_date` (`DATE`
nullable) solo se puebla con precisión diaria; `first_release_year` (`SMALLINT` nullable) con
cualquier año conocido — misma tolerancia a precisión parcial que `release.release_date`, nunca se
inventa mes ni día. La escribe `findOrIngestTracklist` como fuente autoritativa; los stubs de
búsqueda y discografía la siembran en la creación pero no la sobrescriben. Corregir filas ya
existentes: `scripts/recanonicalize-release-group.ts`. Índice `idx_release_group_first_year` para
ordenar la discografía por año.

**Carátula (`cover_thumb_url`, `cover_storage_key`, `cover_checked_at`, `cover_blocked_at`, migración `0047`):**
`cover_thumb_url` es la **URL servible** de la miniatura de 250px: la del storage propio cuando la
carátula está espejada y la de Cover Art Archive en otro caso. Es la **única fuente escribible** de
la carátula y ninguno de los ~25 lectores del read-model cambia. La resolución es a nivel de
**release-group**, sin ingestar el tracklist de una edición (patrón cover-only, ver
`04-api/contracts.md`). Columnas de operación del espejo (ADR 0018):

- `cover_storage_key` (`TEXT`, único, nullable): clave del objeto espejado
  (`covers/{mbid}/{sha256[0..12]}.webp`); fuente de verdad para operar el storage.
- `cover_checked_at` (`TIMESTAMPTZ`, nullable): momento de la última verificación concluyente
  contra CAA (encontrada o `404`); acota el reintento de negativos a una vez cada 7 días. No
  equivale a "resuelta" (ver `coverResolved` en `04-api/contracts.md`).
- `cover_blocked_at` (`TIMESTAMPTZ`, nullable): retiro a pedido; un álbum marcado no se vuelve a
  resolver, espejar ni mostrar por hotlink.
- `cover_color` (`TEXT`, nullable, `CHECK` `^#[0-9a-f]{6}$`) y `cover_color_source` (`TEXT`, nullable), migración `0118`: color
  dominante de la miniatura, para los lomos de la colección física, y la URL de la que salió. **Solo vale si el origen es igual a
  `cover_thumb_url`** (`currentCoverColor`): así un cambio de carátula lo invalida sin que cada escritor lo limpie. Origen al día
  con color nulo = imagen ilegible, no se reintenta. El retiro borra las dos. Dato derivado: se calcula al listar una colección,
  al espejar o con `scripts/backfill-cover-color.ts`.

Con el espejo habilitado (storage configurado **y** `COVER_ART_TAKEDOWN_EMAIL`), la resolución
hace un `GET` que sigue las redirecciones de CAA, convierte a WebP ≤250 px y guarda la clave y la
URL. Sin el espejo (o ante un error transitorio), guarda la URL de CAA (hotlink) o no escribe,
respectivamente. `cover_thumb_url` es `null` cuando el álbum no tiene carátula.

## `release`

**Propósito:** una edición concreta de un `release_group` (original, edición japonesa, remaster de aniversario). Aquí vive el tracklist real, vía `track`.

**Relaciones:** `release_group_id` obligatorio — toda edición pertenece a exactamente un álbum conceptual.

**Edición representativa (openspec: `canonicalize-release-group`):** se ingiere **una sola** edición
por álbum, elegida de forma determinista por `pickRepresentativeRelease`
(`src/services/catalog/representative-release.ts`): `Official` → fecha más temprana (una fecha parcial
cuenta como la más temprana compatible del grupo) → edición estándar
(sin `deluxe`/`remaster`/`signed`/`exclusive`/… en título o disambiguation) → país primario →
packaging estándar → recuento de pistas cercano a la mediana → formato (CD, después digital) →
desempate por `mbid`. `edition_label` se deriva de la
edición elegida (`disambiguation` → sufijo de título → `"standard"`), ya no es siempre `"original"`.
Corregir una elección subóptima ya ingerida no toca datos sociales
(`scripts/recanonicalize-release-group.ts`).

**Varias ediciones por álbum (migración `0048`, openspec: `enrich-album-editions-and-credits`):**
un `release_group` puede tener varias filas `release` — la **representativa** y ediciones cuya
tracklist se ingirió bajo demanda (variantes con pistas adicionales). `is_representative` marca la
edición cuya tracklist es "la del álbum", y el índice único parcial
`uq_release_representative (release_group_id) WHERE is_representative` garantiza **a lo sumo una**
por álbum. Toda lectura de "la tracklist del álbum" filtra `is_representative`. La
re-canonicalización intercambia la marca (la anterior queda como edición no representativa) en vez
de borrar y reingerir. La edición representativa se elige entre **todas** las ediciones del grupo
(browse paginado `/release?release-group=`), no entre las 25 que devuelve el lookup del grupo.

**Créditos de personal (`personnel_synced_at`, migración `0048`):** `NULL` indica que los créditos de
personal (`personnel_credit`) de esta edición y de sus grabaciones están pendientes. Es distinto de
`credits_synced_at`, que cubre los créditos de autoría (`credit`).

**Autoría de obras (`works_synced_at`, migración `0049`):** `NULL` indica que las obras de las
grabaciones de esta edición y sus autores (`work`, `recording_work`, `work_credit`) están
pendientes. Arranca en `NULL` para las ediciones previas a la migración (estado real: nunca se
pidió). La sincronización diferida y `scripts/backfill-personnel-credits.ts` tratan como pendiente
una edición con `personnel_synced_at` **o** `works_synced_at` nulo: una sola request de edición
completa ambos.

**Carátula (`cover_thumb_url`) — DEPRECADA:** columna legada de la resolución de carátula, que pasó a
`release_group.cover_thumb_url` (migración `0003`). Ya **no se escribe** desde la app; el read-model
(`album-detail.ts`) la usa solo como fallback de compatibilidad para filas pre-migración
(`release_group.coverThumbUrl ?? release.coverThumbUrl`). No introducir escrituras nuevas sobre esta columna.

**Sincronización de créditos (`credits_synced_at`):** marca de tiempo nullable que indica cuándo se
sincronizaron los créditos de esta edición. Si es `NULL`, los créditos no fueron sincronizados
(releases cacheados antes de la implementación de créditos). La re-sincronización se hace con el
script `scripts/backfill-release-credits.ts`, nunca dentro del path de lectura del álbum
(migración `0004`).

**Fechas y precisión:** `release_date` es `DATE` nullable. MusicBrainz entrega fechas con distinta
precisión (`YYYY`, `YYYY-MM` o `YYYY-MM-DD`); la ingesta normaliza cada valor con
`normalizeReleaseDate` (`src/services/musicbrainz/mappers.ts`):

- `YYYY-MM-DD` válido (verificando calendario) → se guarda tal cual.
- `YYYY`, `YYYY-MM`, ausente o inválido → se guarda `null`.

No se convierte una fecha parcial al primer día del año/mes: inventaría una precisión que
MusicBrainz no proporciona y la UI no debe presentar como exacta.

**Evolución futura (`release_year`):** la página debe poder mostrar al menos el año de
lanzamiento aunque no exista fecha exacta. Para eso, la siguiente evolución del esquema añadirá
una columna nullable `release_year` (entero), separada de `release_date`:

- Fecha completa → se guardan ambos valores.
- Fecha parcial → se guarda el año conocido en `release_year` y `release_date` queda `null`.
- La UI mostrará `release_year` como fallback cuando `release_date` sea nulo.

Esa columna **no está implementada todavía**; requiere una migración SQL y un change separado.

## `release_edition`, `label` y `release_edition_label`

**Propósito (migración `0048`):** el resumen de **cada** edición que MusicBrainz reporta para un
`release_group`, tenga o no tracklist ingerida (eso último es `release`). Alimenta la pestaña
Ediciones, la fila Sello del álbum, la elección de la edición representativa y la detección de
variantes con pistas adicionales.

- `release_edition`: `mbid` único; título, desambiguación, estado (`Official`, `Promotion`,
  `Bootleg`, `Pseudo-Release` o `NULL`), `release_date` (solo con precisión diaria) +
  `release_year` (cualquier precisión — mismo criterio que `release_group.first_release_year`),
  país, embalaje, `formats` (un formato por disco, en orden), `medium_count` y `track_count`
  (`NULL` si MusicBrainz no informa el recuento). `updated_at` por trigger.
- `label`: sello como entidad propia, identificado por `mbid`.
- `release_edition_label`: sello y número de catálogo de una edición, en el orden de MusicBrainz
  (`position`). `CHECK (num_nonnulls(label_id, catalog_number) >= 1)`: hay ediciones con número de
  catálogo sin sello identificado.

**Sincronización:** `release_group.editions_synced_at` (`NULL` = pendiente). La ingesta hace upsert
idempotente por `mbid`; sellos, números de catálogo y relaciones son datos centrales de
MusicBrainz (CC0).

## `personnel_credit`

**Propósito (migración `0048`):** créditos de personal — las relaciones de artista de MusicBrainz
sobre una edición (`release_id`: suele ser arte y diseño) o una grabación (`recording_id`:
instrumento, voz, producción, ingeniería, mezcla). Separado de `credit`, que modela la autoría
visible (`primary` / `featured`) y admite un solo crédito por artista y destino; un músico tiene
varias relaciones por pista.

- `relation_type`: el tipo de MusicBrainz tal cual (`instrument`, `vocal`, `producer`, …). Se guardan
  **todos** los tipos; la clasificación en niveles (integrantes, invitados, producción, arte y otros)
  es de lectura (`src/services/catalog/personnel-levels.ts`).
- `attributes`: instrumentos y matices (`guitar`, `lead vocals`, `assistant`), ordenados para que la
  unicidad sea estable. `credited_as`: `target-credit` cuando difiere del nombre del artista.
- `CHECK (num_nonnulls(release_id, recording_id) = 1)` e índices únicos parciales
  `uq_personnel_credit_release` / `uq_personnel_credit_recording` sobre
  `(destino, artist_id, relation_type, attributes)`.

## `work`, `recording_work` y `work_credit`

**Propósito (migración `0049`, openspec: add-songwriter-credits):** compositores y letristas. En
MusicBrainz la autoría cuelga de la **obra** (*work*), no de la grabación, y la misma obra la
comparten la versión de estudio, las versiones en vivo y los covers. Llega en la misma request de
edición que la tracklist (`inc=…+work-rels+work-level-rels`), sin requests adicionales.

- `work`: una fila por obra (`mbid` único) con su título. `updated_at` por trigger.
- `recording_work`: grabación ↔ obra (PK compuesta; una grabación puede tener varias obras, p. ej.
  un medley), con los `attributes` del vínculo (`cover`, `live`, `instrumental`, `medley`,
  `partial`), ordenados.
- `work_credit`: relaciones de artista de la obra con el tipo de MusicBrainz tal cual (`writer`,
  `composer`, `lyricist`, `librettist`, `arranger`, `translator`, …), `attributes` ordenados y
  `credited_as`. `UNIQUE (work_id, artist_id, relation_type, attributes)`. Las relaciones con otro
  destino (editoriales) no se guardan.

Separado de `personnel_credit` (créditos de **grabación**) para no repetir los autores en cada
versión ni mezclar los dos ejes. La lectura por álbum y por canción vive en
`src/services/catalog/personnel-levels.ts`.

## `recording`

**Propósito:** la grabación única que acumula valoración y comentarios, sin importar en cuántas ediciones aparezca.

**Restricciones:**

- Un remaster de audio **nunca** crea una fila nueva aquí — reutiliza el mismo `id`, tal como se definió en `01-domain/business-rules.md`.

**Versiones (migración `0052`, openspec: redesign-song-page, ADR 0020):** las columnas
`variant_type` y `variant_of_id` de `0000` se retiraron porque nunca se completaron. Qué versión
es una grabación (en vivo, cover, instrumental…) lo dicen los `attributes` de su vínculo con la
obra en `recording_work`, y la obra conecta las versiones entre sí: la **grabación original** de
una obra es la que no lleva `live` ni `cover` y tiene el primer disco de estudio más temprano (si
ninguna está en un disco de estudio, el disco más temprano). Se resuelve al leer, en
`src/services/catalog/recording-versions.ts`.

## `track`

**Propósito:** la posición concreta de una `recording` dentro de una `release` — número de disco y de posición.

**Restricciones:** `UNIQUE (release_id, disc_number, position)` — dos canciones no pueden ocupar la misma posición física en la misma edición.

## `credit`

**Propósito:** conecta artistas con álbumes o canciones, resolviendo feat., dúos y compilados sin una FK directa (ver ADR 0004).

**Restricciones:**

- `CHECK (num_nonnulls(release_group_id, recording_id) = 1)`: un crédito pertenece a exactamente un objetivo.
- Índices únicos parciales (`uq_credit_pos_*`, `uq_credit_artist_*`): garantizan que no haya dos artistas en la misma posición, ni el mismo artista repetido, dentro del mismo objetivo. Son parciales porque un `UNIQUE` normal no detecta duplicados cuando una de las columnas de destino es `NULL` (`NULL <> NULL` en SQL).

**Ejemplo:** "Mark Ronson feat. Bruno Mars" son dos filas: `position=0, role=primary, join_phrase='feat.'` y `position=1, role=featured`.

## Géneros (migración `0056_genre_taxonomy.sql`, openspec `add-genre-taxonomy`, ADR 0023)

Taxonomía de géneros de MusicBrainz (dump core, CC0) y géneros semilla de Wikidata P136 (CC0).
Nunca se guardan votos ni etiquetas de MusicBrainz (CC BY-NC-SA).

- **`genre`**: `id` UUID PK · `mbid` UUID único · `slug` único (`CHECK ^[a-z0-9]+(-[a-z0-9]+)*$`;
  clave estable de URL, API e identidad musical, en inglés para todos los idiomas) · `name` (nombre
  de MusicBrainz) · `name_es` (etiqueta en español de Wikidata vía P8052 o corrección curada; `NULL`
  = se muestra `name`) · `wikidata_id` (`CHECK ^Q[0-9]+$`, índice parcial: traduce los QIDs de
  P136) · `kind` (`style` | `descriptor` | `hidden`) · `created_at` / `updated_at` (trigger
  `trg_genre_touch`). Las filas las escribe `scripts/load-genre-taxonomy.ts` desde
  `data/genres/taxonomy.json`; un género que MusicBrainz retiró queda `hidden`, no se borra.
  `wikimedia_synced_at` (migración `0059`, `TIMESTAMPTZ` nullable): última sincronización del texto
  "Sobre el género" con Wikimedia (vigencia de 30 días; `NULL` = nunca).
- **`genre_relation`**: `(genre_id, related_genre_id, kind)` PK, `kind` ∈ `subgenre_of` |
  `fusion_of` | `influenced_by`, siempre "`genre_id` es subgénero de / fusión de / influido por
  `related_genre_id`"; `CHECK genre_id <> related_genre_id`; índice por `(related_genre_id, kind)`
  para bajar a los subgéneros. `ON DELETE CASCADE` en ambos lados.
- **`genre_family`**: las 30 familias (`key` PK, `axis` `sound` | `scene` | `other`, `position` única: sonidos 1–15, escenas 16–28,
  otras 29–30). Las inserta la migración `0056` y la `0130` les pone el eje, que reemplaza a `tier`, y retira `world` (ADR 0097); tras
  `0130` hay que correr `scripts/load-genre-taxonomy.ts`. Coinciden con `GENRE_FAMILIES` (`src/db/genre-family.test.ts`); sus nombres viven en `messages/*/catalog.json` (`genres.families`).
- **`genre_family_member`**: `(genre_id, family_key)` PK, N:M, calculada por el script de
  generación (`data/genres/curation.ts`); índice por familia.
- **`artist_genre_seed`** / **`release_group_genre_seed`**: `(artist_id | release_group_id,
  genre_id)` PK, `position` (orden de Wikidata, `CHECK >= 0`), `created_at`. Se reemplazan completas
  en cada sincronización (sin `updated_at`). FK a `genre` `ON DELETE RESTRICT` (un género retirado
  queda oculto), al artista/álbum `ON DELETE CASCADE`. Separadas de los votos de la comunidad.
- **`release_group_genre_vote`** (migración `0057`, cambio `add-genre-votes`): voto de la comunidad
  sobre un género de un álbum. `(user_id, release_group_id, genre_id)` única, `value`
  `CHECK IN (-1, 1)`, `created_at`/`updated_at` (trigger). FK al usuario y al álbum
  `ON DELETE CASCADE`; al género `RESTRICT`. Votar un género que el álbum no tiene lo propone. El
  tope de 8 por persona y álbum, que el género sea de estilo y la interacción previa con el álbum se
  validan en el servicio (un `CHECK` no cuenta filas); el voto sobrevive a que la persona quite la
  interacción.
- **`genre_localized_text`** (migración `0059`, cambio `redesign-genre-page`, ADR 0027): texto "Sobre el género" por
  idioma. `id` UUID PK · `genre_id` (FK `ON DELETE CASCADE`) · `locale` (`CHECK IN ('es','en')`; única
  por `(genre_id, locale)`) · `description` (descripción corta de Wikidata, CC0) · `summary` /
  `summary_title` / `summary_url` (introducción del artículo de Wikipedia, CC BY-SA 4.0, con el título y la URL canónica
  que la atribución exige; `CHECK summary IS NULL OR summary_url IS NOT NULL`) · `created_at` / `updated_at` (trigger).
  Se llega al ítem solo por `genre.wikidata_id`; el texto no se traduce ni se modifica.
- **Índice `idx_app_user_genres`** (migración `0059`): GIN sobre `app_user.genres`, para contar por contención (`@>`) las
  personas que declaran un género.
- **Vista `release_group_genre_score`** `(release_group_id, genre_id, seed, up, down, score,
  seed_position)`: `seed` es 1 si el género es semilla propia del álbum (visible, no `hidden`);
  `up`/`down` cuentan los votos sobre géneros de estilo de cuentas con `deactivated_at IS NULL`;
  `score = seed + up - down`.
- **Vista `release_group_effective_genre`** `(release_group_id, genre_id, position, inherited,
  score)`: los géneros del álbum con `score > 0`, con `position` = rango por puntaje descendente
  (1 = principal; desempate: `seed_position` y nombre); si ninguno tiene puntaje positivo, los
  **3 primeros géneros de estilo** de su artista principal (primer crédito `primary` por
  `position`), con `inherited = true` y `score = 0` (esa herencia sale de la tabla
  `release_group_inherited_genre`, ver abajo; la vista exige `genre.kind = 'style'` y la ausencia de puntaje positivo
  en lectura). Excluye `hidden`; los descriptores no se
  heredan ni se votan. Es la única definición que usan Explorar, Caminos, la huella de gusto y las
  cabeceras.
- **`release_group_inherited_genre`** (migración `0060`, cambio `add-genre-artist-discovery`, ADR 0028): herencia de
  géneros materializada. `(release_group_id, genre_id)` PK, `position` (`CHECK >= 0`: el orden de la semilla del
  artista), índice por `genre_id`, FK `ON DELETE CASCADE` a ambos lados. Guarda solo los 3 primeros géneros de estilo del
  primer artista principal del álbum; el puntaje y los votos no se materializan. La mantienen triggers: sobre `credit`
  (por fila, solo créditos principales de álbum), sobre `artist_genre_seed` (por sentencia, con tablas de transición)
  y sobre `genre` (cambio de `kind`), todos vía `recompute_inherited_genres(uuid[])` (idempotente);
  `rebuild_inherited_genres()` la reconstruye entera. La aplicación nunca la escribe.
- **`release_group_tag`** (migración `0014`) **se eliminó**: sus filas las sembraba un script con
  datos inventados.

## `rating`

**Propósito:** la valoración dual (estrellas + valoración detallada) sobre un artista, álbum o canción.

**Presentación (cambio `rebalance-catalog-detail-pages`):** el modelo sigue aceptando los
tres tipos de objetivo, pero las páginas de detalle ya no los exponen igual — el rating de
**canción** vive detrás de una divulgación secundaria y el de **artista** no se muestra en
absoluto (la expresión de artista pasa a ser una nota corta). Los ratings de artista/canción
creados antes del cambio se conservan intactos; solo cambia qué renderiza la UI.

**Restricciones:**

- `CHECK (num_nonnulls(artist_id, release_group_id, recording_id) = 1)`: un objetivo exacto por valoración.
- `CHECK (stars BETWEEN 0.5 AND 5 AND stars = ROUND(stars*2)/2.0)`: pasos de 0.5.
- `CHECK` de banda (`chk_rating_detailed_score_band`, migración 0111): la valoración detallada, si existe, debe caer dentro de la banda que corresponde a las estrellas elegidas, que devuelve `fn_score_band(stars)`. Las bandas no son lineales (½★ 1–20 … 3★ 71–80 … 5★ 96–100; ADR 0081) — la regla de coherencia definida en `01-domain/business-rules.md`, aplicada en la base, no solo documentada. Espejo en TS: `SCORE_BANDS_BY_STARS` (`src/lib/rating-range.ts`). La 0111 reescaló los puntajes existentes dentro de su banda sin tocar `updated_at`.
- Índices únicos parciales (`uq_rating_user_*`): un usuario solo puede tener una valoración vigente por objetivo.
- **Trigger `trg_rating_touch`**: mantiene `updated_at` automáticamente en cada edición.

**Índices de recencia (migración `0099`, openspec `fix-db-high-priority`):** `idx_rating_updated (updated_at DESC, id DESC)`
para "Recientes" de `/activity` e Inicio, e `idx_rating_user_updated (user_id, updated_at DESC, id DESC)` para el feed y el
rastro propio. Coinciden con el orden y con el cursor `(updated_at, id) < (…)` de esas listas. El de autor reemplaza al
antiguo `idx_rating_user (user_id)`, que borra la misma migración. Además, índices por objetivo (`idx_rating_artist`,
`idx_rating_release_group`, `idx_rating_recording`).

## `comment`

**Propósito:** comentarios de texto libre, independientes de la valoración — a diferencia de `rating`, no hay restricción de unicidad por usuario y objetivo.

**Índices de recencia (migración `0099`):** `idx_comment_created (created_at DESC, id DESC)` y
`idx_comment_user_created (user_id, created_at DESC, id DESC)`, con el mismo uso que los de `rating`. El de autor cubre
también la FK `user_id`.

**Restricciones:** `CHECK (num_nonnulls(artist_id, release_group_id, recording_id) = 1)`, igual que `credit` y `rating`. Desde la
migración `0112` (cambio `add-tournaments-phase1`) la restricción se llama `chk_comment_single_target` y suma `duel_id`:
`num_nonnulls(artist_id, release_group_id, recording_id, duel_id) = 1` (la de `0000` no tenía nombre y Postgres la llamó
`comment_check`). `duel_id UUID NULL REFERENCES duel(id) ON DELETE RESTRICT`, con `idx_comment_duel`.

**Tema (`topic`, migración `0065`, cambio `add-artist-comment-topics`):** columna `TEXT NULL` con el tema de
los comentarios **de artista** — catálogo cerrado `start` ("Para empezar") · `albums` · `songs` · `general`
(por defecto). Los comentarios de álbum y canción tienen `topic NULL`. Tres `CHECK` con nombre, separados a
propósito para que el cambio de respuestas solo recree uno: `chk_comment_topic_values` (valor del catálogo),
`chk_comment_topic_artist_only` (solo con `artist_id`) y `chk_comment_artist_topic_required` (todo comentario de
artista tiene tema). La migración dejó las notas de artista previas en `general` (no se inventa un tema).
Índice parcial `idx_comment_artist_topic (artist_id, topic, created_at DESC) WHERE artist_id IS NOT NULL` para
el filtro por tema. El tema no se edita después de publicar.

**Respuestas (`parent_id`, migración `0066`, cambio `add-comment-replies`):** `parent_id UUID NULL REFERENCES
comment(id) ON DELETE CASCADE`. Una respuesta es una fila de `comment` con padre, y el padre es siempre una
**raíz** (`parent_id NULL`): un solo nivel, normalizado por el servicio (responder a una respuesta cuelga la
nueva de la misma raíz). La respuesta copia el objetivo de su raíz (`artist_id`, `release_group_id` o
`recording_id`) —lo fija el servicio, nunca el cliente— y
**hereda el tema**: tiene `topic NULL`. Por eso `chk_comment_artist_topic_required` se recreó como
`artist_id IS NULL OR topic IS NOT NULL OR parent_id IS NOT NULL`, y `chk_comment_reply_no_topic`
(`parent_id IS NULL OR topic IS NULL`) impide que una respuesta tenga tema propio. Que el padre sea una raíz del
mismo objetivo cruza filas y no es un `CHECK`: lo impone el servicio. Hasta `add-album-song-comment-replies`
(ADR 0077) el servicio solo admitía respuestas en artista; álbum y canción se habilitaron sin migración. Borrado físico (ADR 0009): borrar una raíz
borra sus respuestas y, por su propio FK, los likes de unas y otras. Índice parcial `idx_comment_parent
(parent_id, created_at) WHERE parent_id IS NOT NULL` para leer el hilo. Las lecturas de «comentarios como
contenido de primer nivel» (listado, feed, actividad, populares) filtran `parent_id IS NULL`.

**Idioma (`language`, migración `0134`, cambio `add-content-language`, ADR 0103):** código del idioma del texto, detectado al publicar y en cada
edición, o `NULL` si no se sabe. `chk_comment_language` exige la forma (`^[a-z]{2,3}$`); la lista cerrada vive en `src/lib/content-languages.ts`.
Sin índice: nada filtra por idioma.

## `comment_like`

**Propósito:** likes en comentarios (migración `0062`, cambio `add-comment-likes`). Registro **anónimo**:
solo deduplica (un like por persona y comentario) y alimenta el conteo; la identidad de quien likeó
no se expone nunca, ni al autor. `PRIMARY KEY (comment_id, user_id)` (sin id propio: nada la
referencia) e índice `idx_comment_like_user`. Ambos FK son `ON DELETE CASCADE`: los comentarios y las
cuentas se borran físicamente (ADR 0009). El conteo es `COUNT(*)` sobre la PK, **excluyendo cuentas
desactivadas** (reaparecen al reactivar); no hay contador denormalizado. Que el autor no pueda likear su
propio comentario cruza tablas y no es un `CHECK`: lo impone el servicio.

## `review`

**Propósito:** la reseña como entidad propia (migración `0017`, cambio `add-album-review`) — la
postura crítica del usuario sobre una obra: texto largo (`body`, 1–10000), `title` opcional, editable.
Distinta de `comment` (nota conversacional corta, N por objetivo). **El rating no se guarda acá**:
`rating` es la única fuente de verdad; el listado lo trae por `LEFT JOIN` sobre `(user_id, <target>)`
y refleja el valor vigente (o `null` si el autor borró su rating). Borrar la reseña **no** toca el
rating; borrar el rating deja la reseña con rating `null`.

**Restricciones:**

- `CHECK (num_nonnulls(artist_id, release_group_id, recording_id) = 1)`: un objetivo exacto, misma
  forma que `rating`/`comment` (no polimórfica).
- `CHECK (title IS NULL OR char_length(title) BETWEEN 1 AND 120)` y `CHECK (char_length(body) BETWEEN 1 AND 10000)`.
- Índices únicos parciales (`uq_review_user_*`): **una reseña vigente por usuario y objetivo** (como `rating`).
- **Trigger `trg_review_touch`**: mantiene `updated_at`.
- **Idioma (migración `0134`, cambio `add-content-language`):** `language` como en `comment`, y `language_source` (`auto` por defecto, o `author` si lo
  eligió quien la escribió, que se conserva al editar el cuerpo). `chk_review_language`, `chk_review_language_source` y
  `chk_review_language_author` (un idioma elegido nunca es `NULL`). El relleno (`scripts/backfill-content-language.ts`) desactiva
  `trg_review_touch` dentro de su transacción para no cambiar `updated_at`.
- **Índices de recencia (migración `0099`):** `idx_review_updated (updated_at DESC, id DESC)` e
  `idx_review_user_updated (user_id, updated_at DESC, id DESC)`, con el mismo uso que los de `rating`.

**Restricción de producto (no de esquema):** en esta versión solo se escriben reseñas de álbum
(`REVIEWABLE_TARGET_TYPES` en `src/services/reviews.ts`). La tabla admite los tres objetivos desde
ya — habilitar artista/canción no requiere migración.

## `listen_entry`

**Propósito:** el diario de escucha (Fase 5, cambio `add-listen-diary-reactions`). Registra cada
momento en que un usuario quiere dejar constancia de que algo sonó. Es **append-only**: no hay
índice único por usuario/objetivo — un usuario puede tener tantas entradas sobre el mismo álbum
como escuchas quiera registrar, y una nueva entrada nunca reemplaza una anterior.

**Campos:**

- `user_id` y exactamente uno de `artist_id` / `release_group_id` / `recording_id`
  (`CHECK (num_nonnulls(...) = 1)`, mismo patrón polimórfico que `rating`/`comment`).
- `listen_context`: `first_listen`, `relisten` o `rediscovery` (el servidor propone
  `first_listen` en la primera entrada del usuario sobre el objetivo y `relisten` en las
  siguientes; el usuario puede corregirlo).
- `body`: impresión breve opcional, `CHECK (body IS NULL OR length(body) <= 500)`.
- `reaction`: reacción emocional opcional (`liked`, `loved`, `obsessed`, `neutral`, `disliked`).
  **`NULL` (ausencia de dato) es distinto de `neutral` (elección explícita).** Esta columna
  **reemplaza deliberadamente las estrellas**: `listen_entry` no tiene valoración numérica ni
  ninguna relación con `rating` — la gramática de sensación es independiente de la gramática de
  valoración (los textos de reacción viven en i18n, no en la base).
- `audience`: `private`, `followers` o `public`, con `DEFAULT 'followers'`. Se persiste desde el
  inicio para alimentar el futuro feed y el perfil; en este incremento solo se consulta el diario
  propio.

**Índices:** `idx_listen_entry_user_created` (diario por usuario, fecha descendente) y uno por
objetivo (`idx_listen_entry_artist`, `idx_listen_entry_release_group`, `idx_listen_entry_recording`).

## `favorite`

**Propósito:** señal simple de interés (Fase 5, cambio `add-favorites-and-lists`). Marca
liviana sobre un artista, un álbum o una canción, sin escala numérica. Es un toggle
idempotente: un usuario tiene a lo sumo un favorito por objetivo.

**Campos:**

- `user_id` y exactamente uno de `artist_id` / `release_group_id` / `recording_id`
  (`CHECK (num_nonnulls(...) = 1)`, mismo patrón polimórfico que `rating`/`comment`).
- `audience`: `private`, `followers` o `public`, con `DEFAULT 'followers'`. Independiente de
  la audiencia de escuchas, ratings y comentarios.
- `created_at`: fecha de creación.

**Restricciones:**

- `CHECK (num_nonnulls(artist_id, release_group_id, recording_id) = 1)`: un objetivo exacto
  por favorito.
- `UNIQUE (user_id, artist_id)`, `UNIQUE (user_id, release_group_id)`,
  `UNIQUE (user_id, recording_id)`: un usuario tiene a lo sumo un favorito por objetivo.
  Estos índices únicos son la base del toggle idempotente.

**Índices:** `idx_favorite_user_created` (favoritos propios, fecha descendente) y uno por
objetivo (`idx_favorite_artist`, `idx_favorite_release_group`, `idx_favorite_recording`).

## `want_to_listen_entry`

**Propósito:** señal prospectiva "quiero escuchar esto" (cambio `add-want-to-listen`).
Mismo patrón de objetivo polimórfico que `favorite`, pero **acotada a artista y álbum**: sin
`recording_id`, las canciones quedan fuera por decisión de producto. Se retira desde la app
(no por trigger) cuando el usuario registra una escucha del mismo objetivo — ver
`createListenEntry` en `src/services/diary/diary.ts`.

**Campos:**

- `user_id` y exactamente uno de `artist_id` / `release_group_id`
  (`CHECK (num_nonnulls(...) = 1)`, dos columnas en vez de tres).
- `created_at`: fecha de creación. Sin `audience`: es una lista de gestión personal, sin
  superficie pública ni de terceros (a diferencia de `favorite`).

**Restricciones:**

- `CHECK (num_nonnulls(artist_id, release_group_id) = 1)`: un objetivo exacto por entrada.
- `UNIQUE (user_id, artist_id)`, `UNIQUE (user_id, release_group_id)`: un usuario tiene a lo
  sumo una entrada por objetivo. Base del toggle idempotente.

**Índices:** `idx_want_to_listen_entry_user_created` (listado propio, fecha descendente) y
uno por objetivo (`idx_want_to_listen_entry_artist`, `idx_want_to_listen_entry_release_group`).

## `user_album_pin` (eliminada)

**Retirada en la migración `0038`** (cambio `simplify-profile-curation`). Guardaba el orden
manual de hasta 6 álbumes favoritos fijados (migración `0019`); la sección "Álbumes
favoritos" del perfil se eliminó porque repetía la fila de álbumes de Favoritos. Los
`favorite` de álbum y su audiencia no cambian, y el álbum definitorio de la Tarjeta de
Identidad es una referencia directa en `user_showcase` (migración `0030`), sin relación con
esta tabla. El orden manual perdido no se puede reconstruir.

## `user_showcase` — tono del perfil

Una fila por usuario con el himno (`anthem_recording_id`) y el artista y álbum definitorios
(`defining_artist_id`, `defining_release_group_id`, migración `0030`) de la Tarjeta de Identidad.

- `profile_tone` (migración `0097`, cambio `redesign-user-profile-phase3`): color de acento del
  perfil en hex `#rrggbb`, derivado de la carátula del álbum definitorio cuando el dueño lo elige
  o lo cambia (`src/services/profiles/tone.ts`); `NULL` sin álbum, sin arte o sin matiz saturado
  (el perfil usa el ámbar). `CHECK (profile_tone IS NULL OR profile_tone ~ '^#[0-9a-f]{6}$')`.
  Dato derivado: se recalcula con `scripts/backfill-profile-tone.ts`.

## `user_list`

**Propósito:** cabecera de una lista curada (Fase 5, cambio `add-favorites-and-lists`).
Colección con título, descripción opcional y un tipo de entidad fijo. La primera versión es de
propiedad de un único usuario (no colaborativa) y de un solo tipo de entidad (no mixta).

**Campos:**

- `owner_id`: propietario de la lista.
- `entity_type`: `'artist'`, `'release-group'` o `'recording'` — fijo al crear, no
  modificable después. En kebab-case (migración `0011`), igual que el contrato
  de API (`SocialTargetTypeSchema`).
- `title`: obligatorio, hasta 100 caracteres.
- `description`: opcional, hasta 500 caracteres.
- `audience`: `private`, `followers` o `public`, con `DEFAULT 'followers'`.
- `created_at`, `updated_at`: `updated_at` lo mantiene el trigger
  `trg_user_list_updated_at`. Si la transacción tiene `app.preserve_updated_at = 'on'` el trigger
  conserva el valor anterior (migración `0037`, cambio `apply-default-audience`); sin el indicador
  pone `now()` como siempre. Solo lo activa "Aplicar a lo existente".

**Índices:** `idx_user_list_owner_created` (listas propias, fecha descendente),
`idx_user_list_owner_audience` (listas públicas de un usuario en su perfil) e `idx_user_list_updated
(updated_at DESC, id DESC)` (listas públicas recientes de Inicio y eventos de lista del feed; migración `0099`).

**Subtipos vía `kind`:** además de `'standard'`, `kind` admite `'artist_journey'` (migración
`0027`, cambio `add-artist-journey` — recorrido personal sobre la discografía de un artista,
`journey_artist_id`/`journey_archived_at`) y `'custom_journey'` (migración `0043`, cambio
`add-camino` — un Camino armado a mano, sin artista asociado; reusa `journey_archived_at`, deja
`journey_artist_id` en `NULL`). Ambos subtipos derivan su progreso ("completo"/"en curso") en
lectura contra `listen_entry` (`src/services/journeys/progress.ts`) — nunca lo persisten — y
quedan excluidos de toda lectura genérica de `user_list` (Mis listas, Guardadas, Descubrir,
conteos de la huella de gusto).

**Tema y "sobre qué"** (migración `0098`, cambio `add-list-themes-phase1`):

- `theme`: para qué existe la lista, de un vocabulario cerrado (`chk_user_list_theme`):
  `start_here`, `recommendations`, `personal_ranking`, `hidden_gems`, `moment`, `history`,
  `connections`, `year_review`, `curiosities`, `other`. `NULL` = sin tema: listas previas a la
  migración (sin backfill) y altas del sistema que todavía no lo declaran (colecciones generadas,
  borradores editoriales). La API lo exige al crear una lista y no deja volver a `NULL`. Camino y
  recorrido de artista nacen con `start_here`; Top N y tier list, con `personal_ranking`.
- `subject_artist_id` / `subject_genre_id`: de qué trata la lista, a lo sumo uno
  (`chk_user_list_single_subject`), `ON DELETE SET NULL`. Independiente del contenido. El recorrido
  de artista guarda su artista también aquí.
- Índices parciales: `idx_user_list_theme_created` (`theme, created_at` donde hay tema) para el
  filtro de `/lists`, e `idx_user_list_subject_artist` / `idx_user_list_subject_genre`.

## `user_list_featured`

**Propósito:** marca una `user_list` como **colección destacada** del descubrimiento
`/explore` (migración `0018`, cambio `add-album-discovery`). Presencia de fila = destacada;
`rank` (SMALLINT, `NOT NULL`, `CHECK > 0`) es el desempate del orden del riel editorial
(ya **no es único** desde `0069`). Las filas las escribe la generación de colecciones
(`src/services/discovery/collections`, `scripts/seed-discovery.ts`), no una acción de usuario.

**Desde `0069`** (cambio `automate-explore-collections`, ADR 0033) la fila lleva además:
`source` (`curated` | `template`, default `curated`), `template_key` y `period_key` (obligatorias si
`source='template'`), `starts_at` (default `now()`), `expires_at` (opcional, `> starts_at`) y `weight`
(SMALLINT, default 0). Índice único parcial `(template_key, period_key) WHERE source='template'` (una lista por
plantilla y período) e índice de lectura `(weight DESC, rank)`.

**Desde `0071`** (cambio `unify-explore-collections`, ADR 0038) la fila lleva `family` (`NOT NULL`, `CHECK` sobre
`ephemeris` | `awards` | `releases` | `discovery` | `rankings`, índice `idx_user_list_featured_family`). La familia
**deja de derivarse** de `template_key` y aplica por igual a las curadas y a las generadas: la generación escribe la
que declara su plantilla y la consola la exige al destacar a mano. Así el archivo conserva la familia histórica de una
plantilla retirada del registro. El valor `community` de la primera versión se renombró a `rankings` en la misma
migración, para no chocar con las listas de la comunidad de `/lists`.

El riel de `/explore` muestra las filas vigentes por `weight` desc, `rank` asc, con tope 10, mezclando los dos
orígenes: `rank` es una secuencia única sobre todas las colecciones vigentes, no una por origen.

**Solo señal de distribución:** no cambia visibilidad, permisos, lectura ni comportamiento
de la lista en ninguna otra superficie. **Tabla aparte a propósito** (mismo motivo que
`user_list_pin`): `user_list.updated_at` lo bumpea un trigger en cualquier `UPDATE` y el
feed deriva de ahí los eventos de "lista actualizada" — escribir la marca en `user_list`
generaría un evento de feed falso al sembrar.

**Cuenta curadora:** las colecciones editoriales son listas públicas de `app_user`
`exploracion` (`display_name` "Exploración", `password_hash` NULL — no puede iniciar
sesión, se comporta como una cuenta solo-OAuth). El seed la crea.

## `user_list_item`

**Propósito:** elemento individual dentro de una `user_list`. El tipo de entidad del objetivo
debe coincidir con el `entity_type` de la lista padre (validado por trigger
`trg_user_list_item_target_type`).

**Campos:**

- `list_id`: referencia a la lista padre, `ON DELETE CASCADE`.
- Exactamente uno de `artist_id` / `release_group_id` / `recording_id`
  (`CHECK (num_nonnulls(...) = 1)`).
- `position`: entero para orden manual. Los ítems se reordenan reescribiendo `position`
  completo en una transacción (`UNIQUE (list_id, position)`).
- `created_at`: fecha de creación.

**Restricciones:**

- `UNIQUE (list_id, artist_id)`, `UNIQUE (list_id, release_group_id)`,
  `UNIQUE (list_id, recording_id)`: un mismo objetivo a lo sumo una vez por lista.
- `UNIQUE (list_id, position)`: orden determinista. El reordenamiento se hace en una
  transacción que reescribe las posiciones; la restricción es `DEFERRABLE INITIALLY DEFERRED`
  (migración `0010`) para permitir las reescrituras intermedias sin violar la unicidad hasta
  el commit.

**Trigger `trg_user_list_item_target_type`**: valida que el objetivo del ítem coincida con
`entity_type` de la lista padre. No es posible expresar esto con un `CHECK` porque requiere
consultar otra tabla (mismo criterio que `trg_membership_types`).

## `list_save`

**Propósito:** guardar/seguir una lista ajena (cambio `rework-lists-section`). Marcador privado
por `(saver_id, list_id)` — solo quien guarda ve que lo hizo; el conteo agregado por lista sí es
dato público para listas `public` (`saveCountsFor`).

**Campos:**

- `saver_id`, `list_id`: PK compuesta, `ON DELETE CASCADE` en ambos sentidos.
- `following`: si está activo, las actualizaciones de metadatos de la lista entran en el feed de
  quien la sigue.
- `tracking` (migración `0043`, cambio `add-camino`): eje independiente de `following` — el
  guardador activa el seguimiento de su propio progreso de escucha sobre una lista ajena de
  álbumes (`entity_type = 'release-group'`), sin que el dueño de la lista opine ni se entere. El
  progreso se deriva igual que en `user_list.kind = 'custom_journey'`, parametrizado por
  `(saver_id, list_id)` en vez de `(owner_id, list_id)`. Activar `tracking` sobre una lista no
  guardada crea el guardado y el tracking en una sola operación
  (`src/services/lists/saved-lists.ts:setListTracking`); el `UPDATE` de esa operación solo toca
  `tracking`, nunca `following`, y viceversa.
- `created_at`: fecha de guardado.

**Índices:** `idx_list_save_saver_created`, `idx_list_save_list` (conteo agregado),
`idx_list_save_saver_tracking` y `idx_list_save_list_tracking` (parciales, `WHERE tracking`) para
"mis trackeos activos" (`/me/caminos`) y el agregado de descubrimiento (`/caminos`)
respectivamente.

## `collection_entry`

**Propósito:** declaración de coleccionismo físico (Fase 5, cambio `add-physical-collection`).
Cada fila es una copia física de un álbum que el usuario posee. A diferencia de
`favorite` / `rating` / `comment`, el objetivo es **fijo (solo álbum)**: FK directa a
`release_group`, sin el patrón `CHECK (num_nonnulls(...) = 1)`. `format` y `attributes` son
100% dato del usuario — el catálogo no modela formato físico.

**Campos:**

- `user_id`: dueño de la entrada, `ON DELETE CASCADE`.
- `release_group_id`: álbum, `NOT NULL`, `ON DELETE CASCADE`.
- `format`: soporte físico. `CHECK (format IN ('vinyl', 'cd', 'cassette', 'other'))`.
  Formatos digitales quedan deliberadamente fuera.
- `attributes`: `TEXT[]` de un vocabulario cerrado y curado de cualidades de edición/copia
  (`limited-edition`, `numbered`, `first-press`, `reissue`, `remaster`, `anniversary-edition`,
  `deluxe-edition`, `colored-vinyl`, `picture-disc`, `180g`, `gatefold`, `box-set`,
  `regional-edition`, `bonus-tracks`, `extra-disc`, `signed`, `promo`). Default `'{}'`.
  `CHECK (attributes <@ ARRAY[...]::TEXT[])`. El servicio deduplica y ordena antes de persistir.
- `note`: nota libre opcional para el detalle que el vocabulario no captura.
  `CHECK (note IS NULL OR length(note) <= 140)`. No se interpreta ni se valida contra catálogo.
- `audience`: `private` / `followers` / `public`, default `followers` (mismo patrón que
  `favorite` / `listen_entry`).
- `created_at` / `updated_at`: `updated_at` lo mantiene el trigger
  `trg_collection_entry_updated_at` (regla del proyecto: nunca desde la app). Con
  `app.preserve_updated_at = 'on'` en la transacción conserva el valor anterior (migración `0037`,
  igual que `user_list`).

**Restricciones:** ninguna de unicidad. Se permiten **varias entradas por (usuario, álbum)**,
con el mismo o distinto `format`, para representar copias distinguibles (vinilo + CD, dos
ediciones del mismo CD). No es un toggle idempotente.

**Índices:** `idx_collection_entry_user_created` (colección propia, fecha descendente),
`idx_collection_entry_user_release_group` (copias del usuario para un álbum, acción en la
página de álbum), `idx_collection_entry_release_group` (recuperación por álbum) e
`idx_collection_entry_attributes` (`GIN` sobre `attributes`, filtro por atributo).

## `concert_entry` (migración `0091`)

**Propósito:** conciertos a los que fue el usuario ("Mis conciertos", cambio `add-my-concerts`, ADR 0056). Cada fila es
un recuerdo de la persona, no un concierto verificado: no hay entidad de concierto compartida. Un sistema futuro se
enlazaría con una columna nueva opcional (`concert_id`) sin sobrescribir lo escrito.

**Campos:**

- `user_id`: dueño, `ON DELETE CASCADE`.
- `artist_id`: artista del catálogo, `NOT NULL`, `ON DELETE CASCADE`.
- `event_date`: fecha parcial `TEXT`, `CHECK` `^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$`. Que sea real, desde
  1900 y no futura lo valida el servicio (un `CHECK` con `now()` no es estable).
- `country`: código ISO 3166-1 alfa-2, `CHECK '^[A-Z]{2}$'`, como `app_user.country`.
- `city`, `venue`, `tour`: texto opcional de 1 a 100 caracteres (`CHECK`).
- `setlistfm_url`: enlace opcional a un setlist que pega la persona, `CHECK` de prefijo
  `https://(www.)setlist.fm/setlist/` y hasta 500. No se usa la API de setlist.fm.
- `note`: hasta 140 (`CHECK`).
- `audience`: `private` / `followers` / `public`, default `followers`.
- `created_at` / `updated_at`: `updated_at` por el trigger `trg_concert_entry_updated_at`, que conserva el valor con
  `app.preserve_updated_at = 'on'` (migración `0037`), como `collection_entry`.

**Restricciones:** ninguna de unicidad (dos funciones del mismo artista el mismo día son válidas).

**Índices:** `idx_concert_entry_user_date` (`user_id, event_date DESC, created_at DESC`: Mis conciertos y el riel del
perfil; el orden de texto deja la fecha más precisa antes que la parcial del mismo período),
`idx_concert_entry_user_artist` (cifra del panel del artista y filtro por artista) e `idx_concert_entry_artist`
(cascada al borrar un artista).

## `concert` y `concert_performer` (migración `0092`)

**Propósito:** conciertos compartidos (`add-shared-concerts-phase1`, ADR 0057): el hecho, distinto del recuerdo personal
(`concert_entry`).

**`concert`:** `mbid` único (opcional), `name` (1–300), `kind` (`concert` / `festival`), `event_date` (`DATE`, fecha
exacta), `venue` (1–300) + `venue_mbid`, `city` (1–200) + `area_mbid`, `country` (ISO, `NULL` si MusicBrainz solo da la
ciudad), `source` (`musicbrainz` / `community`), `status` (`confirmed` / `pending` / `hidden`, default `confirmed`),
`cancelled`, `synced_at`, `created_at` / `updated_at` (trigger `fn_touch_updated_at`). `CHECK`: dominios de tipo, origen
y estado, largos, país, y `mbid` obligatorio cuando el origen es MusicBrainz. Índice `idx_concert_date_city_key (event_date, city_key)`, que sirve también el orden por fecha (`idx_concert_date`, redundante, se borró en la migración `0102`). Las lecturas
públicas filtran `status = 'confirmed' AND NOT cancelled`.

**`concert_performer`:** cartel. `concert_id` (`ON DELETE CASCADE`), `artist_mbid` y `artist_name` (de MusicBrainz),
`artist_id` opcional (`ON DELETE SET NULL`: solo si el artista ya está en el catálogo; no se crean stubs), `role`
(`main` / `support` / `guest`), `position`. `UNIQUE (concert_id, artist_mbid, role)`; índices por `artist_mbid` (pestaña
del artista y enlace al entrar al catálogo) y `artist_id`.

**Columnas nuevas:** `artist.concerts_synced_at` (último recorrido completo de sus eventos);
`concert_entry.concert_id` (`ON DELETE SET NULL`, índice único parcial `(user_id, concert_id) WHERE concert_id IS NOT NULL`
e índice parcial por `concert_id`) y `concert_entry.from_concert` (el recuerdo lo creó "Estuve ahí").

**Fase 2 (migración `0093`, `add-shared-concerts-phase2`, ADR 0058):** en `concert`, `created_by` (`ON DELETE SET NULL`:
el concierto sobrevive a la cuenta), `setlistfm_url` (prueba externa; mismo `CHECK` de setlist que `concert_entry`),
`city_key` (**columna generada** `search_key(city)`: la mantiene la base, la app nunca la escribe), `confirmed_at` (cuándo
se confirmó uno de la comunidad; la confirmación es pegajosa) y `merged_into_id` (`ON DELETE SET NULL`, destino de una
fusión). `CHECK`: uno de la comunidad tiene recinto, ciudad (con `city_key` no vacía) y país; uno de la comunidad
confirmado tiene `confirmed_at`; fusionado ⇒ oculto y nunca en sí mismo. Índices `idx_concert_created_by`
(`created_by, created_at`, límite de 24 horas) e `idx_concert_date_city_key` (`event_date, city_key`, duplicado exacto y
fusión con MusicBrainz).
`content_report.concert_id` (`ON DELETE CASCADE`) y `reason_code` (`did_not_happen` / `duplicate` / `wrong_data`,
obligatorio en un reporte de concierto y nulo en los demás; la migración `0094` corrige el `CHECK` con un
`reason_code IS NOT NULL` explícito, porque con un nulo `IN (...)` da `NULL` y el `CHECK` lo aceptaba); el `CHECK` de objetivo pasa a
`num_nonnulls(comment_id, review_id, user_id, concert_id) = 1` y `uq_content_report_open_concert` deja uno abierto por
persona y concierto. `moderation_action.concert_id` (`ON DELETE SET NULL`) entra en el `CHECK` de objetivo (`<= 1`) y la
acción `merge` en el de acciones.

**Fase 3 (migración `0095`, `add-shared-concerts-phase3`, ADR 0059):** `concert_series` (giras de MusicBrainz: `mbid`
único y `name` 1–300). En `concert`, `series_id` (`ON DELETE SET NULL`), `parent_id` (festival del que es un día o
escenario, `ON DELETE SET NULL`, `CHECK` distinto de `id`) y `end_date` (fin del rango de un festival, `CHECK` ≥
`event_date`), con índices parciales `idx_concert_series` e `idx_concert_parent` (`…, event_date`).
`concert_link_dismissal` ("No es este" de una sugerencia de enlace): `entry_id` y `concert_id` con `ON DELETE CASCADE`,
PK de los dos e índice por `concert_id`.

## `wanted_entry`

**Propósito:** wishlist de colección, "En tu búsqueda" (migración `0028`, cambio
`add-collection-wishlist`): discos que el usuario querría conseguir. Mismo objetivo fijo (álbum)
y mismo vocabulario de `attributes` y `note` que `collection_entry`.

**Campos:** `user_id` y `release_group_id` (`ON DELETE CASCADE`); `format` **nullable** (`NULL`
= "cualquier formato"); `attributes`, `note`, `created_at` / `updated_at` como en
`collection_entry`; `audience` (migración `0061`, cambio `expand-feed-coverage`):
`private` / `followers` / `public` (`chk_wanted_entry_audience`). Las filas anteriores a `0061`
quedaron `private` (la wishlist era privada por diseño); el default de la columna pasó a
`followers` y el servicio siempre la resuelve con la audiencia por defecto del usuario. Solo las
entradas `followers`/`public` llegan al feed de seguidos.

**Restricciones:** ninguna de unicidad (varias variantes por álbum).

**Índices:** `idx_wanted_entry_user_created`, `idx_wanted_entry_user_release_group`,
`idx_wanted_entry_release_group`.

## `image`

**Propósito:** cada fila representa un archivo procesado que la aplicación posee (migración `0044`,
openspec: `add-image-storage`). No es un "dueño" polimórfico: los consumidores futuros (avatar de
usuario, foto de artista, portada de playlist) tendrán FK propias (`*_image_id → image(id)` con
`ON DELETE SET NULL`).

**Columnas:**
- `id`: UUID, clave primaria.
- `storage_key`: texto, único. Clave del objeto en el proveedor de storage (`{kind}/{uuid}.webp`).
  La URL pública se resuelve en runtime por el servicio (`resolveUrl()`), no se persiste.
- `kind`: texto. Identifica el preset con que se generó la imagen (`avatar`, o `tier-item` para la imagen de un elemento propio de una tier list,
  `0126`). Se persiste para
  poder identificar qué filas reprocesar si un preset cambia; sin `kind` no habría forma de saber
  con qué preset se generó una fila.
- `mime_type`: texto. Constante (`image/webp`) mientras la normalización sea forzada; se persiste
  para no tener que migrar si en el futuro se admite otro formato de salida.
- `width`, `height`: enteros. Dimensiones finales de la imagen procesada.
- `byte_size`: entero. Tamaño del archivo en bytes; queda para auditoría y cuotas futuras.
- `created_at`: timestamptz, default `now()`.

**Sin asociación polimórfica:** se descartó `image.owner_type` / `image.owner_id` porque Postgres
no puede validarla con FK real. En su lugar, cada entidad consumidora tendrá su propia columna
`*_image_id` con integridad referencial real.

## `release_calendar_entry`

**Propósito:** calendario de lanzamientos del riel de Inicio (migración `0063`, cambio
`add-home-release-calendar`, ADR 0029). Es el índice de la ventana del feed "Fresh Releases" de
ListenBrainz (30 días atrás, 90 adelante), **separado del catálogo**: una fila no es un release-group.
Cada sincronización la reemplaza completa (borrado + inserción en una transacción), conservando la
verificación y el vínculo de las entradas que siguen en el feed.

**Columnas:**
- `id`: UUID, clave primaria.
- `release_group_mbid`: UUID, único. El disco en MusicBrainz.
- `release_mbid`: UUID, nullable. La edición que trae el feed (informativo).
- `title`, `artist_credit_name`: texto. Tal como los trae el feed; el riel los muestra sin pasar por el catálogo.
- `artist_mbids`: `UUID[]`. Artistas acreditados; índice GIN para cruzar con los artistas de una persona.
- `release_date`: date. Fecha del feed (precisión diaria; lo demás se descarta antes de guardar).
- `primary_type`: texto, `CHECK IN ('Album','EP')`.
- `has_cover`: boolean. `caa_id` presente en el feed. Sin carátula, la entrada solo sirve para la marca
  "Anunciado" de artistas seguidos.
- `artist_listeners`: entero ≥ 0, nullable. Oyentes del artista más popular del crédito (ListenBrainz).
- `verified_at`, `first_release_date`, `exclusion`: resultado de la verificación en MusicBrainz.
  `exclusion` ∈ (`secondary_type`, `reissue`) o NULL; `CHECK` exige `verified_at` si hay exclusión. Una
  verificación vence a los 7 días o si cambia la fecha del feed.
- `release_group_id`: FK → `release_group`, `ON DELETE SET NULL`. Solo se llena para lo que se muestra
  (selección anónima) o es de artistas con relación de alguna persona.
- `anonymous_rank`: smallint > 0, nullable. Orden de la selección anónima (índice parcial).
- `synced_at`: timestamptz.

**Índices:** `idx_release_calendar_entry_date` (`release_date`), `idx_release_calendar_entry_artists`
(GIN sobre `artist_mbids`), `idx_release_calendar_entry_rank` (parcial, `anonymous_rank IS NOT NULL`).

## `explore_collection_sync`

**Propósito:** corridas de la generación de colecciones de `/explore` (migración `0069`, cambio
`automate-explore-collections`, ADR 0033). Misma mecánica que `release_calendar_sync`: una fila `running` de
menos de 15 minutos de una plantilla bloquea a las demás corridas de esa plantilla (lock bajo
`pg_advisory_xact_lock`).

**Campos:** `template_key`, `started_at`, `finished_at`, `status` (`running` | `succeeded` | `failed`, `CHECK`),
`item_count` (álbumes de la colección), `error`. Índice parcial `idx_explore_collection_sync_finished`
(`template_key, finished_at DESC` de las exitosas), que responde "¿venció la plantilla?" (más de 7 días).

## `explore_collection_template_state`

**Propósito:** estado operativo de las plantillas de colecciones de `/explore` (migración `0070`, cambio
`manage-explore-featured-console`, ADR 0034): hoy, si están **pausadas**. Sin fila = no pausada. Una plantilla
pausada no se regenera por visita ni por `scripts/sync-explore-collections.ts` (salvo `--include-paused`).

**Campos:** `template_key` (PK, clave de `COLLECTION_TEMPLATES`), `paused_at`, `paused_by` (FK a `app_user`,
`ON DELETE SET NULL`: es un dato operativo, no auditoría), `updated_at`. `CHECK`: `paused_by` solo con `paused_at`.

## `release_calendar_sync`

**Propósito:** registro de cada sincronización del calendario (migración `0063`). La última `succeeded`
define si el calendario está vencido (24 h). Una fila `running` de menos de 15 minutos impide que otra
sincronización arranque (la fila se toma bajo `pg_advisory_xact_lock`).

**Columnas:** `id` (UUID), `started_at`, `finished_at` (timestamptz), `status` (`CHECK IN
('running','succeeded','failed')`), `entry_count` (entero) y `error` (texto, el mensaje del fallo).
Índice parcial `idx_release_calendar_sync_finished` (`finished_at DESC` de las exitosas).

## Premios musicales: `award`, `award_ceremony`, `award_category`, `award_category_edition`, `award_nomination`

**Propósito:** nominados y ganadores de ceremonias de premios, enlazados al catálogo (migración `0068`, cambio
`add-music-awards`, ADR 0032). **La fuente de verdad son los archivos de `data/awards/`**: las tablas las escribe
solo `scripts/load-awards.ts`, que es idempotente y borra lo que ya no está en los archivos. Por eso ninguna lleva
`updated_at`: dos cargas seguidas no deben cambiar ninguna fila.

- `award`: `id`, `slug` (único, `CHECK` de slug en minúsculas con guiones), `voting` (nulo o `academy` / `jury` / `public` /
  `mixed`, `CHECK`; quién decide el premio, migración `0073`, `add-four-music-awards`). El nombre visible es texto de interfaz
  (`messages/*/awards.json`, clave `names.<slug>`). `voting` sale de `categories.json` y es nulo hasta la próxima carga.
- `award_ceremony`: `award_id` (FK `CASCADE`), `year` (año de la **ceremonia**, no de elegibilidad; `CHECK` 1900–2100),
  `edition` (> 0), `held_on` (`DATE`, `CHECK` del mismo año), `source_url` (nulo o una URL `http(s)`, `CHECK`; la fuente contra la
  que se curó la ceremonia, migración `0073`, nula hasta la próxima carga). Únicos `(award_id, year)` y `(award_id, edition)`.
- `award_category`: `award_id` (FK `CASCADE`), `key` (clave estable para la historia; único por premio), `tier`
  (`general` | `album` | `genre`, en ese orden de presentación; migración `0072` — antes `general` | `genre`, y las
  filas `genre` de entonces pasaron a `album`), `field` (nullable; campo del nivel `genre` — `pop`, `dance-electronic`,
  `rock-alternative`, `rnb`, `rap`, `country` —: `CHECK` de slug y `CHECK (tier <> 'genre' OR field IS NOT NULL)`),
  `subject_kind` (`release_group` | `recording` | `artist`), `honors` (`performer` |
  `songwriter`: Canción del año premia la composición), `name_es`, `name_en` (curados, no en `messages`),
  `predecessor_id` (FK a sí misma, `SET NULL`, `CHECK` distinto de sí misma), `sort_order`. Una categoría renombrada,
  fusionada o dividida es otra fila enlazada con `predecessor_id`.
- `award_category_edition`: una categoría en una ceremonia. `ceremony_id`, `category_id` (FK `CASCADE`), `coverage`
  (`complete` | `winner_only`). Único `(ceremony_id, category_id)`; índice por `category_id` (historia).
- `award_nomination`: `category_edition_id` (FK `CASCADE`), `won`, `nominee_text` (`NOT NULL`, no vacío; el texto
  curado "Título — Artista"), `credit_text` (nullable), una FK de sujeto opcional por tipo (`release_group_id`,
  `recording_id`, `artist_id`, todas `ON DELETE SET NULL`; `CHECK num_nonnulls(...) <= 1`),
  `anchor_release_group_id` (FK `SET NULL`: el disco donde aparece una grabación nominada, de donde salen su carátula y
  el enlace "del disco …") y `sort_order` (único por edición). Índices parciales por cada FK de sujeto, para leer los
  premios de un álbum, grabación o artista.

Reglas que cruzan tablas y no pueden ser `CHECK` (el tipo de sujeto coincide con el de la categoría; una edición
`winner_only` solo tiene ganadores; toda categoría tiene al menos un ganador) las valida la carga antes de escribir
(`src/services/awards/curation-schema.ts`) y una prueba de CI sobre todos los archivos. No se exige un único ganador:
los empates existen.

### Tipo de premio y clases de un salón de la fama (migración `0074`, ADR 0044)

- `award.kind` (`TEXT NOT NULL DEFAULT 'competition'`, `CHECK IN ('competition','hall_of_fame')`): una competencia con nominados y
  ganadores, o un salón de la fama que incorpora una clase cada año. El valor por omisión describe a todo premio cargado antes de
  la migración.
- `award_ceremony.edition` admite `NULL` (`CHECK edition IS NULL OR edition > 0`): las clases de un salón no se numeran. Que una
  competencia exija edición y un salón no la tenga lo valida la carga, no la base (cruza `award` y `award_ceremony`).
- `award_ceremony.held_on` puede ser del año de la ceremonia o del anterior (`CHECK EXTRACT(YEAR FROM held_on) BETWEEN year - 1 AND
  year`): la clase "2021" del Grammy Hall of Fame se anunció el 21-dic-2020. Una competencia sigue exigiendo el mismo año en la
  carga.

## `notification` y `notification_preference` (migraciones `0075`–`0077`, openspec `add-notifications-core`, `add-notification-milestones-and-releases` y `add-notification-digest-and-awards`, ADR 0045 y 0046)

**Propósito:** bandeja de notificaciones in-app: respuestas a un tema, respuestas en un hilo donde se participó, nuevos seguidores, solicitudes y su aceptación, acciones de moderación, hitos de likes y guardados, lanzamientos de artistas seguidos y premios de artistas seguidos. Una fila por evento, escrita por `src/services/notifications/emit.ts` en la misma transacción que la acción que la produce (o por la sincronización del calendario y la carga de premios); nunca se derivan en lectura.

- `notification`: `id` (UUID), `recipient_id` y `actor_id` (FK a `app_user` con `ON DELETE CASCADE`; el actor es nulo en `moderation`, en los cinco tipos de la `0076` y en los dos de premios de la `0077`), `kind` (`CHECK`: `comment_reply`, `thread_reply`, `new_follower`, `follow_request`, `follow_accepted`, `moderation`, `comment_like_milestone`, `list_save_milestone`, `artist_release`, `artist_release_announced`, `artist_single`, `artist_award_nomination`, `artist_award_win`), `comment_id` / `follow_id` / `moderation_action_id` / `list_id` / `release_group_id` / `award_ceremony_id` (FK `CASCADE` al objeto del aviso), `milestone` (`INTEGER`, obligatorio y `> 0` solo en los dos hitos), `group_key` (`thread:<rootId>`, `followers`, `follow:<followId>`, `moderation:<actionId>`, `likes:<commentId>`, `saves:<listId>`, `release:<rgId>`, `announced:<rgId>` o `award:<ceremonyId>`), `created_at` y `read_at` (nulo = no leída). Los `CHECK` exigen exactamente la referencia de cada tipo: los hitos llevan `milestone` y su objeto (`comment_id` o `list_id`), los lanzamientos llevan `release_group_id` y ningún hito, los premios llevan `award_ceremony_id` y ninguna otra referencia, `actor_id` es obligatorio salvo en moderación, los hitos, los lanzamientos y los premios, y siempre distinto del destinatario. Sin `updated_at`: la fila solo cambia `read_at`.
- **Retracción por cascada:** borrar la respuesta, el comentario, la lista, el disco, la ceremonia de premios, el seguimiento (dejar de seguir, quitar seguidor, rechazar, cancelar, bloquear) o la cuenta de cualquiera de las dos partes borra el aviso; `moderation_action` nunca se borra (sus FK al contenido son `SET NULL`), así que los avisos de moderación sobreviven al borrado del objeto.
- **Índices:** `(recipient_id, created_at DESC)` para la página; parcial `(recipient_id) WHERE read_at IS NULL` para el contador; únicos parciales `(recipient_id, comment_id, kind, coalesce(milestone, 0))` (reemplaza al de la `0075`), `(recipient_id, follow_id, kind)`, `(recipient_id, moderation_action_id)`, `(recipient_id, list_id, milestone)`, `(recipient_id, release_group_id, kind)` y `(recipient_id, award_ceremony_id, kind)` para no duplicar. El `coalesce(milestone, 0)` deja que un mismo comentario tenga un hito por cifra y siga admitiendo el único de respuestas. El único de premios se apoya en la ceremonia y no en la nominación, porque cargar un premio reescribe las nominaciones de cada categoría.
- `notification_preference`: `(user_id, kind)` como PK, `enabled` (`BOOLEAN`) y `CHECK` de `kind` limitado a los diez desactivables (`comment_reply`, `thread_reply`, `new_follower`, `follow_accepted`, `comment_like_milestone`, `list_save_milestone`, `artist_release`, `artist_release_announced`, `artist_single`, `artist_award`). Solo se guardan filas para lo que difiere del **defecto del tipo**: activados `comment_reply`, `thread_reply`, `new_follower`, `follow_accepted`, `comment_like_milestone`, `artist_release` y `artist_award`; desactivados `list_save_milestone`, `artist_release_announced` y `artist_single`. `follow_request` y `moderation` son fijas y no admiten fila. La ausencia de fila significa el defecto del tipo, no "activado". `artist_award` no es un tipo de aviso: es la preferencia única que gobierna `artist_award_nomination` y `artist_award_win` (D6 de la `0077`).
- `app_user.notifications_seen_at` (`TIMESTAMPTZ` nulo): última vez que la persona abrió "Para ti" (la bandeja); el contador solo cuenta entradas posteriores. `app_user.notifications_releases_seen_at` (`TIMESTAMPTZ` nulo, `0076`): la marca aparte de "Novedades"; el punto de esa pestaña solo mira entradas posteriores. Las dos marcas son independientes.
- `app_user.notification_digest_enabled` (`BOOLEAN NOT NULL DEFAULT false`, `0077`) y `app_user.notification_digest_sent_at` (`TIMESTAMPTZ` nulo, `0077`): preferencia opt-in del resumen semanal por email y fin de la ventana del último resumen enviado (nulo = nunca). Viven en la cuenta y no en `notification_preference`, que es por tipo de aviso y no por canal; activarlo exige email verificado y la marca solo avanza después de un envío correcto.
- **Retención en código** (no en un script operativo): al servir `GET /api/me/notifications` se borran las leídas con más de 90 días y cualquier aviso con más de 180, por destinatario.
- **Origen del fan-out de lanzamientos:** la emisión lee `credit` (`role = 'primary'`) → `artist_follow` → `app_user` activo → `notification_preference` (con su defecto) en un `INSERT … SELECT … ON CONFLICT DO NOTHING` por tipo. No añade columnas a `artist_follow`.
- **Origen del fan-out de premios (`0077`):** la emisión lee las nominaciones de las ceremonias escritas (sujeto `artist_id` o crédito `primary` del disco o la canción nominados) → `artist_follow` → `app_user` activo → `notification_preference` (`artist_award`, con su defecto) en un `INSERT … SELECT … ON CONFLICT DO NOTHING` por tipo. La fila no guarda a quién: la lectura recalcula, para esa ceremonia, los artistas seguidos, sus cifras y el más nombrado.

## Láminas Top N en `user_list` (migración `0083`, openspec `add-top-n-lamina-phase1`)

Una Lámina es una fila de `user_list` con `kind = 'top'`, como Camino: hereda audiencia, ítems ordenados, moderación y exportación, y queda
fuera de las superficies de listas, que filtran por `standard`. Suma `lamina_format` (`top5`, `top10`, `grid9`) y `lamina_show_scores`
(`false` por defecto). `CHECK`: `kind = 'top'` si y solo si hay formato, y solo álbumes o canciones. El tope de ítems (5, 10 o 9) es una regla
entre filas: la aplica el servicio con la fila de la lista bloqueada.

## Tier list en `user_list` (migraciones `0086` y `0107`, openspec `add-tier-list-lamina-phase1`, `redesign-ratings-score-phase4`)

Una tier list es una fila de `user_list` con `kind = 'tier'`, con las mismas herencias y exclusiones que el Top N. Suma `tier_labels` (`text[]`, las
siete etiquetas de S a F) y `user_list_item.tier` (`smallint`, `0` = S … `6` = F; `NULL` = bandeja). `CHECK`: `kind = 'tier'` si y solo si hay
etiquetas; siete etiquetas de 1 a 12 caracteres sin espacios a los costados (`fn_tier_labels_valid`, inmutable, porque un `CHECK` no admite
subconsultas); nivel entre 0 y 6; álbumes, canciones, artistas o elementos propios (desde `0126`, ver abajo). `lamina_format` queda `NULL` y `lamina_show_scores` sirve igual que en el Top N. `lamina_show_titles` (`0124`, `add-tier-list-titles`, `false` por defecto) es solo de la tier list: pone el título de cada ítem
sobre su carátula en la imagen para compartir. Que solo
una tier list tenga niveles es una regla entre tablas: la impone el servicio, único que escribe `tier`. El orden dentro de un nivel es `position`; guardar
la disposición reescribe las posiciones (S … F y al final la bandeja) con la fila de la lista bloqueada. Tope de 50 ítems, en el servicio y, desde
`0126`, también en la base (`trg_user_list_item_tier_cap`).

`0107_tier_list_seven_levels.sql` pasó de seis niveles (S a E, E = 1–40) a siete (S a F) cuando la escala de la casa se partió 1–40 en 21–40 y
1–20: `fn_tier_labels_valid` exige siete etiquetas, cada tier list guardada sumó la etiqueta «F» al final (F vacío: ningún ítem cambió de nivel) y
`chk_user_list_item_tier` admite 0 a 6.

### Artistas, músicos y personalizadas (migración `0126`, openspec `add-tier-list-kinds`, ADR 0094)

- **Artistas:** `entity_type = 'artist'`, ítems con `user_list_item.artist_id`. `chk_user_list_tier_entity` admite `release-group`, `recording`,
  `artist` y `custom` en una tier list.
- **Músicos:** `entity_type = 'artist'` con `user_list.tier_instrument` (`guitar` | `bass` | `drums` | `keyboards` | `vocals`, como
  `tournament.instrument` de la `0120`). `chk_user_list_tier_instrument`: el instrumento solo existe en una tier list de artistas. Que cada ítem sea
  una persona (o `unknown`) lo valida el servicio al agregarlo, como en los torneos de músicos.
- **Personalizada:** `entity_type = 'custom'` (`chk_user_list_entity_type` lo suma; `chk_user_list_custom_tier`: solo como tier list). Cada ítem
  apunta a una fila de **`tier_custom_item`** con `user_list_item.custom_item_id` (`ON DELETE CASCADE`). `chk_user_list_item_target` reemplaza al
  `CHECK` anónimo de objetivo: exactamente uno de `release_group_id`, `recording_id`, `artist_id` y `custom_item_id`; `uq_user_list_item_custom_item`
  (parcial) impide que un elemento esté dos veces, y `trg_user_list_item_target_type` exige que el objetivo sea del tipo de la lista (un elemento
  propio solo entra en una personalizada).
- **`tier_custom_item`:** `id`, `owner_id` (FK `app_user`, `CASCADE`), `name` (1–80 caracteres, recortado: `CHECK`), `image_title` (`NULL` = el
  nombre; si no, 1–40 recortado), `image_id` (FK `image`, `ON DELETE SET NULL`, índice), `hidden_at` e `image_hidden_at` (moderación: el elemento
  entero o solo su imagen), `created_at`, `updated_at` (trigger `trg_tier_custom_item_updated_at`). Índice por dueño. Un elemento es de una sola
  tier list: `trg_user_list_item_drop_custom` (`AFTER DELETE` en `user_list_item`) lo borra al quitarlo, también cuando se borra la lista o la cuenta.
- **Imágenes:** `image.kind = 'tier-item'` (preset de 256 px). Al reemplazarla, quitarla o borrar el elemento, la fila de `image` y el archivo se
  borran desde el servicio después de soltarla (la base no puede borrar el archivo del storage); lo que quede por un fallo lo barre
  `scripts/sweep-orphan-images.ts` (imágenes `tier-item` sin elemento, de más de una hora).
- **Tope de 50 en la base:** `trg_user_list_item_tier_cap` (`BEFORE INSERT`) rechaza con `check_violation` el ítem 51 de una tier list; el servicio
  sigue contando con la lista bloqueada para dar un error de validación legible.

## `rating_share` (migración `0081`, openspec `add-share-user-actions-phase2`, ADR 0050)

Una fila hace pública esa valoración para su página de relación y su imagen; sin tope. Tabla aparte, como `rating_highlight`, para
no disparar `trg_rating_touch`. PK `(user_id, rating_id)`, `ON DELETE CASCADE` en ambas: borrar la valoración borra la marca, editarla
la conserva. Índice por `rating_id`. Entra en la exportación de datos como `sharedRatings`.

## `discography_share` (migración `0084`, openspec `add-discography-lamina-phase1`, ADR 0053)

Una fila abre a quien pueda ver el perfil la página y la imagen de lo que esa persona valoró de un artista. Se mantiene al día con sus notas y no toca
`rating`. PK `(user_id, artist_id)`, `ON DELETE CASCADE` en ambas. Índice por `artist_id`. Entra en la exportación de datos como `sharedDiscographies`.

## `year_share` (migración `0087`, openspec `add-year-in-discs-phase1`)

Una fila abre "Tu año en discos" de una persona en un año (sus discos y sus cifras, nunca las escuchas) a quien pueda ver su perfil. No cambia la audiencia
de ninguna escucha. PK `(user_id, year)`, `ON DELETE CASCADE` desde `app_user`; `CHECK` `year` entre 2000 y 2100 y `time_zone` de 1 a 64 caracteres.
`time_zone` es la zona IANA del dueño al compartir: con ella se cuentan los meses para cualquier otra persona (no hay una zona guardada por cuenta).
Entra en la exportación de datos como `sharedYears`.

## `year_top` y `year_hidden` (migración `0088`, openspec `add-year-in-discs-phase2`)

Curaduría de "Tu año en discos". `year_top` guarda el Top 5 que el dueño eligió para un año: PK `(user_id, year, position)`, único
`(user_id, year, release_group_id)`, `position` entre 1 y 5; sin filas, el Top 5 se prellena en cada lectura. `year_hidden` guarda los discos ocultos de un
año: PK `(user_id, year, release_group_id)`. Las dos con `year` entre 2000 y 2100 y `ON DELETE CASCADE` desde `app_user` y `release_group`. Que un disco
se haya escuchado ese año y no esté oculto es una regla entre tablas: la aplica el servicio al guardar y la lectura descarta lo que dejó de cumplirla. Entran
en la exportación como `yearTops` y `yearHidden`.

## Aviso de "Tu año en discos" (migración `0089`, openspec `add-year-in-discs-phase3`)

`notification` suma el tipo `year_in_discs` (sin actor ni referencia a otra tabla, en "Novedades") y la columna `year` (`SMALLINT`, entre 2000 y 2100):
`chk_notification_year` exige que la lleve ese tipo y ningún otro. `group_key` es `year:<año>`. Único parcial `uq_notification_recipient_year (recipient_id,
kind, year) WHERE year IS NOT NULL`: un aviso por persona y año, así el envío diario (`scripts/send-year-invitations.ts`) es idempotente.
`notification_preference` suma `year_in_discs` (activada por defecto), y con él son once los tipos desactivables del `CHECK`. Se rehacen, con el mismo nombre, `chk_notification_kind`, `chk_notification_actor`,
`chk_notification_target` y `chk_notification_preference_kind`.

## `discography_preference` (migración `0085`, openspec `add-discography-lamina-phase2`)

Qué muestra la discografía de una persona con un artista: `sections` (`text[]`, solo `live` y `compilations`, sumadas a la principal) y `default_view`
(`disc` o `song`). PK `(user_id, artist_id)`, `ON DELETE CASCADE` en ambas, índice por `artist_id` y `updated_at` con `trg_discography_preference_touch`.
Aparte de `discography_share`: se elige también sin compartir y quitar la marca no la borra. Sin fila, solo la sección principal y la vista Por disco.
Entra en la exportación de datos como `discographyPreferences`.

## `share_event` (migraciones `0079` a `0087`, openspec `add-share-foundation` y `add-share-user-actions`)

Un registro por cada uso de la hoja de compartir (`docs/05-features/sharing.md`, D13): qué se compartió
(`target_kind` + `target_ref`), por qué canal (`channel`) y en qué formato (`format`), con `created_at`.
Sirve solo para medir qué se comparte y por dónde.

- **Sin datos personales:** no guarda quién comparte, su IP ni su agente de usuario. El endpoint acepta
  pedidos con y sin sesión.
- **Sin FK:** `target_ref` es el id interno (álbum, canción, artista, colección, usuario, reseña, comentario,
  lista, Camino, valoración, escucha; el id de la cuenta para `user_collection` y `fingerprint`) o el slug (género, premio, salón;
  `<slug>:<año>` para ceremonia y clase; `-` en los índices). Un evento histórico no impide borrar el objeto. La
  eliminación de cuenta borra en la misma transacción, antes de la cascada, los eventos de su perfil, su colección,
  su huella y sus reseñas, comentarios, listas, Caminos, valoraciones y escuchas.
- **Retención de 12 meses** (`fix-db-medium-priority`): cada registro nuevo poda, con `after()`, los de más de un año
  (`pruneShareEvents`, índice por `created_at`), y el job `pnpm run db:maintenance` hace lo mismo aunque nadie comparta.
- **Listas cerradas** con `CHECK` (`chk_share_event_target_kind`, `chk_share_event_channel`,
  `chk_share_event_format`, `chk_share_event_target_ref` de 1 a 200 caracteres), espejo de
  `src/lib/share/kinds.ts`. Sumar un formato o un canal es una migración nueva.
- Filas inmutables: sin `updated_at`. Índices por `created_at` y por `(target_kind, target_ref)`.
- No entra en la exportación de datos personales (no contiene datos de quien comparte).

## `security_event` (migración `0103`, auditoría de seguridad 2026-12-03)

Registro de eventos sensibles de una cuenta, para detectar e investigar un acceso indebido
(`src/services/auth/security-events.ts`, `docs/06-operations/security.md`).

- Columnas: `id`, `user_id` (FK a `app_user`, `ON DELETE CASCADE`), `kind`, `ip`, `user_agent`, `created_at`. Sin
  `updated_at`: filas inmutables.
- `kind` con `CHECK` (`chk_security_event_kind`), espejo de `SECURITY_EVENT_KINDS` en `schema.ts`: `login_succeeded`,
  `login_failed`, `login_google`, `password_changed`, `password_reset`, `email_changed`, `session_revoked`,
  `sessions_revoked_all`, `identity_linked`, `identity_unlinked`, `account_deactivated`. Sumar uno es una migración nueva.
- `ip` (2 a 45 caracteres) sale de `getAuthClientIp`, la misma regla de proxies de confianza que el limitador;
  `user_agent` se recorta a 512. Ambos son nulos fuera de una petición (scripts).
- Un intento fallido solo se registra si la cuenta existe: nunca se guarda un identificador que no es de nadie.
- **Retención de 90 días** (`pruneSecurityEvents` en `pnpm run db:maintenance`) y borrado con la cuenta. Índices
  `(user_id, created_at DESC)` y `(created_at)`.
- Registro *best-effort*: un fallo al insertar se loguea y no bloquea la acción. No entra en la exportación de datos
  personales y no se muestra al usuario (posible mejora: «Actividad reciente» en Ajustes).

## Reportes de datos del catálogo (migración `0101`, openspec `add-catalog-data-reports`, ADR 0064)

- `catalog_report`: quién (`reporter_id`, `CASCADE`), tipo (`kind`), a lo sumo una ficha (`artist_id`, `release_group_id` o
  `recording_id`, `RESTRICT`), `field`, `details`, `source_url`, lo propuesto (`proposed_name`, `proposed_release_type`,
  `proposed_year`), `status`, `resolution_code`, `curator_note`, `duplicate_of_id`, `resolved_by`/`resolved_at`. Los `CHECK`
  fijan qué exige cada tipo, la lista de campos por ficha (sin géneros) y la coherencia entre estado y cierre. Único parcial
  `uq_catalog_report_open` (persona, tipo, ficha, campo, `search_key` del nombre) sobre los abiertos. Las listas se repiten
  en `src/lib/catalog-reports.ts`.
- `catalog_curation_action`: registro de curación (`refresh_artist`, `refresh_release_group`, `status_change`) con un
  resumen en `jsonb`.
- `notification`: columna `catalog_report_id` (`CASCADE`) y tipo `catalog_report`, sin actor y sin preferencia.

## Discos cargados a mano (migración `0104`, openspec `add-manual-releases`, ADR 0066)

- `release_group.origin` (`musicbrainz` por defecto, o `manual`) y `source_url`. `CHECK`: un manual no tiene `mbid` y sí
  fuente. Su edición representativa (`release` sin `mbid`), pistas y grabaciones se crean con él. Quién lo cargó queda en
  `catalog_curation_action`.
- `catalog_link_dismissal`: parejas (disco manual, otra ficha) que quien cura descartó como coincidencia.
- `catalog_report.result_release_group_id` (`SET NULL`) y el código `added_manually`, solo en `missing_release`.
- `catalog_curation_action`: acciones nuevas de alta, edición, ocultar, mostrar, borrar, vincular y descartar.

## Sugerencias de foto de artista (migración `0106`, openspec `add-artist-photo-suggestions`, ADR 0070)

- `artist.photo_origin` (`wikidata` | `curated`). Las filas existentes quedan en `wikidata`.
- `catalog_report`: tipo `photo_suggestion` (siempre sobre un artista, sin campo, nombre ni `source_url`) con
  `proposed_photo_file` (nombre del archivo en Commons, 1 a 255 caracteres) y `proposed_photo` (`jsonb`: miniatura,
  autor, licencia y enlaces leídos al enviar; se valida con Zod al leer). El código `photo_applied` es solo suyo y no
  admite `corrected`. `uq_catalog_report_open` suma el archivo.
- `catalog_curation_action`: `apply_artist_photo` y `revert_artist_photo`.

## Correcciones locales del catálogo (migración `0108`, openspec `add-protected-catalog-corrections`, ADR 0072)

- `artist`, `release_group` y `recording`: `corrected_fields` (`text[]`, vacío por defecto), los campos con una corrección
  vigente. La mantiene el trigger de `catalog_correction`; la aplicación solo la lee.
- `catalog_correction`: una corrección sobre una ficha (`artist_id`, `release_group_id` o `recording_id`, `RESTRICT`) y un
  `field`. `value` (lo corregido), `replaced_value` (lo que decía la fuente, o lo último dado por visto) y `source_value` con
  `source_seen_at` (lo último que la fuente intentó escribir) llevan las columnas del campo en `jsonb`. `source_url` es
  obligatorio (`http`/`https`, hasta 500); `note` (1 a 500) es interna; `report_id`, `created_by`, `removed_at`/`removed_by`.
  Retirar es marcar. Únicos parciales por ficha y campo sobre las vigentes. Los `CHECK` fijan qué campos admite cada ficha.
- Campos y columnas: artista `name`, `country`, `begin_area` (`begin_area_name`), `end_area` (`end_area_name`), `life_begin`,
  `life_end` (`life_end`, `life_ended`); disco `title`, `type` (`category`, `primary_type`, `secondary_types`), `date`
  (`first_release_date`, `first_release_year`); canción `title`, `duration` (`duration_sec`). Se repiten en
  `src/lib/catalog-corrections.ts` (un test los compara).
- **Protección**: un trigger `BEFORE UPDATE OF <columnas>` por campo, con `WHEN` sobre `corrected_fields`, llama a
  `fn_keep_corrected_field`: la fila conserva sus columnas y lo intentado queda en `source_value`. Vale para cualquier
  `UPDATE` e `INSERT … ON CONFLICT DO UPDATE`. Para cambiar un dato corregido hay que retirar antes la corrección.
- `catalog_report`: código de cierre `corrected_here`, solo en `wrong_data` y `missing_info`.
- `catalog_curation_action`: columna `recording_id` (`SET NULL`) y acciones `apply_correction`, `keep_correction` y
  `remove_correction`.

## Límites compartidos entre instancias (migración `0105`, ADR 0067)

Dos tablas `UNLOGGED` de estado efímero (Clase D en `data-classification.md`): sin WAL, y un corte de Postgres las vacía —lo
mismo que pasaba con los contadores en memoria al reiniciar el proceso—. La app no las consulta directo: llama a dos funciones
atómicas desde `src/db/shared-limits.ts`.

- **`external_rate_slot`** (`service TEXT PK` de 1 a 64 caracteres, `next_slot_at TIMESTAMPTZ`): próximo turno libre por API
  externa (`musicbrainz`, `wikimedia`, `listenbrainz`). `reserve_rate_slot(service, interval_ms) → INTEGER` reserva el
  turno (`next_slot_at = greatest(next_slot_at, ahora) + intervalo`, upsert que serializa a quienes reservan a la vez) y
  devuelve cuántos ms faltan para él, con el reloj de la base. Lo llama la cola de cada cliente antes de emitir; si falla, la
  cola sigue con su ritmo local (`src/lib/shared-pacing.ts`).
- **`auth_rate_limit`** (`key_hash BYTEA PK` de 32 bytes, `attempts TIMESTAMPTZ[]`, `expires_at TIMESTAMPTZ`, índice
  `idx_auth_rate_limit_expires`): intentos recientes por clave del rate limiting de entrada (`auth.md` §4). La clave puede
  llevar una IP o un email: se guarda su SHA-256, nunca en claro. `consume_rate_limit(key_hash, max, window_ms) → BOOLEAN`
  descarta los intentos fuera de la ventana y anota el actual solo si hay lugar; `expires_at` es el final de la ventana del
  último intento y la app borra las filas vencidas cada 100 consultas.

## Videos de concierto y «Dónde verlo» (migración `0110`, openspec `add-concert-videos-phase1`, ADR 0080)

- `release_group.has_video` (`BOOLEAN`, tri-estado): `true` si alguna edición oficial (o la representativa) tiene un medio
  de video (DVD, DVD-Video, Blu-ray, VHS, …; no DVD-Audio); `false` si hay ediciones sincronizadas y ninguna; `NULL`
  desconocido (nunca se rellena sin verificar). Un «video de concierto» es `has_video` y el tipo secundario `Live`.
- `artist.videos_synced_at`: última búsqueda de videos del artista en MusicBrainz (vigencia de 30 días).
- `watch_link`: enlace de «Dónde verlo» de un disco. `provider` (lista cerrada: `youtube`, `stingray_qello`, `nugs`, `veeps`,
  `prime_video`, `amazon`, `bandcamp`, `official`), `offer_kind` (`free`, `subscription`, `transactional`, `physical`),
  `source` (`musicbrainz`, `curator`, `community`), `url` (https, ≤ 500), `hidden_at`. Único `(release_group_id, url)`. No
  guarda quién lo sugirió. `CASCADE` con el disco.
- `watch_link_click_daily (watch_link_id, day, clicks)`: clics agregados por enlace y día, sin usuario, IP, agente ni cookie.
- `catalog_report`: tipo `watch_link_suggestion` (siempre sobre un disco, con `source_url` y sin campo); códigos
  `link_published` (resuelto) y `not_an_official_source` (rechazado), solo de ese tipo. `uq_catalog_report_open` suma la URL.
- `catalog_curation_action`: `add_watch_link`, `hide_watch_link`, `remove_watch_link`.

## Duelos (migración `0112`, openspec `add-tournaments-phase1`, ADR 0082)

- `duel`: un enfrentamiento directo entre dos entidades del mismo tipo (`entity_type` en `artist`, `release-group`,
  `recording`). Cada lado es un arco exclusivo de FK (`a_artist_id`/`a_release_group_id`/`a_recording_id` y lo mismo para `b_*`,
  `ON DELETE RESTRICT`), con `chk_duel_a_single`, `chk_duel_b_single` y `chk_duel_sides_match_type` (los dos lados son del tipo
  declarado). `a_ref` y `b_ref` son columnas generadas con el id del lado; `chk_duel_canonical_pair` exige `a_ref < b_ref` y
  `uq_duel_pair (entity_type, a_ref, b_ref)` deja un solo duelo por par, se escriba en el orden que se escriba. `created_by`
  (`ON DELETE SET NULL`) no se muestra. Índices `idx_duel_a_ref`, `idx_duel_b_ref`, `idx_duel_created_by`; `updated_at` por trigger.
- `duel_vote (duel_id, user_id)`: PK compuesta (un voto por cuenta y duelo), `side IN ('a','b')`, `CASCADE` con el duelo y con la
  cuenta, `idx_duel_vote_user`. Cambiar el voto actualiza la fila; retirarlo la borra. No toca `rating`.
- `duel_skip (duel_id, user_id)` (migración `0119`, openspec `redesign-tournaments-home-phase1`): duelos descartados con «No conozco a
  ninguno». PK compuesta, `CASCADE` con el duelo y con la cuenta, `idx_duel_skip_user`. No es un voto: solo deja de ofrecer el duelo en la
  tanda de Torneos y en «Para jugar». Votar ese duelo borra la fila.
- `share_event.target_kind` admite `duel`.

## Cuadros (migración `0113`, openspec `add-tournaments-phase1` tramo B)

- `user_list.kind` admite `bracket`. `chk_user_list_lamina_format` va por tipo: `top` → `top5`/`top10`/`grid9`; `bracket` → `b4`, `b8`,
  `b16`, `b32`, `b64` (el tamaño del cuadro). `chk_user_list_lamina_kind`: `lamina_format` existe si y solo si `kind` es `top` o `bracket`.
  La `position` del ítem es su siembra.
- `user_list_item` suma `uq_user_list_item_list_id UNIQUE (list_id, id)`, destino de la FK compuesta del ganador.
- `bracket_pick (list_id, round, slot)`: PK compuesta; `round` 1..6, `slot` 0..31; `winner_item_id` con `fk_bracket_pick_winner
  (list_id, winner_item_id) → user_list_item (list_id, id) ON DELETE CASCADE` (el ganador es un ítem del mismo cuadro); `CASCADE` con el
  cuadro; `idx_bracket_pick_winner`.
- `share_event.target_kind` admite `bracket`.

## Torneos (migración `0114`, openspec `add-tournaments-phase2`, ADR 0083)

- `tournament`: `entity_type` (`artist`/`release-group`/`recording`), `size` (4..64, potencia de 2), `origin_list_id → user_list ON DELETE
  SET NULL` (el cuadro que lo creó; da el título), resultado guardado (`plays`, `champion_seed`, `finalist_seed`, `result` JSONB con los
  cruces por siembra, `computed_at`) y versiones `change_version` / `computed_version`: el resultado está viejo mientras la primera sea mayor.
- `tournament.stats` (migración `0123`, openspec `add-tournament-stats`): JSONB con las estadísticas por participante que guarda el mismo
  recálculo que `result` (`finished`, `finalRound` y por siembra `champion`, `finals`, `won`, `played`, `typicalRound`); nulo hasta el primer
  recálculo. La migración sube `change_version` de todos los torneos para que se calculen al abrir su página.
- `tournament.instrument` (migración `0120`, openspec `add-musician-tournaments`, ADR 0090): `guitar`/`bass`/`drums`/`keyboards`/`vocals`, o nulo
  si no es un torneo de músicos (`chk_tournament_instrument`); solo con `entity_type = 'artist'` (`chk_tournament_instrument_artist`).
- `tournament_entry (tournament_id, seed)`: participantes con la siembra de origen; arco exclusivo `artist_id`/`release_group_id`/
  `recording_id` (`RESTRICT`, como `duel`), `ref` generada, `uq_tournament_entry_ref (tournament_id, ref)`, `idx_tournament_entry_ref`.
- `user_list.tournament_id → tournament ON DELETE RESTRICT`; `chk_user_list_tournament`: lo tiene si y solo si `kind = 'bracket'`;
  `uq_user_list_owner_tournament (owner_id, tournament_id)`; `idx_user_list_tournament`.
- `bracket_pick.automatic BOOLEAN NOT NULL` (sin default; las filas de la fase 1 se migraron con `true`).
- Triggers que suben `tournament.change_version` en la misma transacción: `trg_bracket_pick_touch_tournament` (insertar, cambiar o borrar
  una elección), `trg_user_list_touch_tournament` (borrar un cuadro o cambiar su `moderation_status`) y `trg_app_user_touch_tournaments`
  (cambiar `deactivated_at`).
- Backfill: un torneo por cuadro existente, con sus ítems como participantes (siembra = orden por `position`).
- `share_event.target_kind` admite `tournament`.

## Ligas (migración `0116`, openspec `add-tournaments-phase5`, ADR 0085)

- `duel.kind TEXT NOT NULL DEFAULT 'direct'` (`chk_duel_kind`: `direct`/`league`), `opens_at` y `closes_at` (`chk_duel_window`: solo los de
  liga y con `opens_at < closes_at`). `uq_duel_pair` pasa a índice único parcial `WHERE kind = 'direct'`. Trigger `trg_duel_vote_window`
  (`BEFORE INSERT OR UPDATE ON duel_vote`): en un duelo de liga fuera de su ventana lanza `check_violation` con la restricción
  `chk_duel_vote_window`.
- `league`: `owner_id` (SET NULL), `title` (1–100), `entity_type`, `cadence` (`daily`/`weekly`), `promotion_spots` (1–3) y moderación
  (`moderation_status`, `moderated_by`, `moderated_at`, `moderation_reason`), con `updated_at` por trigger.
- `league_season`: `number` único por liga, `status` (`active`/`finished`), `starts_at < ends_at`; `uq_league_season_active` (una en curso
  por liga).
- `league_division`: `level` 1–4 único por temporada. `league_entry`: arco exclusivo al catálogo (RESTRICT), `ref` generado, `position`
  0–19 (orden de alta), PK `(division_id, position)` y `uq_league_entry_ref (season_id, ref)`.
- `league_match`: PK `duel_id` (RESTRICT), `division_id`, `matchday` 1–20 y el resultado congelado (`votes_a`, `votes_b`, `points_a`,
  `points_b`, `closed_at`), todo nulo o todo lleno; `chk_league_match_result` exige los puntos de la regla T7.
- `moderation_action.league_id` (SET NULL) entra en `moderation_action_target_check`; `share_event.target_kind` admite `league`.

## Torneos en vivo (migración `0117`, openspec `add-tournaments-phase6`, ADR 0086)

- `duel.kind` admite `live`; `chk_duel_window` y el trigger `trg_duel_vote_window` valen para todo duelo que no sea `direct`.
- `live_tournament`: `owner_id` (SET NULL), `title` (1–100), `entity_type`, `size` (4–64, potencia de 2), `round_length`
  (`hour`/`day`/`three_days`), `status` (`active`/`finished`), `starts_at < ends_at` y moderación (`moderation_status`, como `league`).
- `live_entry`: arco exclusivo al catálogo (RESTRICT), `ref` generado, `position` 0–63 (siembra), PK `(tournament_id, position)` y
  `uq_live_entry_ref (tournament_id, ref)`.
- `live_match`: PK `(tournament_id, round, slot)`, `duel_id` único (RESTRICT) y el resultado congelado (`votes_a`, `votes_b`, `winner_side`,
  `decided_by` `votes`/`head_to_head`/`rating`/`seed`, `closed_at`), todo nulo o todo lleno (`chk_live_match_result`). Los cruces de una ronda se
  crean al cerrar la anterior.
- **«Canción por canción» en vivo** (migración `0133`, `add-versus-live`, ADR 0101): `live_tournament.format` (`knockout` por defecto, o `versus`), y
  `chk_live_tournament_size` admite en `versus` un número par de 6 a 40; `chk_live_tournament_versus_entries`: canciones o discos.
  `live_side (tournament_id, side)`: los dos lados, con la forma de `tournament_side` (un disco o un artista, `RESTRICT`, sin repetirse). En `live_entry` los
  participantes van de a pares: el cruce de `slot` _i_ es entre las posiciones `2i` (lado A) y `2i + 1` (lado B), siempre en la ronda 1. Un cruce
  empatado se cierra con `winner_side` nulo y `decided_by = 'tie'`; que solo pase en este formato lo garantiza `close.ts`, no la base.
- `moderation_action.live_tournament_id` (SET NULL) entra en `moderation_action_target_check`; `share_event.target_kind` admite `live` y
  `share_event.format`, `video`.

## Enlaces «Escuchar» (migración `0121`, openspec `add-tournament-listen-links`, ADR 0091)

- `listen_link`: el enlace de un participante dentro de un torneo. Dos arcos exclusivos: el torneo (`tournament_id`/`league_id`/`live_tournament_id`) y
  el participante (`artist_id`/`release_group_id`/`recording_id`), todos `CASCADE`, con `container_ref` y `ref` generadas. `provider`
  (`youtube`/`spotify`), `media_type` (`video`/`playlist`/`track`/`album`/`artist`) y `media_id`: nunca la dirección pegada. `chk_listen_link_media` fija la forma
  del identificador por servicio y `chk_listen_link_media_entity`, qué vale para cada tipo de participante.
- `uq_listen_link_current (container_ref, ref) WHERE removed_at IS NULL`: uno vigente por participante. Cambiarlo llena `removed_at` e inserta otro; si
  nadie lo reportó ni moderación lo retiró (`hidden_at`), la fila se borra. No guarda quién lo puso: es de quien creó el torneo.
- `content_report.listen_link_id` (`CASCADE`, un reporte abierto por persona y enlace) y `moderation_action.listen_link_id` (`SET NULL`) entran en sus
  `CHECK` de objetivo.

## Grupos + eliminación (migración `0115`, openspec `add-tournaments-phase4`, ADR 0084)

- `chk_user_list_lamina_format`: `bracket` admite además `g8`, `g16`, `g32`, `g64` (total de participantes, en grupos de 4).
- `bracket_pick`: `chk_bracket_pick_round` 0..6 (0 = fase de grupos); `chk_bracket_pick_slot`: con `round = 0`, 0..95 (`grupo·6 + duelo`),
  y con `round >= 1`, 0..31.
- `tournament.format TEXT NOT NULL DEFAULT 'knockout'` con `chk_tournament_format` (`knockout`/`groups`) y `chk_tournament_groups_size`
  (en grupos, `size >= 8`). Sin backfill: lo existente es eliminación directa. `result` suma los duelos de grupo con `round = 0`.

## «El que gana sigue» (migración `0129`, openspec `add-winner-stays-format`, ADR 0098)

- `chk_user_list_lamina_format`: `bracket` admite además `w4` … `w64` (número de participantes, cualquiera).
- `chk_bracket_pick_round` 0..63 y `chk_bracket_pick_slot`: desde la ronda 7, solo `slot = 0` (cada duelo es una ronda con un cruce).
- `chk_tournament_format` suma `winner_stays`; `chk_tournament_size` admite ahí cualquier número de 4 a 64; `chk_tournament_groups_size` pasa a
  aplicar solo a grupos.
- `tournament.entry_order`: `random`, `strong_last` o `manual`; obligatorio en este formato y nulo en los demás (`chk_tournament_entry_order`).
- `chk_tournament_winner_stays_instrument`: este formato no lleva instrumento.

## «Canción por canción» (migración `0131`, openspec `add-versus-albums`, ADR 0099)

- `chk_user_list_lamina_format`: `bracket` admite además `v3` … `v20` (número de **cruces**; los participantes son el doble).
- `tournament_side (tournament_id, side)`: qué disco es cada lado (`a`, `b`); dos filas por torneo de este formato y ninguna en los demás.
  Un disco (`release_group_id`) o un artista (`artist_id`), nunca los dos (`chk_tournament_side_single`), ambos `RESTRICT`. El artista se admite desde la
  migración `0132` (`add-versus-artists`, ADR 0100), que quitó `chk_tournament_side_album`.
  `uq_tournament_side_album` y `uq_tournament_side_artist` impiden enfrentar un disco o un artista a sí mismo; `idx_tournament_side_album` sirve a la ficha y a «ya existe un duelo de este par».
- `tournament_entry` guarda las canciones (o los discos) de a pares: el cruce _r_ (desde 0) es entre las siembras `2r + 1` (lado A) y `2r + 2` (lado B).
- `bracket_pick`: `round` 1 y `slot` _r_. Un cruce saltado guarda la canción del lado A con `automatic = true` y **no es un voto**: solo lo
  interpreta `versusState` (`src/lib/brackets/versus.ts`).
- `user_list.tie_side` (`a`, `b` o nulo): con quién se quedó la persona en un empate. Solo con `lamina_format` `v…` (`chk_user_list_tie_side`).
- `chk_tournament_format` suma `versus`; `chk_tournament_size` admite ahí un número par de 6 a 40; `chk_tournament_versus_entries`
  (`0132`): canciones o discos. Que un duelo de discos enteros tenga artistas a los lados lo garantiza `createVersus`, no la base.
- `tournament.result` guarda en este formato `{ crossings: [{ a, b }, …] }`, los votos de cada cruce. `champion_seed` y `finalist_seed` quedan nulos:
  gana un lado, no una canción.
- En `tournament.stats`, cada participante suma `bestRun` (su racha más larga entre las partidas); `result` y `finalist_seed` quedan nulos.

## Compartir «Los más coronados» (migración `0127`, openspec `add-most-crowned-share`)

- `share_event.target_kind` admite `crowned` (la referencia es el tipo de participante: `artist`, `release-group` o `recording`).

## FK de origen de un torneo diferida (migración `0128`, fix/deferred-origin-fk)

- `tournament_origin_list_id_fkey` pasa a `DEFERRABLE INITIALLY DEFERRED` (sigue `ON DELETE SET NULL`). Borrar en una sola sentencia varias
  cuentas con cuadros en los mismos torneos fallaba con 23503: el trigger `fn_tournament_touch` actualiza un torneo ya actualizado en la
  transacción y Postgres vuelve a chequear la FK antes de que corra el `SET NULL` del cuadro de origen borrado. Diferida, se chequea al
  confirmar. Un origen inválido sigue fallando, al confirmar. `src/db/schema.ts` no puede expresarlo en `references` y lo anota en un comentario.

## Fuera de esta base: el índice de búsqueda de MusicBrainz (ADR 0105)

Vive en otra base (`MB_INDEX_DATABASE_URL`), sin migraciones ni tablas en `src/db/schema.ts`: cada carga lo crea de nuevo desde
`scripts/mb-index/sql/`. Sus tablas están en `musicbrainz-local-index.md`.
