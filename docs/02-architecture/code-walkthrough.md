# Walkthrough de código — Fases 1 y 2, y retrofit de i18n (Etapa 3.0b)

Este documento explica, archivo por archivo, todo lo que existe hoy en el repo fuera de `/docs`, y cómo esas piezas se conectan entre sí cuando alguien busca un artista. Está pensado para volver a leerlo en unos meses sin tener que reconstruir el razonamiento desde cero — el resto de `/docs` explica el *por qué* de las decisiones; este documento explica el *cómo* del código concreto.

## Mapa de carpetas

```
music-platform/
├── drizzle/                    Migraciones SQL, en orden, escritas a mano
├── messages/                   Catálogos de mensajes por locale (i18n, Etapa 3.0b)
│   ├── es/
│   └── en/
├── src/
│   ├── app/[locale]/           Next.js App Router: páginas y rutas de API bajo segmento de locale
│   ├── middleware.ts           Detección y redirección de locale (i18n, Etapa 3.0b)
│   ├── i18n/                   Configuración de next-intl: routing, request, navigation
│   ├── db/                     Conexión a la base y su mirror en Drizzle
│   └── services/
│       ├── musicbrainz/        Cliente de la API externa + mapeos de vocabulario
│       ├── catalog/            Orquestación del cacheo bajo demanda
│       └── cover-art.ts        Helper de Cover Art Archive
├── scripts/                    Scripts de desarrollo (no se despliegan)
└── .github/workflows/          CI
```

## `drizzle/` — las migraciones

- **`0000_initial.sql`** — el esquema completo diseñado en la Fase 0: las 10 tablas, sus `CHECK constraints`, los índices únicos parciales, y los dos triggers (`fn_check_membership_types`, `fn_touch_updated_at`). Es la migración fundacional; todo lo demás se construye sobre esto.
- **`0001_artist_type_unknown.sql`** — agrega `'unknown'` a los valores válidos de `artist.type`. Surgió construyendo la Fase 2: al ingerir un crédito (ej. un feat.) no vale la pena gastar una llamada extra a MusicBrainz solo para saber si ese artista es persona o banda, así que se guarda como "desconocido" hasta que alguien visita su perfil directamente.
- **`0002_artist_discography_synced_at.sql`** — agrega una marca de tiempo a `artist` para saber si su discografía ya fue sincronizada. Necesaria porque, a diferencia del `mbid` (que distingue "existe" de "no existe"), no hay forma de distinguir "un artista sin álbumes porque recién debutó" de "un artista que nunca se sincronizó" sin un campo explícito.

## `src/db/` — la conexión a la base

- **`schema.ts`** — el mirror en TypeScript de las tablas, usado para dar autocompletado y tipado a las queries (`db.select().from(artist)...`). No genera migraciones — ver ADR 0005 en `/docs`. Al final del archivo se exportan los tipos inferidos de cada tabla (`ArtistRow`, `ReleaseGroupRow`, etc.) que el resto del código importa.
- **`index.ts`** — crea el cliente de Postgres (`postgres.js`) y lo envuelve con Drizzle. Falla explícitamente si falta `DATABASE_URL`.
- **`migrate.ts`** — el runner de migraciones: lee los archivos `.sql` de `/drizzle` en orden, lleva registro de cuáles ya se aplicaron en una tabla `_migrations`, y aplica los pendientes dentro de una transacción cada uno. Se corre con `pnpm run db:migrate`.

## `src/services/musicbrainz/` — el cliente de la API externa

- **`client.ts`** — el único punto del sistema que le habla a `musicbrainz.org`. Implementa una cola que fuerza como mínimo 1.1 segundos entre requests —y reserva cada turno en Postgres para que el límite se respete sumando todas las instancias (ADR 0067)— (el límite real es 1 req/seg, se deja margen), y exige un `User-Agent` identificable o directamente lanza un error — MusicBrainz penaliza fuerte a los clientes anónimos. Expone `searchArtist`, `searchReleaseGroup`, `searchRecording`, `getArtist`, `getArtistWithRelations`, `browseReleaseGroupsByArtist`, `browseReleasesByReleaseGroup` (todas las ediciones de un álbum, de a 100, con sellos y formatos — reemplazó al lookup del grupo, que devolvía como máximo 25), `getRelease` (tracklist, créditos de autoría y créditos de personal en la misma request). Las **búsquedas por texto** (`searchArtist`, `searchReleaseGroup`, `searchRecording`, con `limit`/`offset` opcionales que forman parte de la clave de caché) pasan por una caché TTL en memoria (10 min, máx. 200 entradas): la misma consulta dentro de la ventana se sirve desde memoria sin tocar la cola (los re-renders del servidor de la página de resultados — p. ej. cambiar de idioma — no repiten el round-trip a MusicBrainz), y los requests concurrentes idénticos comparten el mismo promise en vuelo. La búsqueda de recordings trae, por grabación, todas sus ediciones con el release-group embebido: de ahí salen las apariciones de la sección contextual de `/search` (dato efímero, sin browse aparte; openspec `speed-up-search`). Los `get`/`browse` de ingestas **no** se cachean: al abrir una entidad se quiere la respuesta fresca. Los fallos tampoco se cachean (el siguiente request reintenta). La caché de búsquedas sí es por proceso.
- **`types.ts`** — los tipos mínimos de las respuestas de MusicBrainz que efectivamente se usan (no el esquema completo de su API, que es mucho más grande).
- **`mappers.ts`** — traduce el vocabulario de MusicBrainz al vocabulario propio: `mapArtistType` (`Person`/`Group`/... → `person`/`group`) y `mapReleaseGroupCategory` (`primary-type` + `secondary-types` → `studio`/`single_ep`/`compilation`/`live_other`; `studio` solo para un `Album` **sin** tipos secundarios o solo `Soundtrack` — un demo, remix o entrevista va a `live_other`, ver `redesign-song-page` D13 y `scripts/backfill-release-group-category.ts`). `normalizeReleaseDate` (precisión completa para la columna `DATE`) y `yearFromMbDate` (solo el año, para mostrar).

