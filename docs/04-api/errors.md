# Convención de errores — `/api/*`

**Estado: ✅ Implementada.** Los route handlers de la API devuelven `code` en cada respuesta de
error y están envueltos con `withErrorHandling` (`src/lib/with-error-handling.ts`) para capturar
errores no controlados como `INTERNAL_ERROR` en vez de un 500 sin body.

## Forma actual (hoy)

Todos los errores devuelven `{ "error": "mensaje", "code": "CODIGO" }` con el status HTTP
correspondiente. El string de `error` **no** es estable — es un mensaje para debugging manual, no
un contrato para el frontend (ver `03-best-practices.md`: nunca mostrarlo directo en la UI ni
hacer *string-matching* sobre él).

## Forma implementada

Todo error de los route handlers devuelve un campo `code` machine-readable, estable,
además del `error` legible:

```json
{ "error": "No se encontró ningún artista", "code": "ARTIST_NOT_FOUND" }
```

**Código de referencia (ADR 0071).** Toda respuesta de la API lleva la cabecera `x-request-id`: la que trajo la petición
desde un proxy (si tiene forma válida: 8–128 caracteres `A-Za-z0-9._:-`) o una generada. Un `INTERNAL_ERROR` de
`withErrorHandling` la repite en el cuerpo como `requestId`, para encontrar la línea del registro
(`docs/06-operations/observability.md`). Los demás errores no la llevan en el cuerpo (no hace falta: son esperados):

```json
{ "error": "Error interno del servidor", "code": "INTERNAL_ERROR", "requestId": "6f1c2b8e-…" }
```

### Catálogo de códigos