## `src/services/catalog/` — la orquestación del cacheo bajo demanda

Esta es la carpeta que implementa el patrón central del proyecto: consultar la base propia primero, y solo si falta, ir a buscar afuera y guardar el resultado.

- **`ingest-artist.ts`** — `findOrIngestArtist(name)` es el punto de entrada por nombre: busca localmente, y si el registro que encuentra no tiene `mbid` (un "stub" creado desde un crédito de otro artista) lo enriquece en vez de devolverlo tal cual. `getArtistById(id)` es el punto de entrada por id propio (navegación directa al perfil): lee el artista por `id` y, si es un stub, lo enriquece igual que `findOrIngestArtist`. Ambas comparten `enrichIfUnknown(row)`, la función que efectivamente consulta MusicBrainz por id y actualiza la fila — evita duplicar el mismo criterio en dos lugares. También expone `upsertArtistStub`, que crea una referencia mínima a un artista acreditado, y su versión en lote `upsertArtistStubs` (una lectura `WHERE mbid IN (…)` y, si falta alguno, un solo `INSERT … ON CONFLICT (mbid) DO UPDATE … RETURNING`), que usan los créditos de pistas, de personal y de autoría para no hacer una consulta por crédito.
- **`ingest-discography.ts`** — `findOrIngestDiscography(artist)` trae todos los álbumes donde ese artista aparece acreditado y los cachea, chequeando primero si `artist.discographySyncedAt` ya está seteado. `ingestCredits(...)` es la pieza más interesante: toma el array `artist-credit` que devuelve MusicBrainz y lo mapea casi 1:1 al modelo `CREDIT` del proyecto — posición 0 es `primary`, el resto `featured`, y el `joinphrase` de MusicBrainz es literalmente el `join_phrase` propio.
- **`cover.ts`** — `findOrResolveCover(rg)` implementa el patrón **cover-only**: resuelve y cachea la carátula de un release-group con un `HEAD` a Cover Art Archive (0 llamadas a MusicBrainz, no requiere ingestar el tracklist). Es la única fuente escribible de la carátula (`release_group.cover_thumb_url`, migración `0003`); si el valor cacheado es `null` se re-resuelve en cada acceso (self-heal, mismo criterio que antes aplicaba `ingest-release`). Lo consumen el endpoint cover-only y `album-detail`.
- **`ingest-release.ts`** — `findOrIngestTracklist(releaseGroupId, releaseGroupMbid)` devuelve la edición **representativa** del álbum (`release.is_representative`, ADR 0019) o, en la primera visita, pide todas las ediciones con el browse paginado (`release-editions.ts`), guarda su resumen y la fecha canónica, elige la representativa con `pickRepresentativeRelease` y la ingiere con `ingestReleaseTracklist`. Esa función ingiere UNA edición —representativa o no (las variantes con pistas adicionales se ingieren bajo demanda desde `album-editions.ts`)—: crea las `recording` y `track` y los créditos de cada canción con créditos propios —todo en lote (`writeTracks`: un upsert de grabaciones, un INSERT de pistas e `ingestCreditsBatch`), no una consulta por pista— y guarda los créditos de personal (`personnel-credits.ts`) y de autoría (`work-credits.ts`, obras en un solo upsert) de la misma respuesta, también en lote. Normaliza la fecha de la edición con `normalizeReleaseDate` antes de persistirla: MusicBrainz puede entregar `1985`, `1985-06` o `1985-06-15`, pero la columna `release_date` es `DATE` y solo acepta la forma completa; las fechas parciales se guardan como `null` (ver `docs/03-data/sql-model.md`). **Ya no resuelve carátulas** — eso vive en `cover.ts` (`release_group.cover_thumb_url`); la columna legada `release.cover_thumb_url` no se escribe más.
- **`search/`** — la búsqueda del catálogo **por tipo** (openspec `redesign-scoped-search`), un módulo por tipo con su propio presupuesto de MusicBrainz: `artists.ts` (1 solicitud), `albums.ts` (1 por página) y `songs.ts` (interpretación "canción X de artista Y" con el artista solo en un extremo de la consulta, cláusula `rgid:` y unión de apariciones dentro de cada grupo (canción, artista)); `index.ts` despacha según `type`. Lo que no está en el catálogo lo trae, en Artistas y Álbumes, `remote-source.ts`: el índice local si está configurado y le alcanza, o MusicBrainz (ADR 0106). Lo local sale de `local-match.ts` (índices trigram `search_normalize` y `search_key`, migraciones 0050/0051; ordena exacta → palabra completa → prefijo → similitud **antes** del tope) y el orden final de `rank.ts` (nivel de coincidencia → actividad en la plataforma, `activity.ts` → cacheado → local → MusicBrainz). `coverage.ts` decide los niveles de "artista + título" en cualquier orden, `normalize.ts` es la única normalización de texto, `mb-query.ts` arma las consultas Lucene (sin salir a la red), `exact.ts` la regla de redirección por coincidencia exacta única, y `suggest.ts` las sugerencias del buscador (solo base local, cero MusicBrainz). Artistas, Álbumes y Canciones aceptan `localOnly` para que `/search` pinte lo local antes que MusicBrainz. La coincidencia local busca primero por subcadena y solo completa con trigramas si la subcadena no llena el cupo (openspec `speed-up-search`).
- **`ingest-recording.ts`** — ingesta mínima de una grabación suelta (openspec `add-recording-album-search` / capacidad `catalog-recording-ingestion`): `findOrIngestRecording(seed)` crea o recupera la `recording` por `mbid` (idempotente, nunca pisa una fila enriquecida) e ingiere sus créditos con `ingestCredits`; `albumsFromMbReleaseLists(...)` agrupa las apariciones de varias grabaciones (las ediciones que trae la búsqueda de recordings) por `release_group` (año = release más antiguo del grupo) y persiste esos álbumes como stubs en una sola operación; `localAppearanceAlbums(recordingId)` resuelve apariciones ya cacheadas vía `track → release → release_group`. **Prohibido escribir `release`/`track` desde acá**: `findOrIngestTracklist` devuelve el release local existente tal cual, así que un tracklist parcial congelaría el álbum con datos incompletos — las apariciones de la búsqueda se calculan en vivo desde la búsqueda de recordings cacheada.
- **`release-editions.ts` / `edition-variants.ts` / `album-editions.ts`** — resumen de todas las ediciones (browse paginado con tope de 5 páginas, upsert idempotente de ediciones y sellos, sincronización en segundo plano con lock por álbum), detección pura de variantes con pistas adicionales (agrupadas por recuento y formatos, contando una sola vez las capas de un SACD) y la lista de una variante bajo demanda (endpoint `…/editions/[editionId]/extra-tracks`).
- **`personnel-credits.ts` / `personnel-levels.ts`** — créditos de personal (relaciones de artista de MusicBrainz sobre la edición y cada grabación), su reemplazo en transacción, la sincronización de álbumes existentes y la clasificación de lectura en integrantes, invitados, producción y sonido, y arte y otros.
- **`album-detail.ts`** — `getAlbumDetail(releaseGroupId)` es el read-model compartido para el detalle de álbum (además agenda con `after()` la sincronización de ediciones y de créditos de personal pendientes): resuelve el `release_group`, reutiliza `findOrIngestTracklist`, consulta tracks ordenados por `disc_number` y `position`, arma los créditos por canción y resuelve la carátula con `findOrResolveCover`. Devuelve un resultado discriminado (`not_found`, `no_editions`, `ok`) que permite distinguir álbum inexistente de álbum sin ediciones ingeribles. Normaliza el response para que `cover` y `release.coverThumbUrl` coincidan siempre (`release_group.coverThumbUrl ?? release.coverThumbUrl` legado). Lo consumen tanto el Server Component de `/[locale]/album/[id]` como el endpoint REST `GET /api/catalog/release-group/[id]`, evitando duplicar la lógica de consulta y ordenamiento.

- **`recording-detail.ts` / `recording-versions.ts` / `song-community.ts` / `song-personal.ts`** — el read-model de la página de canción (openspec `redesign-song-page`, ADR 0020): discos que contienen la grabación y su **disco principal** (primer disco de estudio, si no el más temprano; `compareDiscs` y su espejo SQL definen ese orden), la tira de pistas de la edición representativa, los **atributos de versión** leídos de `recording_work.attributes` (`live`, `cover`, …; nunca deducidos), la grabación **original** de cada obra, las otras versiones agrupadas (covers / en vivo / otras grabaciones), los agregados de comunidad con umbral de 5 y el estado personal del panel. `getRecordingCredits` (en `personnel-levels.ts`) arma los créditos de una grabación con los mismos grupos que la vista por canción del álbum. Todo es lectura de la base; si faltan créditos, la página agenda la sincronización del disco principal con la misma función que el álbum (`schedulePersonnelSync`).
- **`release-group-category.ts`** — `planCategoryUpdates`, la parte pura de `scripts/backfill-release-group-category.ts`: qué discos guardados cambian de categoría con la regla vigente de `mapReleaseGroupCategory`.

Componentes de la canción en `src/components/song/` (cabecera, panel, tira de pistas, créditos, discos y versiones); reutilizan del álbum el selector de listas (`AlbumListPicker`, que acepta cualquier objetivo y solo ofrece Caminos a los álbumes), el diálogo de puntaje detallado, `CreditGroups` y las tarjetas de comunidad. `VersionAttributeTags` (en `components/catalog/`) dibuja las etiquetas de versión en la lista del álbum, las pistas adicionales y la canción.

## `src/services/cover-art.ts`

Un solo helper de URLs: `coverThumbUrl(releaseGroupMbid)` arma la miniatura de 250px en Cover Art Archive a nivel de **release-group** (no de release, porque CAA guarda el arte por edición y solo responde para la que lo carga). `resolveCoverThumbUrl(releaseGroupMbid)` verifica con un `HEAD` si existe carátula y devuelve la URL o `null`. Nunca construye una URL de resolución completa — es la decisión de licencia documentada en `03-data/data-licensing.md` aplicada directamente en código, no solo como política. Quién la usa: `src/services/catalog/cover.ts` (patrón cover-only).

## `src/lib/with-error-handling.ts`