| `code` | Status HTTP | Dónde ocurre |
|---|---|---|
| `VALIDATION_ERROR` | 400 | `search`: falta el query param `q` o llega vacío tras normalizar, o `type` no es `artist | album | song`; `search/suggest`: `type` no es `artist | album | song | user`; `recording/[id]`: el id no es UUID; `me/release-groups/[id]/marks`: el id no es UUID; comentarios: paginación inválida; colección física y wishlist: un atributo de vinilo (`colored-vinyl`, `picture-disc`, `180g`, `gatefold`) con un formato que no es vinilo. |
| `ARTIST_NOT_FOUND` | 404 | `artist/[id]` y `artist/[id]/journey-albums`: no se encontró el artista. (En `search` ya no aplica: una búsqueda sin coincidencias es `200` con lista vacía.) |
| `ALBUM_NOT_FOUND` | 404 | `release-group/[id]` y `me/release-groups/[id]/marks`: el `id` no corresponde a ningún `release_group`. |
| `NO_EDITIONS_FOUND` | 404 | `release-group/[id]`: MusicBrainz no tiene ninguna edición ingerible para ese álbum. |
| `EDITION_NOT_FOUND` | 404 | `release-group/[id]/editions/[editionId]/extra-tracks`: la edición no existe o no pertenece a ese álbum. |
| `EDITION_IS_BOX` | 422 | `release-group/[id]/editions/[editionId]/extra-tracks`: la edición es una caja; su lista no se ingiere ni se sirve (la interfaz enlaza a MusicBrainz). |
| `RECORDING_NOT_FOUND` | 404 | No existe la grabación solicitada. |
| `AUTH_REQUIRED` | 401 | Falta una sesión válida para una operación protegida. |
| `INVALID_CREDENTIALS` | 401 | Login fallido; no revela si falló el identificador o la contraseña. |
| `USERNAME_TAKEN` / `EMAIL_TAKEN` | 409 | El registro duplicaría una cuenta existente. |
| `RATE_LIMITED` | 429 | Se superó el límite temporal de login o registro, del flujo OAuth de Google (`/start` y `/callback` limitan por IP; el callback redirige a la página de error con este código) o de los endpoints de recuperación de contraseña (`/password/forgot` limita por IP y email; `/password/reset` por IP). También las rutas de compartir: `GET /api/share/image/…` (60 imágenes por minuto por IP) y `POST /api/share/events` (30 eventos por minuto por IP). |
| `PERMISSION_DENIED` | 403 | El usuario no puede modificar el recurso (también: dar like al propio comentario, `PUT /api/catalog/comments/{commentId}/like`). |
| `INVALID_TARGET` | 400/404 | Tipo, UUID u objetivo inexistente. |
| `INVALID_RATING` / `INVALID_COMMENT` | 400 | Entrada social inválida. |
| `INVALID_TOPIC` | 400 | Tema de comentario fuera del catálogo (`start`·`albums`·`songs`·`general`), o un tema (en `POST`) / filtro de tema (en `GET`) sobre un álbum o una canción — solo los comentarios de artista tienen tema. |
| `RATING_NOT_FOUND` | 404 | No existe un rating propio para borrar. |
| `COMMENT_NOT_FOUND` | 404 | No existe el comentario solicitado. |
| `DUEL_NOT_FOUND` | 404 | No existe el duelo solicitado (votar o retirar el voto). |
| `OFFICIAL_TOURNAMENT_PUBLISHED` | 409 | Borrar un torneo oficial que sigue publicado (`add-official-tournament-delete`): se retira primero. |
| `OFFICIAL_TOURNAMENT_PLAYED` | 409 | Borrar un torneo oficial en el que otra cuenta tiene su cuadro, público o privado: se queda retirado y esos cuadros no se tocan. |
| `TOURNAMENT_NOT_FOUND` | 404 | "Arma la tuya" sobre un torneo que no existe, sin página y sin un cuadro visible de ese torneo desde el que se llega. |
| `LEAGUE_NOT_FOUND` | 404 | La liga no existe, está oculta por moderación o el id no es válido (empezar temporada, moderar). |
| `LEAGUE_LIMIT_REACHED` | 409 | La cuenta ya tiene 3 ligas con temporada en curso (crear una liga o empezar una temporada). |
| `SEASON_IN_PROGRESS` | 409 | Empezar la temporada siguiente con la actual sin terminar. |
| `DUEL_CLOSED` | 409 | Votar, cambiar o retirar el voto en un partido de liga fuera de su jornada o en un cruce en vivo fuera de su ronda. |
| `LIVE_NOT_FOUND` | 404 | El torneo en vivo no existe (moderar). |
| `LIVE_LIMIT_REACHED` | 409 | La cuenta ya tiene un torneo en vivo sin terminar. |
| `LIVE_NOT_ELIGIBLE` | 403 | Crear un torneo en vivo con una cuenta de menos de 30 días. |
| `LISTEN_LINK_NOT_FOUND` | 404 | Reportar o moderar un enlace «Escuchar» que no existe; al reportar, tampoco si ya no se muestra. |
| `LISTEN_LINK_NOT_ALLOWED` | 400 | El enlace pegado no es un video, una lista, una canción, un disco o un artista de YouTube o Spotify. |
| `LISTEN_LINK_WRONG_TYPE` | 400 | El contenido no corresponde al participante (p. ej. un disco para una canción). |
| `LISTEN_LINK_REMOVED` | 409 | Moderación retiró ese contenido de ese participante en ese torneo. |
| `REVIEW_NOT_FOUND` | 404 | No existe la reseña solicitada (o el id no es UUID). |
| `REVIEW_REQUIRES_RATING` | 400 | Crear una reseña sin enviar `stars` y sin tener un rating propio del objetivo (editar una reseña existente no lo exige). |
| `REVIEW_TARGET_NOT_SUPPORTED` | 400 | Escritura de reseña sobre artista o canción: en esta versión solo se aceptan reseñas de álbum. |
| `INTERNAL_ERROR` | 500/502 | Cualquier error no controlado (ej. MusicBrainz caído durante la ingesta fría, timeout, error de base de datos) — capturado por `withErrorHandling`, que devuelve este shape en vez de un 500 sin body. La marca de memberships no se escribe ante este error. En `search` es **502** solo si MusicBrainz falla y además no hay ninguna coincidencia local para el tipo pedido (con datos locales degrada a 200 con `remoteFailed: true`). `search/suggest` nunca sale a MusicBrainz. |
| `PROFILE_PRIVATE` | 409 | Compartir: con el perfil privado no se puede hacer pública una valoración o escucha, porque nadie sin cuenta podría abrir el enlace. |
| `LAMINA_NOT_FOUND` | 404 | La Lámina no existe, no es propia o quien mira no puede verla. También un elemento propio de una tier list que no es de esa tier list o de quien lo pide, o que no se puede reportar (oculto, o en una tier list privada u oculta; add-tier-list-kinds). |
| `DISCOGRAPHY_NOT_FOUND` | 404 | La discografía no existe todavía o no es propia. |
| `YEAR_NOT_FOUND` | 404 | Compartir lo propio: el año en discos no es propio, no es válido o no tiene escuchas. |
| `SHARE_TARGET_NOT_FOUND` | 404 | Compartir: el objeto no existe o un anónimo no puede verlo. |
| `SOCIAL_SUSPENSION_ACTIVE` | 403 | La cuenta tiene una restricción social temporal activa y la mutación produciría nueva actividad pública o social. |
| `GENRE_NOT_FOUND` | 404 | El género (slug) no existe en la taxonomía. Votos de género de un álbum (`add-genre-votes`). |
| `GENRE_VOTE_NO_INTERACTION` | 403 | Votar los géneros de un álbum exige haberlo valorado, escuchado (diario) o coleccionado. |
| `MUSIC_IDENTITY_GENRES_FULL` | 409 | La identidad musical ya tiene el máximo de 5 géneros y el alta (`PUT /api/me/profile/genres/{slug}`) no cabe (`redesign-genre-page`). |
| `ROLE_REQUIRED` | 403 | La operación requiere un rol de plataforma que la sesión no tiene. |
| `MODERATION_REPORT_NOT_FOUND` | 404 | El reporte de moderación no existe o no es accesible para la operación solicitada. |
| `RESTRICTION_NOT_FOUND` | 404 | La restricción social no existe o ya fue revocada. |
| `EMAIL_TAKEN_BY_LOCAL` | 409 | Google OAuth: el email del ID token coincide con una cuenta local existente sin esa identidad vinculada, por conflicto de la restricción `UNIQUE(email)` (`auth.md` sección 6). Aplica sin importar `email_verified`. |
| `OAUTH_CONFIG_MISSING` | 503 | `GET /api/auth/google/start`: faltan variables de entorno de Google al iniciar el flujo (fail-closed). |
| `OAUTH_STATE_INVALID` | 400 | `GET /api/auth/google/callback`: el `state` del callback no coincide con la cookie, o la cookie expiró/no existe. |
| `OAUTH_CANCELLED` | 400 | `GET /api/auth/google/callback`: Google devolvió `error=access_denied` u otro `error` indicando que el usuario canceló el consentimiento. |
| `OAUTH_CALLBACK_INVALID` | 400 | `GET /api/auth/google/callback`: parámetros del callback malformados o el intercambio del authorization code falló. |
| `OAUTH_TOKEN_INVALID` | 400 | `GET /api/auth/google/callback`: el ID token de Google no pasó validación (issuer, audience, firma JWKS RS256, expiración o `nonce`). |
| `OAUTH_EMAIL_NOT_VERIFIED` | 400 | `GET /api/auth/google/callback`: el ID token trae `email_verified=false`/ausente y no existe identidad vinculada, por lo que no se crea la cuenta nueva (`auth.md` sección 6). |
| `INVALID_RESET_TOKEN` | 400 | `POST /api/auth/password/reset`: el token de restablecimiento no existe, expiró o ya fue usado. No distingue entre esos casos. |
| `PASSWORD_REUSED` | 400 | `POST /api/auth/password/reset`: la contraseña nueva es igual a la actual. El token **no** se consume, así que el usuario puede reintentar con el mismo link. |
| `INVALID_VERIFICATION_TOKEN` | 400 | `POST /api/auth/email/verify`: el token de verificación de email no existe, expiró o ya fue usado. No distingue entre esos casos. |
| `EMAIL_ALREADY_VERIFIED` | 409 | `POST /api/auth/email/verify/resend`: la cuenta ya tiene el email verificado. |
| `EMAIL_CONFIG_MISSING` | 503 | `POST /api/auth/password/forgot`, `POST /api/auth/email/verify/resend` y el envío del resumen semanal: no hay un transporte de email real configurado en producción (fail-closed); el flujo no genera token ni envía correo. |
| `EMAIL_NOT_VERIFIED` | 409 | `PUT /api/me/notification-preferences` con `emailDigest: true`: la cuenta no tiene el email verificado. No cambia nada; la pantalla ofrece verificarlo (`add-notification-digest-and-awards`). |
| `INVALID_UNSUBSCRIBE_TOKEN` | 400 | `POST /api/notifications/unsubscribe?token=`: falta el token o no coincide con la firma (alterado, de otra persona o firmado con otro secreto). No cambia nada; no distingue si la cuenta existe. |
| `REAUTH_REQUIRED` | 403 | Acción sensible en una cuenta **sin contraseña** con la sesión de más de 10 minutos: hay que confirmar la identidad con Google (`GET /api/auth/google/start?intent=reauth`). No se ejecutó nada. |
| `USERNAME_CHANGE_COOLDOWN` | 409 | `PUT /api/me/account/username`: ya se cambió el usuario hace menos de 30 días. El mensaje incluye la fecha (ISO) en que vuelve a estar permitido. |
| `LAST_ACCESS_METHOD` | 409 | `DELETE /api/me/account/identities/google`: Google es el único método de acceso (la cuenta no tiene contraseña); crear una contraseña primero. |
| `OAUTH_IDENTITY_TAKEN` | — | Flujo `link` de Google: esa cuenta de Google ya está vinculada a otra cuenta. Llega como `?google=error&code=…` a `/me/settings/account` (no es una respuesta JSON). |
| `OAUTH_IDENTITY_MISMATCH` | — | Flujo `reauth` de Google: se eligió una cuenta de Google distinta de la vinculada. Igual que el anterior, vuelve por query a Ajustes. |
| `ACCOUNT_DELETION_BLOCKED` | 409 | `DELETE /api/me/account`: la cuenta tiene historial de moderación o editorial (filas de auditoría con `ON DELETE RESTRICT`) y no se puede eliminar. No cambia nada; la pantalla sugiere desactivar. |
| `SESSION_NOT_FOUND` | 404 | `DELETE /api/me/sessions/{id}`: la sesión no existe, el id no es UUID o pertenece a otra persona. |
| `USER_NOT_FOUND` | 404 | Perfil, búsqueda o destino de una relación: el username no corresponde a ningún usuario. |
| `RELATION_INVALID` | 400 | Operación de seguimiento o bloqueo inválida (ej. intentar seguirse o bloquearse a sí mismo). |
| `REQUEST_NOT_FOUND` | 404 | La solicitud de seguimiento no existe o ya fue resuelta (aprobada, rechazada o cancelada). |
| `BLOCKED` | 403 | La operación de seguimiento, o dar like a un comentario, está impedida por un bloqueo existente entre las cuentas. |
| `LISTEN_ENTRY_NOT_FOUND` | 404 | Diario de escucha: la entrada no existe o no pertenece al usuario autenticado (se responde 404 para no revelar existencia de entradas ajenas). |
| `DIARY_TARGET_INVALID` | 404 | Diario de escucha: el objetivo indicado no existe o no es un artista/álbum/canción válido. |
| `FAVORITE_NOT_FOUND` | 404 | Favoritos: el favorito no existe o no pertenece al usuario autenticado. |
| `FAVORITE_TARGET_INVALID` | 404 | Favoritos: el objetivo indicado no existe o no es un artista/álbum/canción válido. |
| `LIST_NOT_FOUND` | 404 | Listas: la lista no existe, no pertenece al usuario autenticado o no es visible para el visitante (se responde 404 para no revelar existencia de listas ajenas privadas). |
| `FEATURE_NOT_PUBLISHED` | 409 | Destacar en Explorar: la lista no es oficial o fue retirada. |
| `FEATURE_NOT_ELIGIBLE` | 409 | Destacar en Explorar: la lista no es de la cuenta curadora, no es de álbumes, no es pública o está oculta. |
| `FEATURED_NOT_FOUND` | 404 | Quitar, reprogramar: la lista no tiene fila en `user_list_featured`. |
| `FEATURED_ORDER_CONFLICT` | 409 | Reordenar: el conjunto de ids enviado no coincide con las destacadas vigentes (todas, sin distinguir el origen, desde el ADR 0038). |
| `TEMPLATE_NOT_FOUND` | 404 | Pausar, reanudar, forzar: la clave no corresponde a una plantilla. |
| `LIST_TARGET_INVALID` | 404 | Listas: el objetivo del ítem no existe o no es un artista/álbum/canción válido. |
| `LIST_ITEM_NOT_FOUND` | 404 | Listas: el ítem no existe dentro de la lista indicada. |
| `CAMINO_NOT_FOUND` | 404 | Camino: el Camino no existe o no pertenece al usuario autenticado. |
| `SHARED_CONCERT_NOT_FOUND` | 404 | Conciertos compartidos: el concierto no existe, el id no es un UUID, está oculto, fue cancelado o está por confirmar y no hay sesión. |
| `CONCERT_DUPLICATE` | 409 | Conciertos de la comunidad: ya existe uno no oculto con el mismo artista principal, fecha y ciudad; la respuesta trae `concertId`. |
| `CONCERT_IMPLAUSIBLE` | 400 | Conciertos de la comunidad: el año es anterior a la formación o nacimiento de un artista principal, o posterior a su separación o muerte. |
| `CONCERT_CREATE_NOT_ALLOWED` | 403 | Conciertos de la comunidad: la cuenta no tiene email verificado, tiene menos de 7 días o está desactivada. |
| `CONCERT_CREATE_LIMIT` | 429 | Conciertos de la comunidad: la persona ya creó 5 conciertos en las últimas 24 horas. |
| `CONCERT_LINK_INVALID` | 400 | Mis conciertos: el recuerdo no coincide con ese concierto (artista, fecha o lugar) o ya está enlazado a otro. |
| `CONCERT_LINK_CONFLICT` | 409 | Mis conciertos: la persona ya tiene otro recuerdo enlazado a ese concierto. |
| `CATALOG_REPORT_LIMIT` | 429 | Reportes de datos: más de 10 en 24 horas. |
| `CATALOG_REPORT_NOT_FOUND` | 404 | Curación: el reporte (o el original de un duplicado) no existe. |
| `CATALOG_REPORT_CLOSED` | 409 | Curación: el reporte ya está cerrado. |
| `PHOTO_LINK_INVALID` | 400 | Sugerencias de foto: el enlace no es de un archivo de Wikimedia Commons. |
| `PHOTO_FILE_NOT_FOUND` | 400 | El archivo no existe en Commons. |
| `PHOTO_LICENSE_NOT_FREE` | 400 | La licencia del archivo no es libre o no se declara. |
| `PHOTO_FORMAT_UNSUPPORTED` | 400 | El archivo no es una imagen JPEG, PNG o WebP. |
| `PHOTO_TOO_SMALL` | 400 | La imagen original mide menos de 250 px por lado. |
| `PHOTO_SOURCE_UNAVAILABLE` | 503 | Commons no respondió o la cola está saturada; no se escribe nada. |
| `PHOTO_PREVIEW_LIMIT` | 429 | Más de 30 vistas previas, o 30 envíos de foto, por persona en una hora. |
| `PHOTO_ALREADY_SET` | 409 | El artista ya muestra ese archivo. |
| `ARTIST_PHOTO_UNSUPPORTED` | 409 | El artista no viene de MusicBrainz o es «Various Artists». |
| `ARTIST_PHOTO_BLOCKED` | 409 | La foto del artista se retiró a pedido: no se aceptan ni publican sugerencias. |
| `PHOTO_NO_LONGER_VALID` | 409 | Al publicar, el archivo dejó de existir o de cumplir; la sugerencia sigue abierta. |
| `PHOTO_NOT_CURATED` | 409 | Volver a la foto automática: el artista no tiene una elegida. |
| `WATCH_LINK_PROVIDER_NOT_ALLOWED` | 400 | «Dónde verlo»: la URL no es `https` de un proveedor de la lista cerrada (YouTube, Stingray Qello, nugs.net, Veeps, Prime Video, Amazon, Bandcamp o el sitio oficial del artista). |
| `WATCH_LINK_NOT_VIDEO` | 409 | «Dónde verlo»: el disco no es un video de concierto (marca de video y tipo En vivo). |
| `WATCH_LINK_DUPLICATE` | 409 | «Dónde verlo»: el disco ya muestra ese enlace. |
| `WATCH_LINK_NOT_FOUND` | 404 | «Dónde verlo»: el enlace no existe en ese disco. |
| `CATALOG_CORRECTION_UNAVAILABLE` | 409 | Correcciones: la ficha no tiene identificador de MusicBrainz, es un disco cargado a mano o es «Various Artists». |
| `CATALOG_CORRECTION_NOT_FOUND` | 404 | Correcciones: no existe o ya se quitó. |
| `CATALOG_REFRESH_UNAVAILABLE` | 409 | Curación: la ficha no tiene identificador de MusicBrainz, es «Various Artists», o la fuente ya no la tiene o la fusionó en otra. No se escribe nada. |
| `MANUAL_RELEASE_NOT_MANUAL` | 409 | Curación: la operación solo vale en un disco cargado a mano. |
| `MANUAL_RELEASE_HAS_CONTENT` | 409 | Borrar un disco manual: él o sus canciones tienen contenido de personas. |
| `MANUAL_LINK_ARTIST_MISMATCH` | 409 | Vincular: ningún artista acreditado en MusicBrainz es el del disco. |
| `MANUAL_LINK_HAS_CONTENT` | 409 | Vincular: la otra ficha con ese identificador tiene contenido de personas. |
| `CONCERT_MERGE_INVALID` | 400 | Moderación de conciertos: fusión consigo mismo, destino oculto, origen ya fusionado, o restaurar uno fusionado. |
| `CONCERT_NOT_FOUND` | 404 | Mis conciertos: el registro no existe, el id no es un UUID o pertenece a otra persona (404 para no revelar registros ajenos). |
| `COLLECTION_ENTRY_NOT_FOUND` | 404 | Colección física: la entrada no existe o no pertenece al usuario autenticado (se responde 404 para no revelar existencia de entradas ajenas). |
| `WANTED_ENTRY_NOT_FOUND` | 404 | Wishlist de colección: la entrada de deseo no existe o no pertenece al usuario autenticado (se responde 404 para no revelar existencia de entradas ajenas). |
| `IMAGE_UNSUPPORTED_FORMAT` | 400 | `PUT /api/me/profile/avatar`: el formato de la imagen subida no es admitido (solo JPEG, PNG, WebP, GIF). |
| `IMAGE_TOO_LARGE` | 413 | `PUT /api/me/profile/avatar`: el archivo excede el máximo de 10 MB. |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Cualquier route handler con cuerpo JSON: el cuerpo no vino como `application/json` (o `application/*+json`). Cierra el CSRF por formulario `text/plain` (`docs/02-architecture/auth.md` §3). `apiFetch` lo declara solo. |
| `CSRF_ORIGIN_MISMATCH` | 403 | Cualquier mutación (no GET/HEAD/OPTIONS) cuyo `Origin` es de otro host o `null` (`assertSameOrigin` en `withErrorHandling`). Sin `Origin` se deja pasar. |
| `PAYLOAD_TOO_LARGE` | 413 | Cualquier route handler con cuerpo JSON: el cuerpo supera 128 KB (`readJsonBody`, `docs/06-operations/security.md`). Se corta al llegar al tope, también sin `Content-Length`. |
| `IMAGE_DIMENSIONS_EXCEEDED` | 400 | `PUT /api/me/profile/avatar`: las dimensiones de la imagen superan 8192×8192. |
| `IMAGE_DIMENSIONS_INSUFFICIENT` | 400 | `PUT /api/me/profile/avatar`: las dimensiones de la imagen son menores a 128×128. |