Envuelve un route handler en `try/catch` y devuelve `{ error, code: "INTERNAL_ERROR" }`
con status 500 ante cualquier excepción no controlada (ej. MusicBrainz caído, error de
base de datos), en vez de que Next.js devuelva un 500 sin body consistente. Los route
handlers de `catalog/` exportan su `GET` envuelto en este helper.

## `src/app/[locale]/` — lo que expone la aplicación

**Nota de estructura (Etapa 3.0b):** todo lo que antes vivía directo bajo `src/app/` (páginas)
ahora vive un nivel adentro, bajo `src/app/[locale]/`, por la introducción de i18n. Las rutas de
API (`src/app/api/...`) **no** se movieron — el prefijo de locale aplica solo a páginas, nunca
a endpoints REST (ver `conventions.md`).

- **`[locale]/layout.tsx`** / **`[locale]/page.tsx`** — el placeholder mínimo de la Fase 1 (ya
  actualizado en Etapa 3.1 con el buscador), movido bajo el segmento de locale y envuelto en
  `NextIntlClientProvider` (desde `trim-client-messages`, `<ClientMessages scope="layout">`: solo
  los textos de la cabecera, el menú, el pie y las páginas de error; cada página suma los suyos con
  `withClientMessages`, ver `docs/02-architecture/i18n.md` §9).
- **`api/catalog/search/route.ts`** — `GET ?type=artist|album|song&q=texto`: valida con
  `parseCatalogSearchParams` y delega en `searchCatalogByType` (un tipo por solicitud, CERO
  ingesta de discografía/tracklist/carátula — ver `docs/04-api/contracts.md`). La ingesta pesada
  ocurre al abrir un resultado.
- **`api/search/suggest/route.ts`** — `GET ?type=&q=`: sugerencias del buscador desde la base
  local (artistas, álbumes, canciones y usuarios); nunca sale a MusicBrainz.
- **`api/catalog/artist/[id]/route.ts`** — `GET`: navegación directa al perfil de un artista por su `id` propio (no por nombre). Llama a `getArtistById` (enriquece el stub si hace falta) y después a `findOrIngestDiscography`, mismo shape de respuesta que `search`.
- **`api/catalog/release-group/[id]/route.ts`** — `GET` sobre un álbum ya conocido: llama a `getAlbumDetail` (el read-model compartido), que resuelve el `release_group`, ingiere el tracklist si hace falta, y devuelve el tracklist con duración de cada canción **y sus créditos** (`feat.`). El read-model ordena por `disc_number` y `position`, y distingue `ALBUM_NOT_FOUND` de `NO_EDITIONS_FOUND`.
- **`api/catalog/release-group/[id]/cover/route.ts`** — `GET` cover-only: devuelve `{ cover }` resolviendo la carátula del release-group con un `HEAD` a Cover Art Archive, **sin ingestar el tracklist** (0 llamadas a MusicBrainz). Es lo que usa `LazyCoverImage` en la grilla del perfil, por lo que cargar carátulas de un artista frío no se serializa detrás de la ingesta de cada álbum.

## `src/lib/api/` y `src/lib/query/` — fundaciones del frontend (Etapa 3.0)

- **`schemas/`** — espejo en zod de `docs/04-api/contracts.md` y `04-api/errors.md`, un módulo por dominio (`catalog`, `search`, `lists`, `profiles`, `notifications`…; sin barril, cada importador pide el suyo para que cada página cargue solo sus esquemas). `error-codes.ts` tiene el catálogo de códigos sin zod, del que sale `ErrorCodeSchema`. Todo dato que cruza la red se valida en runtime contra estos schemas, nunca contra los tipos de compilación de Drizzle (`ArtistRow`, etc.) — ver `03-best-practices.md`.
- **`client.ts`** — `apiFetch(path, schema)`: hace el `fetch`, parsea la respuesta contra el schema, y lanza `ApiError` (con `.code` tipado) tanto si el servidor devuelve un error con el shape `{ error, code }` como si devuelve cualquier otra cosa inesperada (fallback a `INTERNAL_ERROR`). Tiene test real en `client.test.ts` (4 casos, mockeando `fetch`).
- **`catalog.ts`** — `searchArtists` / `searchAlbums` / `searchSongs` (un tipo por solicitud), `getSearchSuggestions`, `getArtistById`, `getReleaseGroupDetail`, `getReleaseGroupCover` (cover-only): funciones de alto nivel sobre `client.ts`, lo único que los componentes deberían importar para hablar con la API.
- **`query/keys.ts`** — query keys centralizadas de TanStack Query, para no repetir arrays de strings mágicos en cada componente.

## `src/i18n/` — configuración de internacionalización (Etapa 3.0b)

- **`routing.ts`** — define los locales soportados (`es`, `en`) y el locale por defecto (`es`).
  Es el único archivo que se toca para agregar un locale nuevo — ver `docs/02-architecture/i18n.md`.
- **`request.ts`** — resuelve, para el locale de la request actual, qué archivos de `messages/`
  cargar. Permite que Server Components consuman traducciones sin convertirse en Client
  Components.
- **`client-messages.tsx`** / **`client-messages.json`** — `ClientMessages` y `withClientMessages`:
  qué textos recibe el cliente en cada ruta. El JSON lo genera `scripts/generate-client-messages.ts`
  con el análisis de `client-messages-analysis.ts`; `NestedMessages.tsx` fusiona los de una página
  sobre los del layout raíz (ADR 0048). El proveedor del layout raíz vive aparte, en
  `layout-client-messages.tsx` (con su módulo cliente `LayoutMessagesProvider.tsx`), porque
  `client-messages.tsx` lo importan las páginas y el layout no debe compartir referencias de
  cliente con Inicio (`docs/06-operations/frontend-performance.md`).
- **`navigation.ts`** — reexporta `Link`, `useRouter`, `redirect` de forma locale-aware. Todo
  componente que navega programáticamente importa desde acá, nunca de `next/navigation` directo
  — de lo contrario la navegación pierde el prefijo de locale (bug real detectado durante el
  retrofit: `SearchForm.tsx` usaba `useRouter` de `next/navigation` para ir a `/artista/[id]`,
  lo que hubiera dejado a un usuario en `/en/search` navegando a una ruta sin `/en`).

## `src/middleware.ts` (Etapa 3.0b)

Intercepta toda request de página, negocia el locale (`Accept-Language`, fallback a `es`) y
redirige al segmento `[locale]` correspondiente. No aplica a rutas de API.

## `messages/` — catálogos de texto (Etapa 3.0b)

`messages/{es,en}/{common,catalog,errors}.json`. `common.json` es identidad de la app y acciones
genéricas; `catalog.json` se organiza por sub-namespace de flujo (`search` es el primero,
extraído directamente de los strings que existían hardcodeados en `SearchForm.tsx` tras la
Etapa 3.1); `errors.json` espeja 1:1 el enum `ErrorCode` de `error-codes.ts`, reemplazando el
objeto `ERROR_MESSAGES` que antes vivía local dentro de `SearchForm.tsx`. Detalle completo en
`docs/02-architecture/i18n.md`.

## `src/components/ui/` — componentes atómicos, agnósticos de dominio (y de i18n)

`Button`, `Input`, `Skeleton`, `EmptyState`, `ErrorState`. El detalle no obvio: `Skeleton` tiene una variante `disc` (anillos concéntricos, como los surcos de un vinilo) pensada para carátulas y fotos de artista en la Etapa 3.2 — un skeleton cuadrado ahí rompería la identidad visual del catálogo. `EmptyState` y `ErrorState` son deliberadamente distintos: "no encontrado" no es un error (no ofrece reintentar), un fallo de red sí.

**Cambio del retrofit de i18n:** `EmptyState` y `ErrorState` tenían `title`/`description`
opcionales con default hardcodeado en español (ej. `"Algo salió mal"`). Pasaron a ser props
**requeridas**, sin default — un componente `ui/` no debe conocer el locale activo ni importar
`useTranslations` (mantiene la regla "agnóstico de dominio" ya vigente, extendida a i18n). El
texto traducido ahora lo resuelve siempre el caller (`SearchForm`, y los componentes de
`catalog/` que sigan) antes de pasarlo como prop.

## `postcss.config.mjs` / `globals.css` — sistema de tokens propio (Tailwind v4)

**Corrección importante:** Tailwind v4 no usa `tailwind.config.ts` — la configuración es
CSS-first, con la regla `@theme` dentro del propio archivo CSS. El proyecto arrancó con
convenciones de v3 (`tailwind.config.ts`, `@tailwind base/components/utilities`) y se
corrigió una vez detectado. `postcss.config.mjs` solo registra `@tailwindcss/postcss`
(v4 no necesita `autoprefixer` por separado, ni declarar `content` — el escaneo de
archivos es automático).

Paleta cálida y oscura (fondo `ink`, texto `paper`, acento `amber`, secundario `petrol`)
en vez de la paleta gris/azul por defecto — inspirada en portadas de vinilo y liner notes,
no en un dashboard genérico. Definida como variables CSS dentro de `@theme` en
`globals.css`, no en JavaScript. Tres tipografías vía `next/font/google` en `layout.tsx`:
`Space Grotesk` (títulos), `Source Serif 4` (cuerpo), `IBM Plex Mono` (datos — duración de
pistas, posiciones).

**Detalle no obvio:** `next/font` expone sus variables como `--font-display-raw`,
`--font-body-raw`, `--font-data-raw` (no `--font-display` directo) porque `@theme` define
`--font-display: var(--font-display-raw), system-ui, sans-serif;` — usar el mismo nombre
en ambos lados sería una referencia circular en CSS (`--font-display: var(--font-display)`
nunca resolvería). Se validó que los tokens realmente llegan al CSS compilado (no quedan
silenciosamente ignorados, un error común de la migración a v4) inspeccionando el output
de `next build` directamente.

## `eslint.config.mjs`

No existía desde la Fase 1 pese a que `package.json` ya tenía el script `lint` — nunca se había corrido. Se agregó configuración real (flat config de `eslint-config-next`) al construir la Etapa 3.0. `next lint` está deprecado y tiene un conflicto de versión en este proyecto; `lint` corre `eslint .` directo. El lint interno de `next build` (motor distinto) también choca con la misma incompatibilidad — se desactivó en `next.config.mjs` (`eslint.ignoreDuringBuilds`) para no mantener dos linters rotos en paralelo; el real sigue siendo el paso explícito de CI.

## `vitest.config.ts` / `src/test/`

Setup mínimo de testing pedido por la Etapa 3.0: Vitest + Testing Library + jsdom. Hasta la
Etapa 3.0b había un solo archivo de test real (`src/lib/api/client.test.ts`). El retrofit de
i18n agrega **`src/test/i18n-test-utils.tsx`** (`renderWithIntl`, reemplazo de `render()` para
todo test de componente) y un test de consistencia de claves entre catálogos de mensajes.