### Implementación

Cada route handler exporta sus métodos HTTP envueltos en `withErrorHandling(...)`
(`src/lib/with-error-handling.ts`), que hace `try/catch` alrededor de la lógica real y
devuelve `INTERNAL_ERROR` ante cualquier excepción no manejada explícitamente.

### Implicancia para el frontend

`src/lib/api/error-codes.ts` tiene el catálogo de los valores de la tabla de arriba (`ERROR_CODES`, sin zod) y
`src/lib/api/schemas/errors.ts` define a partir de él `ErrorCodeSchema` y `ApiErrorSchema`. `src/lib/api/client.ts` lee
toda respuesta no-2xx con `readApiErrorBody` (misma forma `{ error, code }`, sin zod porque carga en todas las páginas,
ver `docs/06-operations/frontend-performance.md`) y lanza un `ApiError` tipado con `.code`, nunca el string de `error`
crudo; un cuerpo sin esa forma o con un código fuera del catálogo cae a `INTERNAL_ERROR`.

### Excepción: errores de `GET /api/auth/google/callback`

Los códigos `OAUTH_*`, `EMAIL_TAKEN_BY_LOCAL` y `RATE_LIMITED` originados en el callback de
Google **no** se devuelven como el shape JSON `{ error, code }` de la tabla anterior. El callback
es una navegación completa del navegador (el usuario llega ahí redirigido por Google, no vía
`fetch`), así que un body JSON no es visible ni útil. En su lugar, el route handler redirige a una
página localizada de error (`/{locale}/auth/error?code=OAUTH_STATE_INVALID`, por ejemplo), y esa
página resuelve el texto contra el mismo namespace `messages/{locale}/errors.json` que usa el resto
de la app. El `code` sigue siendo el mismo valor estable del enum — cambia el transporte, no el
catálogo. `GET /api/auth/google/start` usa el mismo mecanismo de redirect para `RATE_LIMITED` (la
página de error), mientras que `OAUTH_CONFIG_MISSING` desde `/start` se mantiene como JSON 503 (el
flujo nunca arranca).

### Mapeo de `code` a texto visible (i18n)

**Actualizado tras ADR 0007 / `02-architecture/i18n.md`.** El mapeo de cada `code` a un mensaje
legible para el usuario ya no vive como un objeto TypeScript local dentro de cada componente
(como ocurría en la versión inicial de `SearchForm.tsx`, Etapa 3.1). Vive en
`messages/{locale}/errors.json`, indexado 1:1 por el mismo `ErrorCode` que exporta
`error-codes.ts`:

```json
{
  "ARTIST_NOT_FOUND": { "title": "No se encontró el artista", "description": "..." }
}
```

Cualquier componente que consuma `ApiError.code` (`SearchForm` hoy; los componentes de perfil de
artista y detalle de álbum de las Etapas 3.2/3.3 después) resuelve el texto vía
`useTranslations()` contra este namespace — nunca duplicando el mapeo localmente. Esto
centraliza el catálogo de mensajes de error una sola vez, coherente con que el catálogo de
`code` en sí (`ERROR_CODES`) también vive en un único lugar (`error-codes.ts`).