## `scripts/smoke-test-*.ts`

No se despliegan — son fixtures de desarrollo que reemplazan `global.fetch` por uno que
devuelve respuestas con la forma exacta de MusicBrainz, y corren contra una base Postgres
real sin necesitar salida a internet real (el entorno de ejecución no tiene acceso a
`musicbrainz.org`). Sirven para probar cambios en la lógica de ingesta sin gastar el rate
limit real, y quedaron como referencia para escribir tests de verdad más adelante.

**Guardia de seguridad:** estos scripts ESCRIBEN fixtures en la BD de `DATABASE_URL`
(pueden dejar artistas "congelados" con `discography_synced_at` y datos sintéticos — ver
`AGENTS.md`). Por defecto **abortan** (`scripts/assert-smoke-allowed.ts`); hay que
correrlos con `ALLOW_SMOKE_ON_REAL_DB=1`, idealmente contra una BD de scratch, y
resetear los artistas tocados si se usó la BD real.

- **`smoke-test-ingestion.ts`** — el pipeline completo (artista → discografía → tracklist), con los mbid reales de Pink Floyd / Roger Waters.
- **`smoke-test-unknown-enrichment.ts`** / **`smoke-test-artist-by-id.ts`** — el mismo escenario de stub `unknown` enriquecido, probado por los dos caminos de entrada posibles: búsqueda por nombre (`findOrIngestArtist`) y navegación directa por id (`getArtistById`).
- **`smoke-test-discography-cache.ts`** — cuenta cuántas veces se llama al endpoint de browse de MusicBrainz y falla si una segunda invocación con el mismo artista lo vuelve a tocar.
- **`smoke-test-routes.ts`** — invoca los tres route handlers reales (`GET` exportados de `route.ts`) directamente con un `NextRequest` real, sin necesitar un servidor HTTP levantado. Confirma perfil por id, créditos en tracklist, y los `code` de error (`ARTIST_NOT_FOUND`, `VALIDATION_ERROR`) de punta a punta. No requiere cambios por el retrofit de i18n — ejercita rutas de API, que no llevan locale.
- **`smoke-test-phase4.ts`** — contra una BD de scratch, crea fixtures aislados y verifica migración funcional de sesiones múltiples, revocación individual/global, identidad externa, membresía, detalle de grabación, rating y comentario; elimina sus fixtures en un bloque `finally`.

## El flujo completo de una búsqueda

> Historia: en la Fase 1 buscar era "resolver un artista e ingerir su discografía". Desde
> `add-search-results-page` la búsqueda solo lista candidatos, y desde `redesign-scoped-search`
> lo hace **por tipo**. El flujo actual:

1. El buscador (Header o `/search`, componente `ScopedSearchField`) lleva el **tipo dentro del
   campo** (Artistas por defecto). Mientras se escribe, `GET /api/search/suggest` sugiere desde
   la base local; elegir una sugerencia abre la entidad directo.
2. Al enviar, se navega a `/search?type=<tipo>&q=<texto>`. La página ejecuta **solo** ese tipo
   (`src/app/[locale]/(catalog)/search/sections.tsx`):
   - **Artistas / Álbumes / Canciones**: pinta lo local al instante (`localOnly`) y transmite por
     streaming (`Suspense`) la lista completa con MusicBrainz, ya en el orden final.
   - En **Artistas**, la parte transmitida decide además la redirección: si hay exactamente un
     artista con ese nombre (y MusicBrainz respondió), redirige a `/artist/<id>?from=search&q=`
     aunque lo local ya se haya visto — el perfil ofrece "¿No era este?" (`all=1` vuelve a la
     lista sin redirigir).
   - **Usuarios**: `searchUsers`, sin MusicBrainz; un username exacto abre el perfil.
3. Cada candidato de MusicBrainz aún no visto se persiste como stub (una operación por tipo)
   para que todo resultado enlace por id local; los créditos de los álbumes nuevos, en lote
   (`ingestReleaseGroupCreditsBatch`). Nada de discografías ni tracklists.

Abrir después un álbum puntual (`GET /api/catalog/release-group/[id]`) dispara el mismo patrón un nivel más abajo: si esa edición todavía no tiene tracklist cacheado, se pide a MusicBrainz, se guardan `recording` + `track` + créditos por canción, y recién ahí se responde.

## Algo que la propia construcción destapó

Corriendo esto contra una base real, aparecieron varios casos que el diseño original no contemplaba:

1. **Un stub sin `mbid` en absoluto** (ej. datos cargados a mano) se devolvía tal cual sin intentar completarlo. Corregido: ahora se trata igual que si no existiera.
2. **Un stub creado desde un feat., que ya tiene `mbid` real pero `type: 'unknown'`** (ej. Farruko aparece credited en un track de Sabrina Carpenter, y alguien busca "Farruko" directamente después). El chequeo original (`if (local?.mbid) return local`) confundía "tiene `mbid`" con "ya está completo" — un stub también tiene `mbid`, así que nunca se enriquecía. Corregido: ahora se distingue `mbid` de `type !== 'unknown'`, y cuando falta solo el tipo, se consulta a MusicBrainz **por id directo** (`getArtist(mbid)`), no por nombre — para no arriesgar traer un homónimo distinto al artista que ya había quedado credited.
3. **`findOrIngestDiscography` no chequeaba cache en absoluto** — a diferencia de `findOrIngestArtist` y `findOrIngestTracklist`, esta función volvía a consultar MusicBrainz en *cada* búsqueda de un artista, incluso uno ya sincronizado. Es el punto de mayor tráfico del sistema (se dispara en cada búsqueda), así que era el peor lugar posible para tener este hueco. Corregido con una columna nueva, `artist.discography_synced_at` (migración `0002`): si ya tiene fecha, se devuelve la discografía leyendo `release_group` a través de `credit`, sin tocar la red; si no, se sincroniza una vez y se marca la fecha al final. `findOrIngestDiscography` ahora recibe el `ArtistRow` completo en vez de solo el `mbid`, porque necesita saber si ya fue sincronizado.
   *Actualización (openspec `fix-artist-discography-ingestion`, migración `0053`):* esa sincronización única hacía **un solo browse de 100 release-groups**, sin paginar ni filtrar bootlegs, y nunca se refrescaba. En la base de scratch, Pink Floyd tenía 101 release-groups guardados (55 en vivo, casi todos bootlegs) y ningún sencillo ni EP, y le faltaban *More* y *Obscured by Clouds*. Ahora `syncArtistDiscography` recorre todas las páginas con `release-group-status=website-default` (el criterio del sitio de MusicBrainz), guarda los tipos crudos (`primary_type`, `secondary_types`) y, solo cuando recorrió todas las páginas, marca `discography_unlisted_at` en los release-groups acreditados que ya no vuelven (sin borrarlos: pueden tener datos de usuarios). La primera visita trae hasta 3 páginas antes de responder; el resto, y la resincronización cuando `discography_complete_at` tiene más de 7 días, corren con `after()` bajo un `pg_advisory_xact_lock` por artista. *Actualización (openspec `fix-cold-ingest-pool-exhaustion`, ADR 0063):* las páginas se piden fuera de la transacción del candado, que solo relee y escribe; antes, las escrituras con el cliente global dentro de esa transacción podían dejar al pool sin conexiones de forma indefinida. Las secciones de la página de artista salen de `discographySection`, una función pura sobre los tipos crudos y el rol del crédito; `category` no cambia.
4. **`params` como objeto plano en vez de `Promise` (Next.js 15)** — al agregar `artist/[id]/route.ts` y extender `release-group/[id]/route.ts`, ambos quedaron tipados con la firma vieja de Next.js (`{ params: { id: string } }`). Desde Next 15, `params` en un route handler dinámico es `Promise<{ id: string }>`, no un objeto plano. Ningún smoke test lo detectó porque invocan `GET` directo pasándole un objeto armado a mano — solo apareció con `tsc --noEmit` completo (que sí valida contra `.next/types/`, generado por Next a partir de las rutas reales) y se confirmó con `next build`. Corregido: `{ params: Promise<{ id: string }> }` + `await params` al principio de cada handler. `scripts/smoke-test-routes.ts` también se corrigió para pasar `Promise.resolve({...})` en vez de un objeto plano, para que ese smoke test hubiera detectado esto desde el principio. Lección: `tsc --noEmit` sobre el proyecto completo (no solo sobre el archivo tocado) y, cuando se pueda, `next build`, son necesarios antes de dar por buena una ruta nueva — un smoke test que mockea el input no sustituye al chequeo de tipos real de Next.js.
5. **Tailwind configurado con convenciones de v3** (`tailwind.config.ts`, `@tailwind base/components/utilities`) en un proyecto que en realidad instaló v4. No lo detectó ningún chequeo automático — v4 acepta `tailwind.config.ts` por compatibilidad hacia atrás si se lo carga explícitamente, pero acá ni siquiera se cargaba, así que los tokens custom simplemente no existían y probablemente hubiera compilado con la paleta por defecto sin avisar. Se corrigió tras una revisión manual: `@theme` dentro de `globals.css` reemplaza al archivo de config, `postcss.config.mjs` reemplaza a `postcss.config.js` con el plugin `@tailwindcss/postcss`. Se validó explícitamente que los tokens llegan al CSS compilado (`grep` sobre el output de `next build`), no solo que el build no tirara error.
6. **i18n decidido después de construir la Etapa 3.1** (Etapa 3.0b) — a diferencia de los puntos anteriores, esto no fue un bug sino una decisión de producto tomada tarde en el orden de ejecución. El costo concreto: `SearchForm.tsx`, `buscar/page.tsx` (renombrada a `search/page.tsx`), `page.tsx` y `SearchForm.test.tsx`, ya escritos y con 12/12 tests pasando, tuvieron que reabrirse para extraer strings a `messages/`, y `useRouter` tuvo que migrarse de `next/navigation` a `src/i18n/navigation.ts` porque de otro modo la navegación perdía el prefijo de locale silenciosamente — un bug que no se manifiesta probando solo en español. Lección para las próximas fases: decisiones de arquitectura transversal (i18n, auth, feature flags) que afectan *todo* componente con texto o navegación se benefician de resolverse antes de la primera vista con UI, no durante — el costo de retrofit es proporcional a cuánto código con texto ya existe.
7. **`FormEvent` y `FormEventHandler` deprecated en `@types/react`** — con React 19.2+ y `@types/react` actualizado, estos tipos están marcados como `@deprecated` porque no corresponden a un evento real del DOM. React no tiene un "form event" genérico; cada handler tiene su tipo específico: `SubmitEventHandler<HTMLFormElement>` para `onSubmit`, `ChangeEventHandler` para `onChange`, `InputEventHandler` para `onInput`. El código original de `SearchForm.tsx` usaba `FormEvent` (copiado de ejemplos antiguos de React); se corrigió a `SubmitEventHandler<HTMLFormElement>`. Para evitar que vuelva a ocurrir, se agregó una regla `no-restricted-imports` en `eslint.config.mjs` que bloquea estos imports y sugiere las alternativas correctas. Lección: los tipos de eventos en React 19+ son más específicos que en versiones anteriores — siempre verificar contra la firma real del handler en `@types/react`, no contra tutoriales desactualizados.

## Fase 4 — autenticación y capa social

La Fase 4 agrega autenticación local, detalle de grabación, membresías, ratings y comentarios.
`src/services/auth/` centraliza Argon2id, sesiones server-side, rate limiting y autorización;
`src/app/api/auth/` expone registro, login, logout, revocación global y resolución de sesión.
La cookie contiene el token opaco, mientras PostgreSQL guarda únicamente su hash en `session`.

Las mutaciones sociales resuelven el usuario desde la sesión y usan `src/services/social.ts` para
resolver objetivos `artist`, `release-group` y `recording`, aplicar ownership y delegar la
integridad de ratings a los constraints SQL. Los route handlers sociales viven bajo
`src/app/api/catalog/[target]/[id]/` y los componentes reutilizables bajo
`src/components/social/`. El cliente frontend usa `src/lib/api/social.ts` y `apiFetch`, nunca
`fetch` directo.

La persistencia de autenticación se introdujo en `drizzle/0005_auth.sql`, con el mirror manual en
`src/db/schema.ts`. `auth_identity` y `src/services/auth/providers/` dejan preparado Google, pero
no habilitan OAuth/OIDC en esta fase. La limpieza de sesiones expiradas combina un job periódico
con limpieza oportunista no bloqueante.

## Direcciones públicas del catálogo (`slug-<id>`, ADR 0022)

Las páginas de artista, álbum, canción, lista y reseña identifican la entidad con un segmento
`<slug>-<id>`, donde `<id>` es el UUID interno codificado en base58 de 22 caracteres y `<slug>` es
texto decorativo derivado del nombre. La API (`/api/**`) sigue con el UUID.

- **`src/lib/slug.ts`** — `encodeId`/`decodeId` (base58 sobre `BigInt`), `slugify` (NFD → quita
  U+0300–U+036F → NFC → minúsculas → mapa de letras → apóstrofos → `-`), `truncateSlug`,
  `buildSegment` y `parseCatalogSegment` (UUID hexadecimal → `legacy`; tramo tras el último guion
  decodificado → `encoded`; cualquier otra cosa → `null`).
- **`src/lib/catalog-links.ts`** — los helpers únicos de enlace (`artistHref`, `albumHref`,
  `songHref`, `listHref`, `reviewHref`) y `localeHref`. Álbum y canción exigen el nombre del
  artista principal; un test de cumplimiento falla si queda un enlace armado a mano.
- **`src/lib/catalog-route.ts`** — `resolveCatalogRoute`: compara el segmento recibido (decodificado
  y en NFC) con el canónico y hace `permanentRedirect` (308) a
  `/{locale}/{tipo}/{canónico}{subruta}?{query}`. Cada página lo llama con su subruta (un layout
  no puede, porque no conoce la pestaña ni el query); los layouts y el modal interceptado solo
  `parseCatalogSegment`. `src/lib/catalog-route-pages.test.ts` recorre las páginas y falla si
  alguna se olvida. Los layouts con portada (álbum y artista) sí comparan con `isCanonicalSegment`:
  ante una dirección no canónica devuelven solo `children` sin cargar la portada, y la pestaña
  responde el 308. Antes la portada se renderizaba entera para tirarla (álbum: 43 → 14 consultas
  en el 308; artista: 23 → 2); el mismo test exige la comprobación en esos layouts.

> **Sin `loading.tsx` en las páginas que canonicalizan (artista, álbum y canción).** Un
> `loading.tsx` abre una frontera de Suspense y la respuesta empieza a streamearse como `200`
> antes de que se decida el redirect: el `permanentRedirect` se entregaría dentro del stream como
> redirect del cliente, no como `308` HTTP. Next solo cambia el status si la decisión ocurre
> antes de la frontera, así que esas rutas no tienen esqueleto de primera carga (las listas y
> reseñas, sin `loading.tsx`, ya devolvían `308`/`404` reales). El test `catalog-route-pages.test.ts`
> falla si se vuelve a agregar uno; ver ADR 0022.

## Limitación de red del entorno de desarrollo (no del código)

El entorno donde se valida este proyecto durante su construcción no tiene salida de red
hacia `musicbrainz.org` ni hacia `fonts.googleapis.com` — solo un puñado de dominios
permitidos (npm, apt, GitHub). Esto afecta la validación de dos piezas puntuales:

- La ingesta real contra MusicBrainz (Fase 2) se valida con smoke tests que simulan el
  `fetch`, no contra la API en vivo.
- `next/font/google` (Etapa 3.0) no puede resolver las tipografías durante `next build` en
  este entorno — se confirmó por separado, con un layout temporal sin fuentes externas,
  que el resto del build compila limpio, pero el build completo con las fuentes reales
  todavía no se corrió de punta a punta.

Ninguna de las dos cosas es un problema del código — son limitaciones del entorno de
validación. Correr `pnpm run build` en una máquina con salida a internet completa debería
funcionar sin cambios.
