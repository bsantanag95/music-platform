# Contrato de API — `/api/*`

Documenta el contrato real de los endpoints existentes (Fases 1-4) y las brechas que
`02-architecture/frontend-plan/00-backend-analysis.md` identificó como necesarias para la
Fase 3. Ver ADR 0006 sobre por qué este contrato es REST y no tRPC.

> **La forma ejecutable de este contrato son los esquemas zod de `src/lib/api/schemas/`** con que el cliente parsea cada
> respuesta (ADR 0073). Las pruebas validan contra ellos cada respuesta de los tests de rutas y de los E2E, así que un
> cambio de forma se cambia aquí, en el handler y en el esquema a la vez (`docs/06-operations/contract-testing.md`).

> **La API sigue recibiendo el UUID interno, no el segmento `slug-id`** (ADR 0022). Las direcciones
> públicas de página (`/{locale}/artist|album|song/...`, listas y reseñas) usan `<slug>-<id>` con
> el id en base58; ningún endpoint de `/api/**` acepta esa forma: `artist/[id]`,
> `release-group/[id]`, `recording/[id]`, `me/lists/[listId]`, etc. esperan el UUID, y los
> clientes lo obtienen decodificando el segmento público con `parseCatalogSegment`.

> **Paginación por número de página:** `page` va de 1 a **1000** (`MAX_PAGE`, `src/lib/api/pagination.ts`) en todos los
> listados que la aceptan; un valor mayor responde `400 { code: "VALIDATION_ERROR" }`, porque obligaría a la base a saltar
> millones de filas. En las páginas (`?page=` / `?pagina=`), un valor fuera de rango se trata como la página 1. Las listas
> de actividad (feed, "Recientes", rastro propio) paginan por cursor y no tienen `page`.

## `GET /api/catalog/search?type=<tipo>&q=<texto>` — ✅ Existe

Búsqueda del catálogo **por tipo** (openspec `redesign-scoped-search`): cada solicitud busca un
solo tipo, con su propio presupuesto de MusicBrainz, combinando la base local (índices trigram,
migraciones `0050`/`0051`) y la búsqueda en vivo. **No ingiere** discografía, tracklist ni
carátula: la ingesta pesada ocurre al abrir un resultado. Cada candidato de MusicBrainz aún no
visto se persiste como stub (una operación por tipo) para que todo resultado tenga `id` local;
un artista sin `type` en MusicBrainz se guarda como `unknown` (nunca `various`).

> **BREAKING** respecto del contrato anterior (`?q=` sin tipo, `results` mezclados y
> `songContext` opcional): ya no existen la mezcla de tipos, `subtitle` ni `songContext`.

**Caché HTTP:** `private, max-age=30` (como las sugerencias: privada porque los álbumes llevan la nota
de quien busca). Una respuesta con `remoteFailed: true` es parcial y sale `no-store`.

**Query params:**

| Param | Tipos | Descripción |
|---|---|---|
| `q` | todos | Nombre o título. Opcional si hay al menos otro criterio del tipo (openspec `redesign-advanced-search`); sin `q` ni criterios → 400. |
| `type` | — | Requerido: `artist`, `album` o `song` (Usuarios usa `/api/users` y `/api/search/suggest`). Otro valor → 400. |
| `offset` | todos | Página siguiente de MusicBrainz (lo local solo acompaña a la primera). |
| `artistType` | `artist` | `group`, `solo` u `other` (openspec `split-person-search-types`). `group` y `solo` filtran lo local y la consulta remota (`type:group` / `type:person`); con `solo` se descartan además las personas con la discografía explorada y ningún disco como principal, y en modo solo catálogo se exige algún disco propio. `other` (integrantes, producción, músicos de sesión) es **solo catálogo**: sin `role`, personas sin discos propios con alguna pertenencia o crédito de personal. El valor anterior `person` se lee como `solo`, o como `other` si trae `role=member\|producer\|musician`. |
| `exact` | todos | `1`: `q` coincide exactamente (nombre normalizado). En MusicBrainz, frase en su campo (`artist:`, `releasegroup:`, `recording:`) y se reaplica la igualdad. Sin `q`, se ignora. |
| `category` | `album`, `song` | Repetible: `studio`, `single_ep`, `compilation`, `live_other` (en Canciones, de los álbumes donde aparece). Varias → `OR` de sus cláusulas. |
| `decade` | `album` | Primer año de la década (`1970`) → `firstreleasedate:[1970 TO 1979-12-31]`. |
| `country` | `artist` | Repetible (hasta 10): ISO 3166-1 alfa-2 (se pasa a mayúsculas) → `artist.country IN (…)` / `country:(AR OR CL)` (openspec `add-advanced-search-phase1`). |
| `area` | `artist` | Ciudad o región de nacimiento o formación → `artist.begin_area_name` por palabras completas / `beginarea:"…"` sin acentos. |
| `beginFrom`, `beginTo` | `artist` | Años (1000–2100) del inicio de actividad (nacimiento o formación) → año de `artist.life_begin` / `begin:[1980 TO 1989-12-31]`. |
| `ended` | `artist` | `1` ya no en actividad, `0` en actividad → `artist.life_ended` / `ended:true\|false`. |
| `yearFrom`, `yearTo` | `album` | Años (1900–2100) del primer lanzamiento. Con un rango, `decade` se ignora. |
| `artist` | `album`, `song` | Texto (1–200). Álbumes: artista principal acreditado, como palabras completas (`artist:"…"`). Canciones: fija la interpretación (el `q` entero es el título) sin búsqueda de artistas. |
| `artistExact` | `album`, `song` | `1`: algún artista principal se llama exactamente así. Sin `artist`, se ignora. |
| `album`, `albumExact` | `song` | Título de un álbum donde aparece (`release:"…"`), por palabras completas o exacto. |
| `durMin`, `durMax` | `song` | Segundos (0–7200) o `m:ss` → `recording.duration_sec` / `dur:[ms TO ms]`, sobre cada grabación. |
| `activeFrom`, `activeTo` | `artist` | **Solo catálogo.** Años (1900–2100) de actividad: el período del primer al último disco propio (hasta hoy si `life_ended` no es verdadero) se solapa con el rango; solo artistas con la discografía explorada (openspec `add-catalog-search-fields`). |
| `role` | `artist` | **Solo catálogo**, solo con `artistType=other` (sin él se ignora): `member` (pertenencia a una banda), `producer` (personal de producción, ingeniería, mezcla, grabación, programación o arreglos), `musician` (instrumento o voz en discos donde no es principal). Con un rol entran también personas con discos propios. `own` ya no existe (es `artistType=solo`). Con `other`, `activeFrom`/`activeTo` se ignoran. |
| `genre` | `artist`, `album` | **Solo catálogo.** Slug de un género visible de la taxonomía propia, con sus subgéneros. Álbumes: género efectivo (votos, semillas y herencia); Artistas: semilla del artista o algún disco propio con el género. Un slug desconocido se ignora. |
| `award`, `awardWon` | `artist`, `album` | **Solo catálogo.** `any` o el slug de un premio o salón de la fama cargado; `awardWon=1`, solo ganados (el salón de la fama cuenta como ganado). Álbumes: nominación del álbum o de una grabación anclada en él; Artistas: la del artista o de sus discos o grabaciones como principal. |
| `artistCountry` | `album` | **Solo catálogo.** Repetible (hasta 10): país de algún artista principal acreditado. |
| `source` | `artist`, `album` | Fuente externa (openspec `add-mb-search-index-phase2`). `musicbrainz`: preguntar ahí aunque el índice local pueda responder. `index`: seguir una lista que empezó en el índice; si el índice falla con `offset` > 0 → 502, sin mezclar fuentes. Otro valor se ignora. |
| `purpose` | `song` | `pick`: modo de elección para los buscadores que eligen un objetivo (diálogo "Añadir", openspec `speed-up-quick-actions-search`). Ver abajo. Otro valor se ignora. |

Los criterios inválidos, vacíos o de otro tipo se ignoran (sin `400`); un rango invertido se
intercambia. En los tres tipos la respuesta trae `total` y `nextOffset` (Artistas los suma desde
`redesign-advanced-search`). Las cláusulas de MusicBrainz para categoría, década y años son una aproximación: el
filtro exacto se reaplica sobre la categoría mapeada y el año conocido. Una fila sin el dato que
pide un filtro no coincide. `nextOffset` corresponde a la consulta filtrada.

**Fuente externa** (openspec `add-mb-search-index-phase2`, ADR 0106): con `MB_INDEX_DATABASE_URL` configurada, Artistas y Álbumes con
texto y sin más criterios que `artistType`, `category` o `decade` responden con el índice local, sin solicitudes a MusicBrainz. Con otros
criterios, «Artista - Título», un nombre que el índice no tiene o un fallo suyo, responde MusicBrainz. La respuesta trae:

- `source`: `index` o `musicbrainz`. «Cargar más» debe devolverlo. Ausente en el modo solo catálogo, si MusicBrainz falló o si solo hay
  nombres parecidos.
- `totalCapped`: `true` si hay más coincidencias que `total` (el índice corta en unos cientos). Se muestra como «más de».
- `exactNames` (solo Artistas, solo del índice): cuántos artistas se llaman exactamente así, aunque no quepan en la página.

**Modo solo catálogo** (openspec `add-catalog-search-fields`): con algún campo marcado "solo catálogo" que resulte
válido, Artistas y Álbumes se resuelven solo con la base propia, sin solicitudes a MusicBrainz ni stubs nuevos: todos
los criterios en SQL, orden estable, páginas de 25 por `offset`, `total` exacto y `catalogOnly: true` en la respuesta
(`false` en el modo habitual). Estos campos bastan por sí solos para buscar sin `q`. Cada resultado de Artistas puede
traer `memberOf` (`{ id, name, more }`, en los dos modos) y, con un filtro de actividad, `activeFrom`/`activeTo`
(`activeTo: null` = sigue en actividad); cada álbum, con un filtro de género o de país del artista, `genre`
(`{ slug, name, nameEs }`) y `artistCountry`.

**200 OK — `type=artist`**

```json
{
  "type": "artist",
  "remoteFailed": false,
  "results": [
    {
      "kind": "artist",
      "id": "uuid",
      "mbid": "uuid | null",
      "name": "string",
      "disambiguation": "string | null",
      "artistType": "person | group | various | unknown",
      "country": "string | null",
      "cached": "boolean",
      "exact": "boolean"
    }
  ]
}
```

Orden: exacta → palabra completa → prefijo → resto (normalizado sin mayúsculas, acentos ni
puntuación); dentro de cada nivel, actividad en la plataforma → discografía cacheada → resto de
locales → solo MusicBrainz (por score). `exact` alimenta la redirección de `/search`: si hay
**exactamente un** `exact` y `remoteFailed` es falso, la página abre el perfil directamente.
Presupuesto: **1** solicitud a MusicBrainz.

**200 OK — `type=album`**

```json
{
  "type": "album",
  "remoteFailed": false,
  "total": "int | null",
  "nextOffset": "int | null",
  "refine": { "total": "int", "artists": ["string"] },
  "results": [
    {
      "kind": "release-group",
      "id": "uuid",
      "mbid": "uuid | null",
      "title": "string",
      "artistName": "string | null",
      "category": "studio | single_ep | compilation | live_other",
      "year": "int | null",
      "cached": "boolean",
      "coverThumbUrl": "string | null",
      "coverResolved": "boolean"
    }
  ]
}
```

`coverThumbUrl`/`coverResolved` (mismo criterio que la discografía, `isCoverResolved`): con `coverResolved: true` el
cliente pinta la carátula en la carga inicial (o la silueta si `coverThumbUrl` es `null`: sin carátula o retirada) y no
pide `GET /api/catalog/release-group/:id/cover` por fila; solo los no resueltos la piden al hacerse visibles.

Orden por **cobertura de términos** (las palabras pueden repartirse entre título y artista, en
cualquier orden): (1) un artista acreditado ocupa un extremo de la consulta y el resto es el
título, o la consulta completa es el nombre de un artista acreditado («pink floyd» → su
discografía); (2) título igual a la consulta, sin contar un artículo inicial («dark side of the
moon» = «The Dark Side of the Moon»); (3) todas las palabras cubiertas; (4) parcial. Luego
actividad → notoriedad (nº de ediciones que MusicBrainz informa del álbum; openspec
`improve-album-search-ranking`) → cacheado → local → MusicBrainz. Si la consulta completa es un
artista local, sus discos locales (estudio primero) se suman a los candidatos. Con separador explícito `Artista - Título` se usan
campos (`releasegroup:"…" AND artist:"…"`), probando el orden inverso si el primero no trae nada.
`refine` (o `null`): consulta genérica — primera página, más de 50 coincidencias y ningún
resultado de nivel 1 — con hasta 5 artistas frecuentes para acotar. `total` y `nextOffset` son
`null` si la pata remota falló. Presupuesto: **1** solicitud por página (2 solo con separador y
el primer orden vacío).

**200 OK — `type=song`**

```json
{
  "type": "song",
  "remoteFailed": false,
  "total": "int | null",
  "nextOffset": "int | null",
  "interpretation": { "song": "string", "artistName": "string | null" },
  "alternatives": [{ "song": "string", "artistName": "string | null", "query": "string" }],
  "refine": { "total": "int", "artists": ["string"] },
  "results": [
    {
      "kind": "song",
      "key": "string",
      "title": "string",
      "artistName": "string | null",
      "recordingId": "uuid | null",
      "mbid": "uuid | null",
      "albums": [
        {
          "id": "uuid",
          "mbid": "uuid | null",
          "title": "string",
          "category": "studio | single_ep | compilation | live_other",
          "year": "int | null",
          "coverThumbUrl": "string | null",
          "coverResolved": "boolean"
        }
      ],
      "query": "string"
    }
  ]
}
```

- **Interpretación**: el artista solo se reconoce si su nombre ocupa el **inicio o el final** de
  la consulta (en límite de palabra) y deja una canción de ≥2 caracteres; los candidatos (locales
  por `search_key` + una búsqueda de artistas en MusicBrainz) se ordenan por actividad y score,
  nunca por longitud. Se prueba la mejor interpretación y, si no produce una canción relevante, la
  consulta completa como título; con separador explícito, los dos órdenes. Nunca más de dos
  búsquedas de recordings. `interpretation` es `null` si no se usó artista; `alternatives` ofrece
  como mucho una lectura no probada y plausible (score ≥ 80 o con actividad), ya reescrita con
  separador explícito en `query`.
- Con artista, la búsqueda de recordings se acota a sus release-groups propios
  (`"<canción>" AND (rgid:… OR rgid:…)`, estudio primero, tope 120; sale de créditos locales o de
  un browse de discografía): el texto libre y `artist:"nombre"` no son fiables (bootlegs, bandas
  de cover, grabaciones canónicas sin artist-credit como el *Stairway to Heaven* de estudio). Sin
  rgids degrada a `recording:"…" AND artist:"…"`. Filtro de relevancia: contención mutua por
  palabras completas entre título y canción, ≤2 tokens extra en el título.
- Sin artista (consulta completa como título, libre o exacta), la búsqueda de recordings lleva un
  **desempate por difusión** (openspec `rank-canonical-song-version`): `(T) OR ((T) AND
  (format:(CD OR vinyl OR cassette) OR country:(US OR GB OR JP OR DE OR FR OR XE)))`. Coincide con
  lo mismo que `T` (`total` y paginación no cambian) y solo reordena los empates a score 100: sin él,
  `blinding lights` traía solo covers y la grabación de The Weeknd no estaba en la página.
- Orden de los grupos: nivel de cobertura → actividad → artista explorado → **notoriedad** (ediciones
  de la grabación más editada del grupo en la respuesta, o sus apariciones locales si son más) →
  cacheado → orden de MusicBrainz. Igual en `purpose=pick`.
- `results` son grupos **(título base, artista principal)**: las versiones (`(live)`,
  `[demo]`, ` - Live at …`) cuentan como la misma canción, pero nunca se mezclan artistas. Solo
  el primer grupo se expande: se leen las ediciones de sus primeras **4** grabaciones, que la
  búsqueda de recordings ya trae con el release-group embebido (todas, sin la página de 100 de un
  browse; openspec `speed-up-search`), se unen con las apariciones locales (tracklists ya
  ingeridas) y se ingiere su grabación identidad (la de más ediciones; `recordingId` solo en ese
  grupo). `albums` va
  deduplicado por `release_group` (año mínimo entre fuentes), ordenado por categoría → año →
  título, máximo **12**. La carátula de todos los álbumes de la respuesta se lee en **una** consulta al final (mismo
  `coverThumbUrl`/`coverResolved` que `type=album`). Los demás grupos llegan con `albums: []` y `query` =
  `"<artista> - <título>"` para abrirlos como primer grupo.
- El grupo resuelto (`recordingId` no nulo) ofrece un enlace directo a `/song/<id>` («Ver canción»)
  además de listar sus álbumes; los grupos no expandidos (`recordingId: null`) siguen abriéndose
  con `query` como primer grupo. No cambia el shape de la respuesta.
- Presupuesto: 1 búsqueda de artistas + por interpretación ≤1 browse de discografía (0 con
  créditos locales) y 1 búsqueda de recordings (≤2 en total); ningún browse de apariciones
  (`/release?recording=`). Todo comparte la caché TTL de búsquedas (10 min) salvo el browse de
  discografía. La resolución
  persiste `recording`, sus créditos y stubs de `release_group`; **nunca** `release` ni `track`
  (capacidad `catalog-recording-ingestion`).
- **`purpose=pick`** (modo de elección): misma interpretación, filtro de relevancia, agrupación y
  orden, pero **sin apariciones**. Devuelve como máximo **10** grupos y **todos** traen
  `recordingId` y `mbid`: la grabación local con más apariciones o, si no hay, la primera remota del
  grupo sin `disambiguation` (la primera si todas la tienen), registrada con sus créditos a partir de
  la propia búsqueda de recordings. `nextOffset: null`. `albums`: en un grupo con grabación local, las apariciones que el
  catálogo ya conoce (ya cargadas: sin solicitudes ni escrituras; dan el «de <álbum> · <año>» de la bienvenida, cambio
  `redesign-welcome-phase3`). Un grupo sin apariciones conocidas toma el contexto de las ediciones que ya trae la
  búsqueda de recordings (cambio `add-pick-song-release-context`): el release-group en el orden de las apariciones
  (estudio primero, luego el año más antiguo); si ya está en el catálogo va en `albums` (con carátula), y si no el grupo
  trae `releaseContext: { title, year }` (solo texto, sin enlace) con `albums: []`. Una sola consulta local por `mbid`
  para todos los grupos; ni solicitudes a MusicBrainz ni escrituras. `releaseContext` solo existe en este modo.
  Presupuesto: ≤4 solicitudes (artistas, ≤1 browse de discografía, ≤2 búsquedas de recordings).

**Cancelación** (openspec `speed-up-quick-actions-search`): si quien pidió la búsqueda la abandona
(conexión abortada), las solicitudes a MusicBrainz de esa búsqueda que aún esperan turno en la cola
de rate limit se descartan y la búsqueda no escribe stubs ni grabaciones; una solicitud ya emitida
termina. Una solicitud compartida por búsquedas idénticas (misma clave de la caché TTL) solo se
descarta cuando todas la abandonan, y un descarte no queda en caché. La respuesta de una búsqueda
abandonada es `499` sin cuerpo (nadie la lee) y no se registra como error.

**Errores:** **400** `VALIDATION_ERROR` si falta `q`, llega vacío o `type` no es
`artist | album | song`. Sin coincidencias es **200** con `results: []`, nunca 404. Si
MusicBrainz falla y hay coincidencias locales, **200** con `remoteFailed: true` (la página lo
avisa y ofrece reintentar); sin coincidencias locales, **502** `INTERNAL_ERROR`.

**Filas (openspec: `refine-search-results-phase3`).** Cada artista suma `photoUrl` (Commons, `null` si no hay o fue
retirada), `beginYear`, `endYear` (solo si terminó) y `discCount` (discos principales en el catálogo; `null` si la
discografía no se exploró). Cada álbum suma `community: { average, count }` (`average` es `null` con menos de 5
valoraciones) y, con sesión, `yourStars` (`null` si no lo valoró).

**Carátula de respaldo (openspec: `add-artist-portrait-fallback`).** Un artista sin foto (o con la foto retirada) suma
`coverUrl`: la miniatura (≤250 px) del disco que lo representa (el mejor valorado o el más antiguo con año de Principal; si no
hay carátula, la primera sección con carátula entre Sencillos, En vivo, Recopilatorios y Otros; nunca Apariciones); `null`
con foto o sin ninguna carátula. No es una foto: `photoUrl` sigue siendo solo la de Commons y se pinta como carátula,
nunca ampliada. Lo mismo en los artistas seguidos de `/me/artists` (`FollowedArtistSchema`, sin ruta de API propia: la
página los lee del servicio) y en «Prueba con» de la portada de `/search`.

Desde `refine-advanced-search-phase3`, cada artista suma `beginArea` (ciudad o región donde nació o se formó; `null` si
no se conoce) y, si aún no tiene ficha local, `beginYear`, `endYear` y `beginArea` salen de lo que trae la búsqueda de
MusicBrainz. Cada canción suma `durationSec` (segundos de su grabación principal; `null` si no se conoce).

## `GET /api/search/suggest?type=<tipo>&q=<texto>` — ✅ Existe

Sugerencias del buscador mientras se escribe (openspec `redesign-scoped-search`, capacidad
`search-typeahead`). **Solo lecturas locales: nunca sale a MusicBrainz ni persiste nada.**
`type`: `artist | album | song | user` (otro valor → 400 `VALIDATION_ERROR`). Menos de 2
caracteres tras normalizar → `{ "suggestions": [] }`. Máximo 6. `Cache-Control: private,
max-age=30`.

`category` (opcional, solo con `type=album`): `studio | single_ep | compilation | live_other`; limita las
sugerencias a esa categoría (la bienvenida pide solo álbumes de estudio, cambio `redesign-welcome-phase1`). Con otro
valor o con otro `type` → 400 `VALIDATION_ERROR`. Cada sugerencia de álbum informa su `category`.

**200 OK**

```json
{
  "suggestions": [
    { "kind": "artist", "id": "uuid", "name": "string", "artistType": "person | group | various | unknown", "disambiguation": "string | null" },
    { "kind": "album", "id": "uuid", "title": "string", "artistName": "string | null", "year": "int | null", "category": "studio | single_ep | compilation | live_other", "bridge": "boolean", "coverThumbUrl": "string | null", "coverResolved": "boolean" },
    { "kind": "song", "id": "uuid", "title": "string", "artistName": "string | null" },
    { "kind": "user", "id": "uuid", "username": "string", "displayName": "string | null", "avatarUrl": "string | null" }
  ]
}
```

Orden: exacta → palabra completa → prefijo → resto; a igualdad, actividad en la plataforma y
contenido cacheado. En `artist`, si un artista local ocupa un extremo de la consulta y el resto
es el **prefijo** del título de uno de sus álbumes, ese álbum llega primero con `bridge: true`
(puente artista + título: `dokken back for` → *Back for the Attack*). `user` aplica las mismas
reglas que `/api/users` (solo cuentas activas). `album` trae `coverThumbUrl`/`coverResolved` con el mismo criterio que
`/api/catalog/search?type=album`: con `coverResolved: true`, quien lo muestra (los selectores del onboarding) pinta la
carátula sin pedir `GET /api/catalog/release-group/:id/cover` por fila.

`song` (openspec `improve-song-suggestions`) tiene su propio orden:

- **Una sugerencia por canción**: las grabaciones se agrupan por título base (sin "(live)",
  "[demo]", " - Live at …") y artista principal; `id` es la grabación del grupo que aparece en más
  álbumes (la versión canónica).
- **Puente artista + canción**: si un artista local ocupa un extremo de la consulta y el resto
  tiene 2+ caracteres, sus canciones cuyo título empieza por el resto van primero
  (`metallica one` → «One — Metallica»).
- Después, las que **cubren** la consulta (cada palabra está en el título o el artista; la última
  como prefijo) y al final las coincidencias difusas, que solo rellenan, ordenadas por cuántas
  palabras cubren.
- Dentro de cada bloque: nivel de coincidencia del título base → actividad en la plataforma →
  álbumes en que aparece → seguidores del artista → discografía explorada → similitud. Ninguna
  cifra se expone en la respuesta.
- Candidatos: 80 con 3+ caracteres, 40 con 2. Las señales salen de consultas en lote, nunca una
  por candidato.

**Con exactamente 2 caracteres** tras normalizar (openspec `speed-up-short-suggestions`, ADR 0031),
`artist`, `album` y `song` no usan la coincidencia tolerante: sugieren nombres con **una palabra que
empieza** por esos caracteres (sobre la columna guardada `search_text`, migración `0067`), así que
`on` sugiere «One» y «Ramble On» pero no «Mono». Los 40 candidatos se eligen por: nombre que empieza
por los caracteres → artista con discografía explorada / álbum ya abierto (`editions_synced_at`) /
canción que aparece en más pistas → nombre más corto; sobre ellos se aplica el orden de cada tipo (en
`song`, palabra completa y prefijo cuentan como el mismo nivel). `user` no cambia. Misma forma de
respuesta.

## `GET /api/catalog/release-group/[id]` — ✅ Existe

Trae (o ingiere bajo demanda) el tracklist de la **edición representativa** de un álbum ya
conocido por su `id` propio (no `mbid`). La edición representativa se elige de forma
determinista con `pickRepresentativeRelease` (openspec: `album-edition-selection`), no
"la primera oficial".

**200 OK**

```json
{
  "releaseGroup": {
    "id": "uuid",
    "mbid": "uuid | null",
    "title": "string",
    "category": "studio | single_ep | compilation | live_other",
    "firstReleaseDate": "YYYY-MM-DD | null",
    "firstReleaseYear": "int | null",
    "createdAt": "ISO-8601",
    "coverThumbUrl": "string | null",
    "coverResolved": true
  },
  "release": {
    "id": "uuid",
    "mbid": "uuid | null",
    "releaseGroupId": "uuid",
    "editionLabel": "string",
    "releaseDate": "YYYY-MM-DD | null",
    "coverThumbUrl": "string | null"
  },
  "cover": "string | null",
  "tracks": [
    {
      "recordingId": "uuid",
      "position": "int",
      "discNumber": "int",
      "title": "string",
      "durationSec": "int | null",
      "credits": [
        {
          "artistId": "uuid",
          "name": "string",
          "role": "primary | featured",
          "joinPhrase": "string | null"
        }
      ]
    }
  ]
}
```

**404** si el `id` no corresponde a ningún `release_group`, o si MusicBrainz no tiene
ninguna edición ingerible para ese álbum.

**Nota:** `cover` es la **URL servible** de la carátula del release-group: la del storage propio
si está espejada o la de Cover Art Archive (`front-250`, siempre baja resolución, ver
`03-data/data-licensing.md`) en otro caso, y se cachea en `release_group.cover_thumb_url`
(migración `0047`; `release.cover_thumb_url` sigue deprecada como fallback legado). Vale `null`
cuando el álbum no tiene carátula o fue retirada. En el render SSR del detalle se verifica la
existencia con un `HEAD` y, si hay carátula y el espejo está habilitado, la descarga + espejo se
difieren con `after()` (openspec: `mirror-cover-art`). Nunca construir esta URL a mano en el
frontend.

**Créditos por canción:** cada elemento de `tracks` incluye `credits: [{ artistId, name, role, joinPhrase }]`, ordenado por posición. Se arma con un `JOIN` de `credit` + `artist` sobre los `recordingId` de todo el tracklist en una sola query (no una query por canción).

**Obra vs edición (openspec: `canonicalize-release-group`):** `releaseGroup` es la obra —lleva
`category` (tipo de obra) y la fecha de lanzamiento **canónica** del álbum (`firstReleaseDate` con
precisión diaria, `firstReleaseYear` con cualquier año conocido, misma tolerancia que
`release_date`). `release.releaseDate` es la fecha de **esa edición** y puede diferir (una reedición
de 2015 de un disco de 1994). El frontend muestra `releaseGroup.firstReleaseYear` como año del álbum.
`release.editionLabel` ya no es siempre `"original"`: se deriva de la edición elegida
(`disambiguation` → sufijo de título → `"standard"`).

## `GET /api/catalog/release-group/[id]/cover` — ✅ Existe

Trae (o resuelve bajo demanda) únicamente la carátula miniatura de un álbum ya conocido por su
`id` propio. **No ingesta el tracklist** ni consulta MusicBrainz. Es lo que consume
`LazyCoverImage` en la grilla del perfil de artista para los `releaseGroup` no resueltos, de modo
que cargar las carátulas de un artista frío no se bloquea detrás de la ingesta de cada tracklist
(0 llamadas a MusicBrainz por álbum).

Con el espejo habilitado, la resolución hace un `GET` a Cover Art Archive a nivel de release-group
(`front-250`, sigue las redirecciones, ver `03-data/data-licensing.md`), convierte a WebP ≤250 px,
la sube al storage propio y devuelve su URL; sin el espejo, guarda y devuelve la URL de CAA. Un
`404` confirma la ausencia y se recuerda por la ventana de reintento de negativos (7 días); un
error transitorio no escribe nada. Nunca construir esta URL a mano en el frontend.

Resoluciones simultáneas del mismo álbum comparten una sola (request coalescing, `singleFlight` por id):
varios visitantes a la vez hacen una descarga y una escritura, no una cada uno.

**Caché HTTP** (`src/lib/http/cache-control.ts`): con carátula, `public, max-age=3600,
stale-while-revalidate=86400`; carátula retirada, `public, max-age=3600`; `cover: null` por ausencia
o fallo pasajero, `no-store` (se reintenta en la próxima visita).

**200 OK**

```json
{
  "cover": "string | null"
}
```

**404** con `code: ALBUM_NOT_FOUND` si el `id` no corresponde a ningún `release_group`.

## `GET /api/catalog/release-group/[id]/editions/[editionId]/extra-tracks` — ✅ Existe

Cambio `enrich-album-editions-and-credits`. Pistas que una edición agrega a la lista de la
edición representativa del álbum — la sección desplegable "Pistas adicionales" de la
pestaña Canciones. Público (catálogo).

- `editionId` es el id propio de `release_edition` (UUID), no el MBID.
- La primera vez ingiere la tracklist de la edición como `release` **no representativa**
  (una request a MusicBrainz); las siguientes se sirven desde la base.
- Una pista es adicional si su grabación no está en la lista principal y su título
  normalizado (minúsculas, sin acentos, sin marcas de remasterización) tampoco coincide.
  "Money (Live)" es adicional; "Money - 2011 Remaster" no.

**Respuesta `200`:**

```json
{
  "tracks": [
    {
      "recordingId": "uuid", "discNumber": 2, "position": 1, "title": "Money (Live)", "durationSec": 400,
      "versionAttributes": ["live"],
      "versionOf": { "recordingId": "uuid", "title": "Money" }
    }
  ]
}
```

`versionAttributes` son los atributos del vínculo grabación → obra (`live`, `cover`,
`instrumental`, `medley`, `partial`…) tal como vienen de MusicBrainz, vacío si la grabación no
tiene obra; `versionOf` es la grabación original de la obra cuando la pista es en vivo o cover
de otra (`null` si no). **BREAKING** (cambio `redesign-song-page`, 2026-09): reemplazan a
`variantType`, que salía de una columna retirada que nunca se completó.

**Errores:** `400 VALIDATION_ERROR` (algún id no es UUID), `404 EDITION_NOT_FOUND` (la edición
no existe o es de otro álbum), `422 EDITION_IS_BOX` (la edición es una caja: no se ingiere; la
interfaz enlaza a MusicBrainz).

## `GET /api/genres/search?q=` (cambio `show-genres`)

Búsqueda **pública** (sin sesión) de géneros de estilo por nombre en español o inglés, sin distinguir mayúsculas ni
tildes (`search_normalize`). `q` de 1 a 60 caracteres; sin `q` devuelve los 12 géneros más usados. Orden: coincidencia
exacta, prefijo, resto; dentro, por uso y nombre; máximo 20. Nunca devuelve descriptores ni ocultos.
**200 OK:** `{ genres: [{ id, slug, name, nameEs }] }` (`id` aditivo de `add-list-themes-phase1`, para el "sobre" de una lista; `name` de MusicBrainz, `nameEs` de Wikidata o `null`; el cliente
elige según el idioma). **400 `VALIDATION_ERROR`** con más de 60 caracteres. Lo usa el selector de "Géneros que me
mueven" y el "sobre" del formulario de lista.

## `GET /api/catalog/release-group/{id}/genre-votes` (cambio `add-genre-votes`)

Géneros de estilo del álbum con su puntaje, ordenados (el primero es el principal). **Público**; con sesión suma
el voto propio y si puede votar. Nunca en caché (`Cache-Control: no-store`).
**200 OK:** `{ genres: [{ slug, name, nameEs, inherited, score, rank: "primary" | "secondary" | "other", up, down,
mine }], showCounts, canVote, reason }`. `up`/`down` (votos a favor y en contra) solo llegan con
`showCounts: true` (al menos 5 votantes distintos); si no, `null`. `mine` es `1`, `-1` o `null` y siempre `null`
sin sesión: nunca se expone el voto de otra persona. `canVote` es `false` con `reason` `signed_out`, `deactivated`,
`suspended` o `no_interaction`. Los géneros que la persona votó pero que ya no son del álbum (p. ej. un −1 a una
semilla) se incluyen con `score: 0` para que pueda retirar el voto. **400 `VALIDATION_ERROR`** (`id` no es UUID).

## `PUT` / `DELETE /api/me/release-groups/{id}/genre-votes/{slug}` (cambio `add-genre-votes`)

Voto propio sobre un género del álbum. `PUT` con `{ "value": 1 | -1 }` crea o cambia el voto; votar un género que el
álbum no tiene lo **propone**. `DELETE` lo retira (idempotente). Ambos responden **200** con el mismo cuerpo que el
`GET` de arriba, actualizado.
**Errores:** `401 AUTH_REQUIRED`; `400 VALIDATION_ERROR` (cuerpo inválido, slug con formato inválido, descriptor u
oculto, o más de 8 géneros votados en el álbum); `403 GENRE_VOTE_NO_INTERACTION` (sin valoración, diario ni colección
del álbum), `403 SOCIAL_SUSPENSION_ACTIVE` (suspensión social vigente), `403 PERMISSION_DENIED` (cuenta desactivada);
`404 ALBUM_NOT_FOUND`, `404 GENRE_NOT_FOUND`. El `DELETE` no exige interacción ni ausencia de suspensión.

## Página de género `/genre/<slug>` (cambio `show-genres`)

**No expone endpoint de lectura:** es un Server Component con cabecera y pestañas por `?tab=` (`subgenres`, `albums`,
`artists`, `lists`; el Resumen no lleva parámetro) que llama a los servicios de `src/services/genres/` y a `listAlbumsFiltered`
(`q`, `tipo`, `decada`, `sub`, `solo`, `orden`, `vista` y `?page=`, todo server-side; un valor inválido cae al
predeterminado). Ver `docs/05-features/genres.md`. El slug es el guardado en la taxonomía (ADR 0023); mayúsculas → `308` al canónico en
minúsculas; inexistente o que no es un estilo visible → `404`.

## Descubrimiento `/explore` (cambio `add-album-discovery`)

**La portada y sus listados no usan endpoints**, salvo el cambio de cruce en el sitio (abajo). La superficie `/[locale]/explore` y sus listados filtrados
(`?decada=` con `?anio=` y `?genero=` o `?familia=` opcionales, o `?familia=` / `?genero=` / `?page=`) se resuelven en Server Components llamando directo a
`src/services/discovery/discovery.ts`. Desde `add-genre-taxonomy`, `?familia=<clave>` lista los álbumes
con algún género efectivo de esa familia y `?genero=<slug>` los de ese género **o un subgénero**
(prioridad `decada` > `familia` > `genero`; `anio` y `genero` refinan la década (`?decada=1980&genero=hard-rock`; `anio` se ignora si no es de ella), y también `familia` (`?decada=1970&familia=rock`; con las dos manda `genero`, y una familia desconocida se ignora); una clave o un slug desconocido muestra el estado vacío). La paginación de los listados filtrados es
server-side (anterior / siguiente por `?page=`), sin fetch de cliente. Ver
`docs/05-features/explore.md`.

### `GET /api/explore/cross` — ✅ Existe

Discos de un cruce de género y década de la portada (cambio `redesign-explore-cross-phase1`, ADR 0102). Pública: no lee la sesión ni sale a
MusicBrainz.

**Query:** `sound` (obligatorio), una de las 15 familias de sonido (`rock`, `hip-hop`…); `decade` (opcional), una década válida (`1970`). Sin
`decade` son los discos de todas las épocas.

**200 OK:** `{ albums: (ReleaseGroup & { artistName: string | null })[] }`, hasta cinco, en orden. Un cruce válido sin discos devuelve `[]`.

**Errores:** `400 VALIDATION_ERROR` (familia ausente, desconocida o que no es de sonido; década inválida).

## `GET /api/catalog/artist/[id]/journey-albums` — ✅ Existe

Discos con crédito principal del artista (`creditRole = "primary"`, sin los fuera de la discografía) en
el formato `ReleaseGroup`, para el modal "Completar discografía" de la página de artista (openspec:
`refine-artist-page-phase1`). Antes viajaban en cada visita con sesión; ahora se piden al abrir el
modal. Datos de catálogo públicos: no exige sesión. Lee la discografía guardada: nunca consulta
MusicBrainz ni enriquece stubs.

**200 OK:** `{ albums: ReleaseGroup[] }`.

**404** `ARTIST_NOT_FOUND`: id que no es UUID o artista inexistente.

## `GET /api/catalog/artist/[id]` — ✅ Existe

Perfil de artista navegable directo por `id` propio. Si el artista es un stub
(`type='unknown'`), se enriquece contra MusicBrainz por id antes de responder — mismo
patrón que `findOrIngestArtist` aplica a stubs encontrados por nombre.

**200 OK:** `{ artist, releaseGroups, memberships }`. `artist` incluye `membershipsSyncedAt` además
de `discographySyncedAt`; `memberships` contiene `artistId`, `name`, `type`, `role`, `joinedOn` y `leftOn`.
La primera lectura sincroniza `artist-rels` antes de leer memberships; las lecturas posteriores con
`membershipsSyncedAt` ya establecido no consultan MusicBrainz. Para personas, `releaseGroups`
combina la discografía propia y la de grupos relacionados, sin duplicados por id.

**Alineación (openspec: `add-artist-lineup-data`):** `memberships` mantiene su forma, pero es un
resumen de los períodos de cada pertenencia: `role` une los instrumentos de todos los períodos y ya
no incluye las marcas `original` (fundador) ni `additional` (adicional). `artist` incluye además
`lineupSyncedAt` (`null` = la alineación nunca se guardó con períodos). La primera lectura guarda
también los períodos y los músicos de apoyo, con la misma request a MusicBrainz.

**Perfil (openspec: `enrich-artist-profile`, ADR 0021) — BREAKING:** `artist.bio` pasa a llamarse
`artist.disambiguation` (siempre fue la desambiguación de MusicBrainz, no una biografía). `artist`
suma la ficha de MusicBrainz: `country` (ISO de 2 letras), `beginAreaName`, `endAreaName`,
`lifeBegin` y `lifeEnd` (`YYYY` | `YYYY-MM` | `YYYY-MM-DD`; en una persona son nacimiento y muerte),
`lifeEnded`, `wikidataId` y `profileSyncedAt`; y la foto de Wikimedia Commons: `photoUrl`
(miniatura ≤500 px), `photoFile`, `photoAuthor`, `photoLicense`, `photoLicenseUrl`,
`photoSourceUrl` (crédito obligatorio: quien muestre `photoUrl` debe mostrar autor y licencia),
`photoBlockedAt` y `wikimediaSyncedAt`. Todos pueden ser `null`. Desde `add-artist-photo-suggestions`
suma `photoOrigin` (`wikidata` | `curated`). La primera lectura de un artista
responde sin esperar a Wikimedia: la ficha y Wikimedia se actualizan en segundo plano cuando están
pendientes o tienen más de 30 días. Los enlaces curados, la descripción y el resumen por idioma no
viajan en esta respuesta (los lee la página de artista).

**Discografía (openspec: `fix-artist-discography-ingestion`):** `releaseGroups` es la discografía
oficial completa (browse paginado de MusicBrainz sin los release-groups que solo tienen ediciones
bootleg) y **excluye** los release-groups fuera de la discografía (`discographyUnlistedAt` con
valor, siempre `null` en la respuesta). Cada release-group incluye además `primaryType: string |
null` y `secondaryTypes: string[] | null` (tipos crudos de MusicBrainz; `null` si todavía no se
sincronizaron) y `creditRole: "primary" | "featured"` (el rol del artista consultado en ese
release-group). `artist` incluye `discographyCompleteAt` (`null` si la discografía nunca se
recorrió entera). Una discografía guardada responde sin esperar a MusicBrainz; si está incompleta,
si su última verificación tiene más de 7 días o si el calendario de lanzamientos pidió
resincronizarla, se resincroniza en segundo plano después de responder. La primera lectura
de un artista trae hasta 3 páginas (300 release-groups) antes de responder y el resto en segundo
plano.

**Resincronización (openspec: `refresh-discography-on-new-releases`):** `artist` incluye además
`discographyMbTotal: number | null` (total que informó MusicBrainz en el último recorrido completo),
`discographyCheckedAt: string | null` (última verificación: recorrido completo o verificación barata)
y `discographyRefreshRequestedAt: string | null` (última solicitud del calendario de lanzamientos).
Son internos de la sincronización; ninguna pantalla los usa. Una resincronización de un artista con
más de 100 release-groups pide primero la página 1 y, si el total no cambió, no pide el resto: la
discografía de la respuesta siguiente es la misma, con los títulos y tipos de esos 100 actualizados.
Cada 30 días, o cuando el calendario detectó un disco nuevo del artista, recorre todas las páginas.

Cada `releaseGroup` de la discografía incluye además `coverThumbUrl: string | null` (la URL
servible, del storage propio o de Cover Art Archive) y `coverResolved: boolean` (la resolución ya
tiene respuesta sin consultar CAA: URL conocida, ausencia confirmada dentro de la ventana de
negativos de 7 días, o carátula retirada). `AlbumCard` renderiza la carátula en la carga inicial
cuando `coverResolved` es verdadero y solo resuelve por el endpoint cover-only los no resueltos;
un negativo vencido cuenta como no resuelto (openspec: `mirror-cover-art`).

**404** con `code: ARTIST_NOT_FOUND` si el `id` no corresponde a ningún artista.

## `GET /api/catalog/recording/[id]` — ✅ Existe

Recibe el UUID interno de una grabación y devuelve únicamente datos cacheados en la base propia.
La lectura no ingesta desde MusicBrainz ni resuelve carátulas externamente.

**400** con `code: VALIDATION_ERROR` si `id` no es un UUID. **404** con
`code: RECORDING_NOT_FOUND` si no existe la grabación.

**200 OK**

```json
{
  "recording": {
    "id": "uuid",
    "mbid": "uuid | null",
    "title": "string",
    "durationSec": "int | null"
  },
  "versionAttributes": ["live"],
  "credits": [
    {
      "artistId": "uuid",
      "name": "string",
      "role": "primary | featured",
      "joinPhrase": "string | null"
    }
  ],
  "appearances": [
    {
      "releaseId": "uuid",
      "releaseGroupId": "uuid",
      "albumTitle": "string",
      "editionLabel": "string",
      "releaseDate": "YYYY-MM-DD | null",
      "coverThumbUrl": "string | null",
      "discNumber": "int",
      "position": "int"
    }
  ],
  "containingAlbums": [
    {
      "releaseGroupId": "uuid",
      "title": "string",
      "category": "studio | single_ep | compilation | live_other",
      "coverThumbUrl": "string | null",
      "firstReleaseDate": "YYYY-MM-DD | null",
      "firstReleaseYear": "int | null"
    }
  ],
  "primaryArtist": { "id": "uuid", "name": "string" }
}
```

`containingAlbums` son los discos distintos que contienen la grabación, del más temprano al más
tardío; `primaryArtist` es el artista principal de su disco principal (o `null`).

El endpoint comparte el read-model `getRecordingDetail` con la página de canción, pero publica
solo estos campos. **BREAKING** (cambio `redesign-song-page`, 2026-09): `recording.variantType`
se reemplaza por `versionAttributes` (atributos del vínculo con la obra, ver pistas adicionales
arriba; `[]` si la grabación no tiene obra).

## Autenticación local

`POST /api/auth/register` recibe `{ username, email, password, acceptTerms, locale? }`, crea una cuenta y devuelve
`201 { user }`. `acceptTerms` es la casilla de los Términos del servicio y debe ser el booleano `true` (ADR 0061): ausente, `false`
o de otro tipo responde `VALIDATION_ERROR` (400) y no crea nada; el alta guarda la fecha, la versión (`TERMS_VERSION`) y el modo
(`checkbox`) en `app_user`. La cuenta creada con Google guarda el modo `notice` (el aviso junto al botón). Dispara en best-effort el correo de verificación de email (ver sección siguiente);
un fallo de envío no afecta el alta. `POST /api/auth/login` recibe `{ identifier, password, remember? }`, rota la
sesión actual o crea una nueva y devuelve `200 { user }`. `remember` es un booleano opcional (la
casilla "Mantener la sesión iniciada en este dispositivo"): ausente equivale a `true` y un valor no
booleano responde `VALIDATION_ERROR` (400) antes de evaluar las credenciales. Ambos aplican rate limiting y nunca
devuelven el token.

`POST` y `DELETE /api/auth/logout` eliminan la sesión actual. `DELETE /api/auth/revoke-all` requiere sesión y
elimina todas las sesiones del usuario. `GET /api/auth/me` es un contrato opcional para clientes;
los Server Components resuelven la sesión directamente, sin fetch interno.

Una cookie ausente, inválida o expirada se trata de forma indistinguible y devuelve `AUTH_REQUIRED`
en operaciones protegidas; no se revela si la sesión existió. Logout solo revoca la sesión actual.
`revoke-all` revoca todas las sesiones del usuario; no existe listado de dispositivos.

La cookie opaca `__Host-music_session` es `httpOnly`, `secure`, `sameSite=lax`, con `path=/` y sin `domain` (el prefijo `__Host-` lo exige; antes se llamaba `music_session`). Una sesión **mantenida**
(`remember` verdadero, también la del registro) dura 30 días desde su última actividad y se renueva
con el uso; su cookie lleva `maxAge` de 400 días y la validez la decide el servidor. Una sesión no
mantenida usa una cookie de sesión (sin `maxAge`) y caduca a las 24 horas de iniciada, sin
renovarse (ADR 0026). Los errores posibles están en `docs/04-api/errors.md` y `src/lib/api/error-codes.ts`.

## Recuperación de contraseña

`POST /api/auth/password/forgot` recibe `{ email, locale? }` (el `locale` se valida contra los
locales soportados, default `es`). Responde **siempre `202 { ok: true }`** para todo email bien
formado —exista o no la cuenta y sea local o solo-Google— para no permitir enumerar cuentas. Solo
cuando existe un `app_user` con `password_hash` no nulo genera un token de un solo uso (30 minutos,
guardado hasheado), invalida los tokens previos de esa cuenta y envía un correo con el link
`/<locale>/auth/reset-password?token=...`. El envío no bloquea la respuesta. Si en producción no hay
un transporte de email real configurado, responde `503 EMAIL_CONFIG_MISSING` (fail-closed). **400**
con `VALIDATION_ERROR` si el email no es válido; **429** con `RATE_LIMITED` (por IP y por email).

`POST /api/auth/password/reset` recibe `{ token, password }`. Consume el token de forma atómica, y
si es válido y no expiró actualiza la contraseña con Argon2id, elimina todos los tokens de
restablecimiento y todas las sesiones de la cuenta (sin autologin), y responde `200 { ok: true }`.
**400** con `INVALID_RESET_TOKEN` si el token no existe, expiró o ya fue usado; **400** con
`PASSWORD_REUSED` si la contraseña nueva es igual a la actual (el token no se consume, para permitir
reintentar con el mismo link); **400** con `VALIDATION_ERROR` si la contraseña no cumple la política
(`min(8).max(128)`) —en ese caso el token tampoco se consume—; **429** con `RATE_LIMITED` por IP.

## Verificación de email

`app_user.email_verified_at` registra si el email está verificado. Las cuentas preexistentes quedaron
verificadas por backfill y las altas de Google se marcan al crearse; las altas locales nuevas quedan
sin verificar. La verificación es **soft**: no bloquea login ni acciones (ADR 0015).

`POST /api/auth/email/verify` recibe `{ token }` y consume el token de un solo uso (TTL 24 h);
responde `200 { ok: true }` o `400 INVALID_VERIFICATION_TOKEN` si no existe, expiró o ya fue usado;
`400 VALIDATION_ERROR` si el body no es válido; `429 RATE_LIMITED` por IP.

`POST /api/auth/email/verify/resend` requiere sesión (`401 AUTH_REQUIRED`), recibe `{ locale? }` y
reenvía el correo al email de la cuenta autenticada: `200 { ok: true }` si lo envió, `409
EMAIL_ALREADY_VERIFIED` si ya estaba verificado, `503 EMAIL_CONFIG_MISSING` si no hay transporte de
correo configurado y `429 RATE_LIMITED` (por usuario e IP). El reenvío nunca opera sobre otra cuenta.

## Autenticación externa — Google (OAuth 2.0 + OIDC)

`GET /api/auth/google/start` recibe el query param opcional `locale` (validado contra los locales
soportados, default `es`). Genera `state`, `code_verifier`/`code_challenge` (PKCE S256) y `nonce`,
los persiste en cookies `httpOnly`, `secure`, `sameSite=lax` de corta duración (~10 min)
incluyendo el `locale`, y redirige (307) a la authorization URL de Google con scopes fijos
`openid email profile`. Acepta además `remember` (`0` | `1`): solo `0` desmarca "mantener la sesión";
cualquier otro valor o su ausencia equivale a `1`. Se guarda en el estado del flujo y el callback
usa únicamente ese valor, nunca uno recibido en su propio query.

`GET /api/auth/google/callback` recibe los query params que devuelve Google (`code`, `state` y,
en caso de cancelación o error, `error`). Valida `state` contra la cookie, intercambia el
authorization code exclusivamente en el backend (`redirect_uri` siempre el configurado en
`.env`, nunca uno de la request), y valida el ID token con `jose` (issuer, audience, firma JWKS
RS256, expiración, `nonce`). Aplica rate limiting por IP al intercambio; al superarlo redirige a la
página de error con `RATE_LIMITED`.

Resuelve la identidad por `(provider='google', provider_account_id=sub)`:

- Si existe, autentica al `app_user` asociado.
- Si no existe y el email del ID token (con `email_verified=true`) coincide con una cuenta local
  sin esa identidad vinculada, no crea nada y termina en `EMAIL_TAKEN_BY_LOCAL`.
- Si no existe, `email_verified=false` o `email_verified` ausente, no crea nada y termina en
  `OAUTH_EMAIL_NOT_VERIFIED` (se exige email verificado para dar de alta cuentas nuevas).
- Si no existe, no hay coincidencia y `email_verified=true`, crea `app_user` + `auth_identity`
  en una transacción, sin `password_hash` y con `email_verified_at` poblado. El username se deriva
  del local-part del email
  (`auth.md` sección 6): saneado a `^[a-zA-Z0-9_]+$`, 3–32 caracteres, sufijo numérico
  incremental en colisión, reintentando la derivación dentro de la misma operación ante colisiones
  por carrera.

En cualquier resultado exitoso (identidad existente o alta nueva), rota o crea la sesión
(`rotateCurrentSession`/`createSession`), setea la cookie `__Host-music_session` con los mismos
atributos que el login local, y redirige (307) a `/<locale>/search` de forma fija, usando el
`locale` persistido en las cookies del flujo — no existe un parámetro `returnTo` ni ninguna URL de
retorno controlada por el cliente.

Ante cualquier error (`state` inválido, cancelación, callback malformado, token inválido, email
no verificado, email ya tomado localmente o rate limit), el callback no devuelve JSON: redirige a
una página localizada de error (`/<locale>/auth/error?code=...`) con el `code` correspondiente como
query param, ya que el callback es una navegación del navegador y no un `fetch` del cliente. Ver
`docs/04-api/errors.md` para el catálogo completo de códigos `OAUTH_*` y su excepción de
transporte.

**Intenciones del flujo (cambio `rework-account-settings`).** `GET /api/auth/google/start` acepta
además `intent` (`login` por defecto | `link` | `reauth`; cualquier otro valor se trata como `login`).
`link` y `reauth` exigen sesión (`401 AUTH_REQUIRED` sin redirigir a Google) y guardan en las cookies
del flujo la intención y quién lo inició; el callback exige que sea la misma sesión. `link` crea la
identidad de Google para la cuenta de la sesión (por el id de Google, no por email); `reauth` exige que
la identidad sea la vinculada a esa cuenta y rota la sesión. Ambas terminan siempre en
`/<locale>/me/settings/account?google=linked|confirmed|error[&code=OAUTH_IDENTITY_TAKEN|OAUTH_IDENTITY_MISMATCH]`
— un destino **fijo**; sigue sin existir un `returnTo` controlado por el cliente. Con `login`, el
callback usa el idioma preferido de la cuenta (`app_user.locale`) si lo tiene.

La vinculación implícita sigue prohibida: un email de Google que coincide con una cuenta local se
rechaza (`EMAIL_TAKEN_BY_LOCAL`); solo se vincula desde una sesión iniciada y con `intent=link`.

## Cuenta y seguridad (cambio `rework-account-settings`, Fase 1)

Todas exigen sesión (`401 AUTH_REQUIRED`). Las acciones sensibles piden el factor de identidad
descrito en `docs/05-features/user-profile.md` ("Autenticación reciente"): la contraseña actual en el
cuerpo (`403 INVALID_CREDENTIALS` si no es correcta, `429 RATE_LIMITED` al superar 10 intentos) o, en
una cuenta sin contraseña, una sesión de menos de 10 minutos (`403 REAUTH_REQUIRED`).

| Endpoint | Cuerpo / respuesta |
|---|---|
| `GET /api/me/account/username/availability?q=` | `200 { valid, available, reason }`; `reason`: `too_short` \| `too_long` \| `invalid_chars` \| `current` \| `taken` \| `null`. Nunca dice quién lo tiene. Límite de 120 consultas por 15 min |
| `PUT /api/me/account/username` | `{ username }` → `200 { username, nextChangeAt }`. `409 USERNAME_TAKEN` (sin distinguir mayúsculas, incluye reservas ajenas), `409 USERNAME_CHANGE_COOLDOWN` (un cambio cada 30 días), `400 VALIDATION_ERROR` |
| `GET /api/me/account/email` | `200 { pending: { newEmail, expiresAt } \| null }` |
| `POST /api/me/account/email` | `{ newEmail, password?, locale? }` → `200 { ok: true }`; manda el enlace al email **nuevo**, el actual no cambia. `409 EMAIL_TAKEN`, `503 EMAIL_CONFIG_MISSING`, `429 RATE_LIMITED`. Si el envío falla no queda token |
| `POST /api/auth/email/change/confirm` | `{ token, locale? }` (sin sesión: el token es el factor) → `200 { ok: true, email }`; `400 INVALID_VERIFICATION_TOKEN` (inexistente, vencido o usado), `409 EMAIL_TAKEN` (otra cuenta lo tomó entretanto) |
| `PUT /api/me/account/password` | `{ currentPassword, newPassword, revokeOtherSessions?, locale? }` (8–128) → `200 { ok: true }`. `400 PASSWORD_REUSED` si es igual a la actual; con `revokeOtherSessions` borra las demás sesiones y conserva la actual; invalida los tokens de reset; avisa por correo |
| `POST /api/me/account/password` | `{ newPassword, locale? }` — solo cuentas **sin** contraseña; exige sesión reciente (`REAUTH_REQUIRED`). `400 VALIDATION_ERROR` si ya tiene |
| `DELETE /api/me/account/identities/google` | `204`. `409 LAST_ACCESS_METHOD` si la cuenta no tiene contraseña |
| `GET /api/me/sessions` | `200 { sessions: [{ id, deviceLabel, createdAt, lastSeenAt, current }] }`, la actual primero; `deviceLabel: null` = "Dispositivo desconocido". Sin token ni hash |
| `DELETE /api/me/sessions/{id}` | `204`. `404 SESSION_NOT_FOUND` (inexistente, no UUID o de otra persona), `400 VALIDATION_ERROR` si es la sesión actual (para eso está cerrar sesión) |
| `DELETE /api/me/sessions` | `204`: cierra todas las sesiones salvo la actual ("Cerrar las demás", cambio `refine-settings-editing`); `401 AUTH_REQUIRED` sin sesión. Cerrar también la actual es `DELETE /api/auth/revoke-all` |
| `PATCH /api/me/preferences` | `{ locale: "es" \| "en" }` → `200 { locale }`. `400 VALIDATION_ERROR` con otro valor |
| `POST /api/me/account/deactivate` | `{ password? }` → `200 { ok: true }`. Marca `deactivated_at`, borra **todas** las sesiones de la persona y limpia la cookie. `401 INVALID_CREDENTIALS`, `429 RATE_LIMITED`, `REAUTH_REQUIRED` (cuenta de Google con sesión de más de 10 min). No borra contenido |
| `DELETE /api/me/account` | `{ username, password? }` → `200 { ok: true }`. `username` debe ser igual al de la cuenta (`400 VALIDATION_ERROR` si no). Borra la cuenta y todo lo suyo, y limpia la cookie. `409 ACCOUNT_DELETION_BLOCKED` si tiene historial de moderación o editorial (no cambia nada). Mismos errores de identidad que desactivar |
| `GET /api/me/export` | `200` con el JSON de la persona (`Content-Disposition: attachment; filename="music-platform-<usuario>-<fecha>.json"`, `Cache-Control: no-store`). Forma: `{ version, exportedAt, account, profile, library, activity, lists, highlights, social, catalog }`. Sin hash de contraseña, tokens ni sesiones. `429 RATE_LIMITED`: una exportación por minuto por persona |

**Autoría desactivada.** En reseñas y comentarios, `user` gana `deactivated?: boolean`. Cuando es `true`,
`username` es `""` y `displayName` es `null` (la API no entrega la identidad real de una cuenta
desactivada); el cliente muestra «Cuenta desactivada» sin enlace. Iniciar sesión con una cuenta
desactivada la **reactiva**: `POST /api/auth/login` y el callback de Google limpian la marca.

`POST /api/auth/login` incluye ahora `user.locale` (preferencia guardada o `null`): `AuthForm` lleva a
la persona a ese idioma si difiere del actual.

## Identidad social — perfiles, seguimiento y bloqueo

Endpoints de la base social de Fase 5 (cambio `add-social-profile-follow`). Los perfiles se
identifican por `username`; las mutaciones requieren sesión y derivan el actor de la cookie
server-side — ningún body acepta `user_id`.

### `GET /api/users?q=<término>&page=&pageSize=`

Busca usuarios por username o displayName (coincidencia parcial). Devuelve tanto perfiles públicos
como privados, sin email ni datos de autenticación. Si el visitante tiene sesión, cada resultado
incluye `relation` (`none` | `following` | `requested` | `incoming` | `blocked` | `self`).

**200 OK:** `{ users: [{ id, username, displayName, profileVisibility, avatarUrl, relation }], page, pageSize, hasNext }`.

**400** con `VALIDATION_ERROR` si falta `q` o la paginación es inválida. **401** con
`AUTH_REQUIRED` en operaciones que exijan sesión.

Desde `refine-search-results-phase3`, cada usuario suma `followersCount` (seguidores aceptados de cuentas activas; `null`
para perfiles privados) e `inCommon` (cuántas de las personas que sigue quien consulta siguen a ese usuario; 0 sin
sesión).

### `GET /api/users/[username]`

Perfil por username. Un perfil público expone su identidad; un perfil privado muestra solo
identidad mínima para visitantes no autorizados. La respuesta incluye `relation` del visitante y
`accessible` (si el visitante puede ver contenido no mínimo).

**200 OK:** `{ user: { id, username, displayName, profileVisibility, avatarUrl, relation, blockedByMe, accessible } }`.
**404** con `USER_NOT_FOUND` si el username no existe.

`blockedByMe` es `true` cuando el visitante autenticado es quien bloqueó al dueño del perfil (y por
lo tanto dispone de la acción de desbloquear); si el visitante fue bloqueado por el dueño,
`relation` es `blocked` pero `blockedByMe` es `false` y no se ofrece la acción.

### `GET /api/me/profile`

Perfil propio autenticado, incluye `email`.

**200 OK:** `{ user: { id, username, displayName, email, profileVisibility, avatarUrl, defaultAudience } }`, con
`defaultAudience` en `"private" | "followers" | "public" | null` (`null` = "según el tipo", ver
`PATCH`). **401** con `AUTH_REQUIRED` si no hay sesión.

### `PATCH /api/me/profile`

Actualiza la visibilidad, el nombre visible, la audiencia por defecto y/o la identidad extendida
del perfil propio (cambios `redesign-user-profile` y `rework-owner-management`). Todos los campos
son opcionales; se requiere al menos uno. Las cadenas de texto se recortan; la cadena vacía borra
el campo (`null`; en `displayName` el sitio vuelve a mostrar el username).

**Body:** cualquier subconjunto de
`{ profileVisibility: "public" | "private", displayName (≤50), defaultAudience: "private" | "followers" | "public" | null, bio (≤200), pronouns (≤40), pronounSet, country, location (≤80), timezone, showLocalTime: boolean }`.

`country` es un **código ISO de dos letras de la lista cerrada** (`CL`, `ES`…; en mayúsculas — `cl`,
`Chile` o `ZZ` responden `400 VALIDATION_ERROR`); la cadena vacía o `null` lo borra. `location` es la
ciudad o región en texto libre. Los **pronombres** son `pronounSet`: `"he"` \| `"she"` \| `"they"`
(guarda la clave y **borra** `pronouns`), `"other"` (exige `pronouns` no vacío en la misma petición,
guarda el texto y deja la clave en `NULL`) o `null` (borra ambos). Una clave de la lista con `pronouns`
no vacío, `"other"` sin texto o una clave fuera de la lista responden `400 VALIDATION_ERROR`. Un
cliente anterior que solo envía `pronouns` se trata como «Otro» (y vacío lo borra, junto con la clave).
`birthYear`, `birthDate`, `gender`, `firstName` y `lastName` **no existen**: se descartan y una petición
que solo los trae responde `400 VALIDATION_ERROR`.

`country`, `location` y los pronombres **no se entregan** a quien no tiene acceso a un perfil privado
(la vista del perfil los vacía en el servidor); `GET /api/me/export` los incluye en `account`
(`country`, `pronounSet`, `pronouns`, `location`).

`timezone` es un **identificador IANA de la lista** (`America/Santiago`, `UTC`…; sensible a
mayúsculas); la cadena vacía o `null` la borra y cualquier otro valor responde `400
VALIDATION_ERROR`. `showLocalTime` muestra la hora local en la Placa y **exige zona**: vaciar la zona
lo apaga solo y activarlo sin zona (guardada o enviada en la misma petición) responde `400
VALIDATION_ERROR`.

`defaultAudience` es la audiencia con la que nace el contenido **nuevo** de biblioteca (favoritos,
diario, listas y colección). `null` la quita: cada tipo vuelve a su default (favoritos `public`,
listas y colección `followers`, diario `private`). Precedencia al crear: audiencia explícita de la
petición > `defaultAudience` > default del tipo. Nunca modifica contenido ya creado: para eso está
`/api/me/default-audience/apply`.

**200 OK:** `{ user: { id, username, displayName, email, profileVisibility, avatarUrl, defaultAudience } }`
actualizado.
**400** con `VALIDATION_ERROR` si un valor no es válido (p. ej. una audiencia fuera del conjunto
permitido o un nombre de más de 50 caracteres) o el body está vacío. **401** con `AUTH_REQUIRED` si
no hay sesión; no se modifica ningún dato.

### `PUT /api/me/profile/music-identity`

Reemplaza "Me defino como", géneros y/o formatos de escucha (cambio `rework-account-settings`,
Fase 2). **Body:** cualquier subconjunto no vacío de
`{ selfRoles: SelfRole[] (≤3), genres: Genre[] (≤5), listeningFormats: ListeningFormat[] (≤5) }`,
de las listas cerradas de `src/lib/music-identity.ts`, sin repetidos. **BREAKING** (`add-genre-taxonomy`):
`Genre` es un slug de la taxonomía de géneros (`indie-rock`, `soul`, `funk`… en lugar de `indie` y
`soul-funk`, que dan `400`). **BREAKING** (`show-genres`): ya no es una lista de 22: vale **cualquier género de
estilo visible** (formato `^[a-z0-9]+(-[a-z0-9]+)*$` y existencia validada contra `genre`; un descriptor, un oculto
o un slug inexistente dan `400` sin cambiar nada). Los nombres se muestran desde la taxonomía; un slug guardado que
ya no es un estilo visible se ignora al mostrar. Buscar géneros: `GET /api/genres/search`. Lo enviado sustituye al valor
anterior (`[]` lo vacía); lo no enviado no se toca. **200 OK:** `{ selfRoles, genres, listeningFormats }`
guardados. **400 `VALIDATION_ERROR`** con un valor fuera de la lista (roles, formatos) o un género que no es un
estilo de la taxonomía, un cuarto rol, un sexto género,
repetidos o un cuerpo vacío (no cambia nada). **401** `AUTH_REQUIRED`.

### `PUT` / `DELETE /api/me/profile/prompts`

`PUT` reemplaza el conjunto **completo** de preguntas del perfil, en el orden del array.
**Body:** `{ prompts: [{ promptKey, answer }] }` (0..3; `promptKey` de las 8 preguntas cerradas; `answer`
de 1 a 100 caracteres, recortada, de una sola línea). **200 OK:** `{ prompts: [{ promptKey, answer,
position }] }`. **400 `VALIDATION_ERROR`** con una pregunta desconocida o repetida, una respuesta
vacía, de más de 100 caracteres o con saltos de línea, o una cuarta pregunta; el conjunto anterior no
cambia (transacción). `DELETE` las quita todas (equivale a `PUT` con `[]`). **401** `AUTH_REQUIRED`.

### `GET /api/me/default-audience/apply?audience=`

Vista previa de solo lectura de "Aplicar a lo existente" (cambio `apply-default-audience`): cuántos
elementos del usuario cambiarían si se aplicara esa audiencia (los que hoy tienen una distinta) y,
de ellos, cuántos están fijados o destacados. No modifica nada. `audience` ∈ `private | followers |
public`; `null` y "según el tipo" no son válidos (no hay un valor único que aplicar).

**200 OK:** `{ audience, favorites, diary, lists, collection, highlighted: { pinnedLists,
highlightedDiary } }`, todos enteros ≥ 0. Las listas cuentan solo las
estándar propias (`kind = 'standard'`); los recorridos de artista no.
**400** con `VALIDATION_ERROR` si `audience` falta o no es válida. **401** con `AUTH_REQUIRED` si no
hay sesión.

### `POST /api/me/default-audience/apply`

Aplica una audiencia a **todo el contenido de biblioteca existente** del usuario: favoritos,
entradas de diario, listas estándar propias y copias de colección. Es una acción explícita, distinta
de `PATCH /api/me/profile` (que solo fija la preferencia para el contenido nuevo y no toca lo ya
creado).

**Body:** `{ audience: "private" | "followers" | "public" }`.

- Una sola transacción: o cambian todos los tipos o ninguno.
- Idempotente: solo actualiza las filas cuya audiencia difiere; repetirla responde con ceros.
- Incluye los elementos fijados o destacados y **no** modifica pines, destacados, la preferencia
  guardada, valoraciones, escuchas, comentarios, reseñas ni la wishlist.
- No cambia `updated_at` de listas ni de copias de colección (no genera eventos de "lista
  actualizada" en el feed).

**200 OK:** `{ audience, favorites, diary, lists, collection }`, con cuántos elementos se actualizaron
de cada tipo (pueden diferir de la vista previa si algo cambió entre ambos pasos).
**400** con `VALIDATION_ERROR` si `audience` falta, es `null` o no es válida. **401** con
`AUTH_REQUIRED` si no hay sesión; no se modifica ningún dato. Sin códigos de error nuevos.

### `PUT` / `DELETE /api/me/profile/links`

Reemplaza el conjunto ordenado de enlaces externos del perfil (0..5). La posición se deriva
del orden del array. `DELETE` los vacía todos.

**Body (PUT):** `{ links: [{ kind, value }] }` — `kind` ∈ `bandcamp · lastfm · discogs · instagram ·
youtube · soundcloud · x · tiktok · spotify · other` (`other` se muestra como "Enlace"); `value` es lo
que la persona escribió (≤400) y el servidor lo valida y normaliza según el `kind` (cambio
`add-profile-link-validation`; antes el campo era `url`, ahora `{ kind, url }` se rechaza; el tipo
`website` se unificó en `other` y ya se rechaza):

| Tipo | `value` aceptado | URL guardada |
|---|---|---|
| `instagram`, `x`, `tiktok`, `youtube`, `soundcloud`, `bandcamp`, `lastfm`, `discogs`, `spotify` | El **usuario** (con o sin `@`) o un enlace de ese sitio, del que se extrae el usuario | La URL canónica del perfil (`https://www.instagram.com/ana`, `https://x.com/ana`, `https://www.tiktok.com/@ana`, `https://www.youtube.com/@ana`, `https://soundcloud.com/ana`, `https://ana.bandcamp.com`, `https://www.last.fm/user/ana`, `https://www.discogs.com/user/ana`, `https://open.spotify.com/user/ana`) |
| `other` (Enlace) | Una URL con o sin esquema (`www.link.com`) | La misma URL; si no trae `http(s)://` se antepone `https://` |

Se rechaza un enlace de otro sitio, uno sin usuario (la portada, una publicación), un usuario que no
cumple las reglas del sitio, un esquema que no sea `http`/`https` (`javascript:`, `mailto:`…) y, en
Enlace, un valor sin dominio. Las reglas viven en `src/lib/profile-links.ts` y las usan el
servidor y el editor.

**200 OK:** `{ links: [{ id, kind, url, position }] }` con la `url` canónica. **400** con
`VALIDATION_ERROR` si hay más de 5, un `kind` fuera del conjunto o un `value` inválido para su tipo.
**401** con `AUTH_REQUIRED` sin sesión.

### `PUT` / `DELETE /api/me/profile/pinned`

Reemplaza los hasta 4 ítems de **"Empieza por aquí"** del perfil (antes "Destacados"; tipos
mezclados, con orden y nota). `DELETE` los vacía. El nombre de la ruta no cambió.

**Body (PUT):** `{ items: [{ type: "artist"|"release-group"|"recording", id, note? (≤120) }] }`.
**200 OK:** `{ showcase: { pinned: [{ id, note, position, entity: { type, id, title, artistName, coverThumbUrl } }], identityCard: { artist, album, anthem } } }`.
El himno solo viaja dentro de `identityCard.anthem` (el campo `showcase.anthem` de primer nivel
se retiró en el cambio `simplify-profile-curation`). En `identityCard.artist`, `coverThumbUrl` es la
foto del artista (`artist.photo_url`, Commons con licencia verificada) o `null` si no tiene
(`redesign-user-profile-phase1`); en los ítems de tipo artista de `pinned` sigue siendo `null`.
**400** con `VALIDATION_ERROR` si hay más de 4, una nota demasiado larga o una entidad
inexistente.

### `PUT` / `DELETE /api/me/profile/anthem`

Fija (`PUT`) o quita (`DELETE`) el himno del perfil — una canción elegida manualmente.

**Body (PUT):** `{ recordingId }`. **200 OK:** `{ showcase }` (misma forma que arriba).
**400** con `VALIDATION_ERROR` si el `recordingId` no es válido o no existe.

### `PUT` / `DELETE /api/me/profile/avatar`

Sube (`PUT`) o quita (`DELETE`) la foto de perfil. `PUT` acepta `multipart/form-data` con un
único campo `file` (imagen, máx. 10 MB; formatos: JPEG, PNG, WebP, GIF; dimensiones entre
128×128 y 8192×8192). El servidor normaliza a WebP, genera una fila en `image` (preset
`avatar`) y actualiza `app_user.avatar_image_id`; la fila anterior se libera (`ON DELETE SET
NULL`). `DELETE` limpia `avatar_image_id` y libera la fila anterior.

**200 OK:** `{ avatarUrl: string | null }` — la URL pública de la foto tras el upload, o `null`
tras borrar. **400** con `IMAGE_UNSUPPORTED_FORMAT` si el formato no es admitido,
`IMAGE_DIMENSIONS_EXCEEDED` si supera 8192×8192, `IMAGE_DIMENSIONS_INSUFFICIENT` si es menor a
128×128, o `VALIDATION_ERROR` si el body no es válido. **413** con `IMAGE_TOO_LARGE` si el
archivo excede 10 MB. **401** con `AUTH_REQUIRED` sin sesión.

### `GET /api/users/[username]/fingerprint`

Huella de gusto del perfil, filtrada por lo que el visitante puede ver. La curva de
valoraciones solo se calcula para el dueño y seguidores aprobados; escuchas, favoritos,
listas y colección se filtran por audiencia.

**200 OK:** `{ fingerprint: { ratingsVisible, ratingCurve: [{ stars, count }] | null, totalRatings, decades: [{ label, count }], genres: [{ family, count, topGenres: [{ slug, name, nameEs }], declared? }], scenes: [/* igual que genres */], declaredMissing: [family], genreDataAvailable, split: { ratedArtists, ratedAlbums, ratedSongs, collection, lists } } | null }`.
`fingerprint` es `null` cuando el visitante no tiene acceso al contenido del perfil. **BREAKING**
(`add-genre-taxonomy`; `show-genres` suma `declared` por familia y `declaredMissing`): `genres` es la cresta híbrida — hasta 8 familias (`family` es la clave; el nombre
se traduce en la interfaz) por número de álbumes visibles, cada una con hasta 3 géneros de estilo
(`name` de MusicBrainz, `nameEs` de Wikidata o `null`); antes eran tags sembrados `{ label, count }`. **BREAKING**
(`split-genres-sound-and-scenes-phase3`): `genres` trae solo sonidos y otras formas; las escenas (hasta 4) van en `scenes`. Un género de
escena suma solo a su primer sonido, además de a sus escenas.

### `GET /api/users/[username]/in-rotation`

Sección "En rotación" del perfil (cambio `add-profile-in-rotation`): canciones y álbumes
con más presencia en el **diario** del dueño en los últimos 30 días, filtrados por lo que el
solicitante puede ver. Score de recencia + frecuencia calculado bajo demanda; no expone
métricas.

**200 OK:** `{ inRotation: { songs: [{ id, title, artistName }], albums: [{ id, title, artistName, coverThumbUrl }] } | null }`.
`inRotation` es `null` cuando el solicitante no tiene acceso al perfil **o** ninguna
actividad visible alcanza el umbral. **404** con `USER_NOT_FOUND` si el usuario no existe.

### `GET /api/users/[username]/affinity`

Coincidencias entre el visitante autenticado y el dueño del perfil.

**200 OK:** `{ affinity: { sharedFavorites: [entity], sharedHighRatings: [entity], mutualFollowers } | null }`.
`affinity` es `null` sin sesión, para el propio dueño, sin acceso, ante bloqueo, o cuando no
hay ninguna coincidencia.

### `PUT /api/users/[username]/follow`

Sigue a un usuario. Si el perfil es público, la relación queda `accepted`; si es privado, se crea
una solicitud pendiente. Es idempotente: repetir no duplica la relación.

**200 OK:** `{ relation: "following" | "requested" }`. **404** con `USER_NOT_FOUND`. **403** con
`BLOCKED` si existe un bloqueo. **400** con `RELATION_INVALID` si se intenta seguir a sí mismo.

### `DELETE /api/users/[username]/follow`

Deja de seguir a un usuario, o cancela una solicitud pendiente enviada. Idempotente.

**200 OK:** `{ relation: "none" }`.

### `PUT` / `DELETE /api/artists/[id]/follow`

Sigue / deja de seguir a un artista (cambio `add-artist-following`). Relación unilateral, sin
aprobación, **idempotente** en ambos sentidos (repetir no falla ni duplica). Seguir no crea
un favorito ni una valoración.

**200 OK:** `{ following: boolean }`. **404** con `ARTIST_NOT_FOUND` si el id no existe o no
es un UUID. **401** con `AUTH_REQUIRED` sin sesión.

### `GET /api/me/followers` / `GET /api/me/following`

Lista paginada de seguidores aceptados y de cuentas seguidas por el usuario autenticado.

**200 OK:** `{ users: [{ id, username, displayName, profileVisibility }], page, pageSize, hasNext }`.

### `GET /api/users/[username]/connections/{followers|following}?q=&sort=&segment=&cursor=`

Página de Seguidores o Seguidos de un perfil para sus vistas de conexiones: la primera de un filtro nuevo o la
siguiente de "Mostrar más" (cambios `refine-connections-page-phase1` y `redesign-connections-toolbar`). Pública: sin
sesión funciona igual, con la relación `none`. 50 por página; solo relaciones aceptadas y cuentas activas.

| Parámetro | Defecto | Descripción |
|---|---|---|
| `q` | — | Contiene, en nombre o `username`, sin distinguir acentos ni mayúsculas (`search_normalize`). |
| `sort` | `recent`; `name` en los Seguidos de un perfil ajeno | `recent`: fecha del seguimiento, más nuevo primero. `name`: nombre que se muestra (o `username`), A→Z. Otro valor → 400. |
| `segment` | `all` | Solo para el dueño (si no, se ignora): `mutual` (relación aceptada en ambos sentidos) o `notBack` (Seguidores: el dueño no sigue de vuelta; Seguidos: la persona no sigue al dueño). Otro valor se ignora. |
| `cursor` | — | `nextCursor` de la página anterior (opaco; ligado al orden). Ilegible o de otro orden → 400. |

**200 OK:** `{ users: [{ id, username, displayName, profileVisibility, avatarUrl, relation, followsYou, followedAt,
sharedAlbums }], hasNext, nextCursor, total }`. `relation` es la del visitante hacia cada persona; `followsYou`, si la
persona sigue al visitante (relación aceptada); `followedAt` (ISO), desde cuándo existe la relación listada;
`sharedAlbums`, discos en común con el visitante (favoritos o 4★+ de ambos, solo lo que la persona le deja ver) desde 3,
o `null` (bajo el umbral, sin sesión, uno mismo o bloqueo) (cambio `enrich-connections-rows`); `total`, cuántas
personas hay en el corte (búsqueda + segmento). Sin acceso al perfil (privado y
el visitante no es dueño ni seguidor aprobado): `{ users: [], hasNext: false, nextCursor: null, total: 0 }`. **400**
con `VALIDATION_ERROR` si el listado no es `followers` ni `following`, el orden no existe o el cursor no es válido.
**404** con `USER_NOT_FOUND` si el perfil no existe o está desactivado.

### `GET /api/me/follow-requests` / `GET /api/me/follow-requests?cursor=`

Solicitudes pendientes recibidas por el usuario autenticado (solo de cuentas activas).

- **Sin `cursor`:** lista paginada (`page`, `pageSize`) por `username`, misma forma de respuesta que
  seguidores/seguidos.
- **Con `cursor`** (vacío = primera página; cambio `refine-follow-requests-phase1`): la bandeja, de la más reciente a la
  más antigua, 50 por página. **200 OK:** `{ users: [{ id, username, displayName, profileVisibility, avatarUrl,
  requestedAt, youFollow, followedByYourFollows, sharedAlbums }], hasNext, nextCursor, total }`; `requestedAt` (ISO)
  es cuándo llegó, `youFollow` si el usuario ya sigue a esa persona (`accepted`), se lo pidió (`pending`) o no
  (`null`), `followedByYourFollows` cuántas cuentas activas que el usuario sigue la siguen (solo la cifra),
  `sharedAlbums` los discos en común desde 3 o `null` (cambio `enrich-follow-requests-context`), y `total` cuántas hay
  pendientes.
  `nextCursor` es opaco; uno ilegible → **400** `VALIDATION_ERROR`.

**401** con `AUTH_REQUIRED` sin sesión.

### `GET /api/me/follow-requests/sent?cursor=`

Solicitudes que el usuario autenticado envió y siguen pendientes, hacia cuentas activas, de la más reciente a la más
antigua, 50 por página (cambio `add-follow-requests-sent-and-bulk`). `cursor` vacío o ausente = primera página.
**200 OK:** `{ users: [{ id, username, displayName, profileVisibility, avatarUrl, requestedAt }], hasNext, nextCursor,
total }`. Cursor ilegible → **400** `VALIDATION_ERROR`. **401** sin sesión. Cancelar una es
`DELETE /api/users/[username]/follow`.

### `POST /api/me/follow-requests/approve-all`

Aprueba en una transacción todas las solicitudes pendientes recibidas por el usuario autenticado, de cuentas activas y
sin bloqueo en ningún sentido: pasan a `accepted`, se retiran sus avisos `follow_request` y cada persona recibe
`follow_accepted` (cambio `add-follow-requests-sent-and-bulk`). **200 OK:** `{ approved }` (cuántas). **401** sin
sesión.

### `POST /api/me/follow-requests/[userId]/approve`

Aprueba la solicitud pendiente recibida de `[userId]`. **204**. **404** con `REQUEST_NOT_FOUND` si
no existe o ya fue resuelta. **403** con `BLOCKED` si hay bloqueo.

### `POST /api/me/follow-requests/[userId]/reject`

Rechaza la solicitud pendiente recibida de `[userId]`. **204**. Mismos errores que approve.

### `DELETE /api/me/followers/[userId]`

Elimina a `[userId]` de los seguidores del usuario autenticado. **204**. Idempotente.

### `PUT /api/users/[username]/block`

Bloquea a un usuario. Crea el bloqueo y elimina en una transacción las relaciones y solicitudes
entre ambas cuentas. Idempotente. **200 OK:** `{ blocked: true }`. **400** con `RELATION_INVALID`
si se intenta bloquearse a sí mismo.

### `DELETE /api/users/[username]/block`

Retira el bloqueo del usuario autenticado hacia `[username]`. **200 OK:** `{ blocked: false }`. No
recrea relaciones eliminadas.

### `GET /api/me/blocks`

Lista paginada de cuentas bloqueadas por el usuario autenticado. Misma forma de respuesta que
seguidores/seguidos.

## Diario de escucha (Fase 5.3–5.4, cambios `add-listen-diary-reactions` y `add-diary-social-surfaces`)

Endpoints del diario de presencia manual. Las mutaciones (`POST`, `PATCH`, `DELETE`) requieren
sesión y el usuario se deriva de la cookie server-side — ningún body acepta `user_id`. Las lecturas
propias (`GET /api/me/diary`) requieren sesión; las lecturas ajenas y el feed tienen reglas de
visibilidad propias documentadas más abajo.

### `POST /api/me/diary`

Registra una escucha con un solo gesto. El servidor infiere el contexto (`first_listen` en la
primera escucha del usuario sobre el objetivo, `relisten` en adelante). La entrada nace `private`
(un registro rápido no expresa intención de compartir, `deepen-listening-diary`), salvo que el usuario
haya elegido otra audiencia por defecto para el contenido nuevo (`default-audience`). Se crea sin
impresión ni reacción; se completan luego con `PATCH`. Si el objetivo estaba en Want to Listen, sale
de ahí.

**Body:** `{ target: { type: "artist" | "release-group" | "recording", id } }`.
**201 OK:** `{ entry }` con `{ id, listenContext, body, reaction, audience, createdAt, target }`.
**400** con `VALIDATION_ERROR` si el body no es válido. **404** con `DIARY_TARGET_INVALID` si el
objetivo no existe. **401** con `AUTH_REQUIRED` sin sesión.

### `POST /api/me/onboarding`

Cierra el onboarding de dos puertas (cambio `add-two-door-onboarding`): crea los favoritos de
álbum de la Puerta 1 y fija `app_user.onboarded_at`. La Puerta 2 (registrar una escucha)
usa `POST /api/me/diary`, no este endpoint.

**Body:** `{ albumReleaseGroupIds: [uuid] }` (0..6). Cada id se convierte en un `favorite` de
álbum (si no existe), con la audiencia por defecto; no se fija ni se ordena (el cambio
`simplify-profile-curation` retiró la sección "Álbumes favoritos"). **No** crea `rating` ni
`listen_entry`.
**200 OK:** `{ onboardedAt }`.
**400** con `VALIDATION_ERROR` si hay más de 6 ids, ids duplicados o algún álbum no existe.
**401** con `AUTH_REQUIRED` sin sesión. Idempotente: si el usuario ya está onboardeado,
responde `200` con el estado vigente sin volver a crear favoritos.

### `GET /api/me/onboarding/suggested-artists`

«De tu estantería» en el paso 2 de la bienvenida (cambio `redesign-welcome-phase3`): los artistas principales
(`credit.role = 'primary'`) de los **álbumes favoritos** de la persona que **aún no sigue**, ordenados por cuántos de
esos álbumes firman y luego por nombre. Máximo 8. Solo lecturas locales: nunca sale a MusicBrainz.
**200 OK:** `{ artists: [{ id, name, disambiguation, albumCount }] }` (lista vacía sin favoritos).
`Cache-Control: private, no-store`. **401** con `AUTH_REQUIRED` sin sesión.

### `GET /api/me/diary?page=&pageSize=&q=&context=&reaction=&audience=&type=&year=&month=&tz=`

Lista paginada del diario propio en orden cronológico descendente. Cada entrada expone su objetivo
con `{ type, id, title, subtitle, artistId, coverThumbUrl }`, `isHighlighted` e `inWantToListen`.

- `coverThumbUrl` depende del tipo (`redesign-diary-page`): la carátula del álbum; para una canción,
  la carátula de un álbum que la contiene; para un artista, su foto (una foto retirada a pedido no se lee) o, sin foto, la
  carátula del disco que lo representa con `imageKind: "cover"` (`add-artist-portrait-fallback`; el campo solo viene en ese
  caso y el cliente la dibuja cuadrada, no en círculo). `null` si no hay imagen.
- `inWantToListen` dice si el objetivo está en Want to Listen del propio usuario (siempre `false`
  para canciones). Solo lo trae esta lectura y las respuestas de las mutaciones propias; el diario
  de un perfil (`GET /api/users/[username]/diary`) no lo expone.

Todos los filtros son opcionales y combinables:

- `q`: coincidencia parcial (case-insensitive) sobre el título del objetivo o el artista acreditado
  como principal de un álbum o canción.
- `context`: `first_listen` | `relisten` | `rediscovery`.
- `reaction`: `liked` | `loved` | `obsessed` | `neutral` | `disliked`, o `none` para las entradas
  sin reacción (distinto de `neutral`).
- `audience`: `private` | `followers` | `public`.
- `type`: `artist` | `release-group` | `recording` (`redesign-diary-page`).
- `year` (1900–9999) y `month` (1–12): año calendario, o un mes de ese año. `month` sin `year` es
  inválido.
- `tz`: zona horaria IANA (`America/Santiago`) en la que se cuentan `year` y `month`. Sin ella, UTC.
  La interfaz envía la del usuario (cookie `tz`, ver `02-architecture/i18n.md`), la misma con la que
  agrupa por mes.

**200 OK:** `{ entries: [ListenEntry], page, pageSize, hasNext }`. **400** con `VALIDATION_ERROR`
si la paginación es inválida, si `context`/`reaction`/`audience`/`type` traen un valor fuera de su
vocabulario cerrado, si `year`/`month` están fuera de rango, si llega `month` sin `year` o si `tz` no
es una zona IANA con nombre (los desplazamientos sueltos como `+03:00` se rechazan). **401** con
`AUTH_REQUIRED` sin sesión.

### `GET /api/me/diary/months?tz=`

Pares año/mes calendario en los que el usuario tiene al menos una escucha, del más reciente al más
antiguo, contados en la zona `tz` (UTC sin ella). Pueblan el control de Fecha y el riel «Ir a» de
`/me/diary`. **Sin conteos**: la respuesta nunca dice cuántas escuchas hay por mes (spec
`listen-diary`).

**200 OK:** `{ months: [{ year, month }] }`. **400** con `VALIDATION_ERROR` si `tz` no es válida.
**401** con `AUTH_REQUIRED` sin sesión.

### `PATCH /api/me/diary/{id}`

Completa o modifica una entrada propia. Cada campo es opcional pero debe enviarse al menos uno.
`reaction: null` limpia la reacción; `body` admite hasta 500 caracteres (cadena vacía o `null` la
limpia). `listenContext` y `audience` usan sus enums.

**Body:** `{ listenContext?, body?, reaction?, audience? }`.
**200 OK:** `{ entry }`. **400** con `VALIDATION_ERROR` si no hay campos o un valor no es válido.
**404** con `LISTEN_ENTRY_NOT_FOUND` si la entrada no existe o no pertenece al usuario (no se revela
la existencia de entradas ajenas).

### `DELETE /api/me/diary/{id}`

Borra físicamente una entrada propia. No afecta al rating del objetivo ni a otras entradas.
**204.** **404** con `LISTEN_ENTRY_NOT_FOUND` si la entrada no existe o no es del usuario.

### `GET /api/users/[username]/diary?page=&pageSize=`

Diario de un usuario visible para un lector. La sesión es opcional: si el visitante tiene sesión se
usa para calcular la visibilidad; si no, se trata como anónimo. La respuesta aplica la matriz de
visibilidad: bloqueo en cualquier dirección → lista vacía; perfil privado y no seguidor aprobado →
lista vacía; seguidor aprobado → entradas `public` y `followers`; resto → solo `public`. Una lista
vacía NO revela si el usuario tiene entradas.

**200 OK:** `{ entries: [ListenEntry], page, pageSize, hasNext }`. **404** con `USER_NOT_FOUND` si
el `username` no existe. **400** con `VALIDATION_ERROR` si la paginación es inválida.

### `GET /api/me/feed?cursor=&pageSize=&kind=&authorId=&q=`

Feed de actividad de los usuarios seguidos (relación `accepted`) que sean visibles para el lector:
escuchas del diario, favoritos, eventos de listas, ratings vigentes, comentarios, reseñas, seguir a
un usuario, seguir a un artista y —desde `expand-feed-coverage`— altas de colección física, altas
de wishlist ("En tu búsqueda") y Caminos creados o completados. Se calcula bajo demanda uniendo las
fuentes, ordenado por `createdAt` descendente (desempate por id). Requiere sesión. Detalle de cada fuente y de sus
reglas de visibilidad en `05-features/activity-feed.md`.

**Paginación por cursor** (`fix-db-high-priority`; antes `page`): la primera página se pide sin `cursor` y cada siguiente
con el `nextCursor` de la anterior. El cursor es **opaco** (la posición de la última entrada devuelta: su instante en
microsegundos y su id) y cada fuente lee solo lo anterior a él, así que recorrer las páginas devuelve cada entrada una sola
vez, sin huecos, aunque una sola fuente tenga más entradas que una página. `pageSize` va de 1 a 50 (por defecto 20). Un
cursor que no emitió el sistema responde `400 VALIDATION_ERROR`. Una entrada cuya fecha cambia durante el recorrido (una
valoración editada) aparece arriba en la próxima carga desde cero.

**Filtros opcionales y combinables:** `kind` ∈ `listen · favorite · list · rating · comment ·
review · collection · wanted · camino · game` (`follow` y `follow-artist` no son filtrables);
`authorId` (UUID de un seguido aceptado); `q` (coincidencia parcial sobre el título del objetivo y
el artista acreditado; para listas y Caminos, sobre su título).

**Listas, Láminas y juegos** (`add-games-to-activity`): una entrada `kind: "list"` de una Lámina trae `list.lamina: true` y
`list.laminaKind` (`top · tier · bracket · winnerStays · versus`; los dos últimos son «El que gana sigue» y «Canción por canción»). Un cuadro entra solo cuando tiene campeón (elección en su final o, en `versus`, partida terminada, con el disco que ganó en `list.champion`): `event: "completed"` y `list.champion`
(título del disco o la canción, o nombre del artista que ganó); los Tops y las tier lists siguen con `created · updated` (`add-bracket-champion-activity`).
Un torneo en vivo o una liga es `{ kind: "game", id, createdAt, game: { type: "live" |
"league", title, entityType }, author }`, sin `audience` (son siempre públicos), una sola vez y con la fecha de creación.

**200 OK:** `{ entries: [FeedEntry], pageSize, nextCursor, hasNext }` (`nextCursor: string | null`, `null` en la última
página). **401** con `AUTH_REQUIRED` sin sesión. **400** con `VALIDATION_ERROR` si `pageSize` está fuera de rango, el
cursor es inválido, `kind` no pertenece al enum o `authorId` no es un seguido aceptado.

### `PUT /api/me/feed/seen`

Registra la visita al feed (`app_user.feed_seen_at = now()`, `redesign-feed-people`): en la próxima visita, lo
posterior se muestra bajo "Nuevo desde tu última visita". Lo llama `/me/feed` al montarse en el navegador, nunca el
render del servidor. Sin cuerpo. **200 OK:** `{ ok: true }`. **401** con `AUTH_REQUIRED` sin sesión.

### Forma de `FeedEntry`

Unión discriminada por `kind`. Todas las variantes incluyen `id`, `createdAt` (ISO 8601) y
`author: { id, username, displayName, avatarUrl }` (`avatarUrl`, aditivo de
`connect-avatar-upload`: la foto ya resuelta o `null`). El `target` de catálogo es
`{ type: "artist" | "release-group" | "recording", id, title, artistName, artistId, coverThumbUrl }`
(`artistName`/`artistId`: artista principal acreditado de un álbum o canción, `null` para un
artista; `albumId`/`albumTitle` opcionales en escucha, favorito y valoración de canción).

- **`listen`**: `{ listenContext, body, reaction, audience, target: { …, subtitle } }`.
  `reaction: null` (sin dato) es distinto de `"neutral"`.
- **`favorite`**: `{ targetType, audience, target: { id, title, artistName, artistId, coverThumbUrl } }`.
- **`list`**: `{ event: "created" | "updated", audience, list: { id, title, entityType } }`.
- **`rating`**: `{ stars, detailedScore, target }` — `detailedScore` (1–100 o `null`) se **muestra**
  en el feed desde `expand-feed-coverage`.
- **`comment`**: `{ body, target, topic }` — `topic` solo en comentarios de artista (`null` en álbum y canción).
- **`review`**: `{ title, body, target }` (fecha = última edición).
- **`follow`**: `{ followedUser: { id, username, displayName } }`.
- **`follow-artist`**: `{ artist: { id, name } }`.
- **`collection`** (`expand-feed-coverage`): `{ format: "vinyl" | "cd" | "cassette" | "other",
  audience, target }` — `target` siempre un álbum; sin la nota.
- **`wanted`** (`expand-feed-coverage`): igual que `collection` con `format` nullable (`null` =
  "cualquier formato").
- **`camino`** (`expand-feed-coverage`): `{ event: "created" | "completed", audience,
  camino: { id, title, albumCount } }`. `id` es el del Camino en ambos eventos (un mismo Camino
  puede aparecer dos veces en una página). El completado se deriva en lectura.

```json
{
  "kind": "collection",
  "id": "uuid",
  "format": "vinyl",
  "audience": "followers",
  "createdAt": "ISO 8601",
  "target": {
    "type": "release-group",
    "id": "uuid",
    "title": "string",
    "artistName": "string | null",
    "artistId": "uuid | null",
    "coverThumbUrl": "string | null"
  },
  "author": { "id": "uuid", "username": "string", "displayName": "string | null", "avatarUrl": "string | null" }
}
```

La fusión de valoración + reseña + comentario contiguos en una sola fila es solo de presentación
(`groupFeedRuns`): la API sigue devolviendo una entrada por fuente.

### `GET /api/me/recent-activity?cursor=&pageSize=`

"Tu rastro reciente" de Inicio y la pestaña "Tú" de `/activity`: la actividad del propio usuario, sin filtro de
audiencia. Misma paginación por cursor y forma que el feed (`{ entries, pageSize, nextCursor, hasNext }`), con los `kind` `listen · rating · comment · review · follow ·
follow-artist · collection · wanted · camino · list · game` (sin favoritos). Las listas y Láminas vienen con cualquier
audiencia; las Láminas sin nada que mostrar y lo oculto por moderación no vienen (`add-games-to-activity`).

### `GET /api/activity/recent?cursor=&pageSize=&kind=`

"Recientes" de `/activity` y el bloque de actividad de la comunidad de Inicio. **Público**: no
requiere sesión. Devuelve valoraciones vigentes, comentarios raíz, reseñas y Láminas con audiencia `public` de cualquier usuario con
perfil `public` y cuenta activa, en orden cronológico descendente. Con sesión excluye a los autores
con un bloqueo en cualquier dirección.

- `cursor` (opaco, el `nextCursor` de la página anterior; sin él, la primera) y `pageSize` (1–50, por defecto **10**), con la
  misma paginación por cursor que el feed. Un cursor inválido o un `pageSize` fuera de rango responde `400 { code: "VALIDATION_ERROR" }`.
- `kind` (opcional, `redesign-activity-page`): `rating`, `comment`, `review` o `list` (Láminas). Devuelve solo ese tipo;
  sin `kind`, los cuatro. Un valor fuera de esa lista, incluidos otros `kind` del feed como `listen`,
  responde `400 { code: "VALIDATION_ERROR" }`.

Responde `200` con la misma forma que el feed (`{ entries, pageSize, nextCursor, hasNext }`), con entradas
`kind: "rating" | "comment" | "review" | "list"`.

## Ratings y comentarios

Los endpoints sociales usan el objetivo `artist`, `release-group` o `recording` y el UUID interno.
Las lecturas son públicas; `PUT`, `POST`, `PATCH` y `DELETE` requieren sesión. El usuario siempre
se deriva de la sesión: ningún body acepta `user_id`.

### `GET/PUT/DELETE /api/catalog/{target}/{id}/ratings`

`GET` devuelve `{ own, aggregate }`; `own` es el rating de la sesión o `null` y `aggregate` contiene
`count`, `averageStars` y `averageDetailedScore` (el contrato conserva el promedio del puntaje aunque
ninguna superficie lo muestre — ver `define-detailed-score`, D9). `PUT` recibe `{ stars?, detailedScore? }`
con **al menos uno** de los dos (cambio `define-detailed-score`):

- `{ stars }`: como antes; reemplazar sin `detailedScore` deja el puntaje en `null`.
- `{ detailedScore }`: las estrellas se derivan de la banda que contiene el puntaje (p. ej. 86 → 4, 92 → 4,5).
- `{ stars, detailedScore }`: se valida que el puntaje caiga en la banda de las estrellas
  (bandas no lineales, `rescale-detailed-score-bands`: `½★ = 1–20`, `1★ = 21–35`, `1,5★ = 36–50`, `2★ = 51–60`,
  `2,5★ = 61–70`, `3★ = 71–80`, `3,5★ = 81–85`, `4★ = 86–90`, `4,5★ = 91–95`, `5★ = 96–100`).
- Sin ninguno, o con `detailedScore` fuera de 1–100 o no entero → `400 { code: "VALIDATION_ERROR" }`.
- `{ stars, detailedScore }` incoherente → `400 { code: "INVALID_RATING" }`.

Hace upsert del rating del usuario y devuelve `200 { rating }`. `DELETE` borra físicamente el rating
propio y devuelve `204`.

### `GET/POST /api/catalog/{target}/{id}/comments`

`GET` acepta opcionalmente `page` (entero desde 1) y `pageSize` (entero 1-100), devolviendo
`{ comments, page, pageSize, hasNext }`. Valores no numéricos, `NaN`, no enteros o fuera de esos
rangos se rechazan con `400 { error, code: "VALIDATION_ERROR" }`; no se normalizan silenciosamente.
`POST` recibe `{ body, topic? }`, permite múltiples comentarios por usuario y devuelve `201 { comment }`.

**Tema (cambio `add-artist-comment-topics`):** solo los comentarios **de artista** tienen tema, uno del
catálogo cerrado `start` ("Para empezar") · `albums` · `songs` · `general`. En `POST`, `topic` es
opcional: en un artista vale `general` si se omite; en un álbum o una canción pedir un tema se rechaza. En
`GET`, `topic` (opcional) filtra por tema, con la misma paginación; sin él se devuelven todos los temas. En
ambos casos un valor fuera del catálogo, o cualquier tema sobre un álbum o una canción, responde
`400 { error, code: "INVALID_TOPIC" }`. Cada comentario trae `topic` (`null` en álbum y canción). El tema no
se edita: `PATCH` solo cambia el texto.

Cada comentario trae `likeCount` (cifra visible: `null` mientras haya menos de 3 likes, el número real
desde 3; igual para todos, autor incluido) y `likedByMe` (si el visitante autenticado likeó; `false`
sin sesión). El `GET` es público: la sesión es opcional y solo sirve para `likedByMe`. Nunca hay
identidades de quienes likearon. El `POST` devuelve `likeCount: null, likedByMe: false`.

**Idioma (cambio `add-content-language`):** todo comentario trae `language`: el código ISO 639-1 del idioma de su texto, o `null` si no se sabe
(texto corto o dudoso). Lo detecta el servidor al publicar y en cada `PATCH`; no se acepta en la petición. Lo traen también las respuestas del hilo,
los comentarios de un duelo, las entradas `comment` y `review` del feed y de la actividad, y la cola de moderación.

**Autor (cambio `redesign-comment-box-phase1`):** cada comentario trae `user: { id, username, displayName,
deactivated, avatarUrl }`. `avatarUrl` es la dirección de la foto de perfil o `null` (sin foto, o cuenta
desactivada); se resuelve con una consulta por página, nunca una por comentario. Vale igual para el hilo de
respuestas, `GET /api/catalog/comments/{commentId}` y las respuestas de `POST` y `PATCH`.

**Cifras, orden y nota del autor (cambio `redesign-comment-box-phase3`):** el listado acepta `sort=recent` (por defecto) o
`sort=liked` («Más apreciados»: likes contados solo desde 3, el umbral en que se muestran; por debajo, por fecha); otro valor
responde `VALIDATION_ERROR`. La respuesta suma `total` (raíces visibles del objeto, sin respuestas y sin el filtro de tema) y, solo en
artista, `topicCounts: { start, albums, songs, general }`. Cada comentario trae `authorRating: { stars } | null`: en álbum y canción,
las estrellas de su autor sobre ese objeto solo si ya son públicas (acompañan una reseña visible suya, o están destacadas o compartidas y
su perfil es público); `null` en artista, en respuestas, en `GET /api/catalog/comments/{commentId}` y en `POST`/`PATCH`. Igual para
cualquier visitante. El hilo de respuestas no trae `total` (vale 0).

### `GET/POST /api/catalog/comments/{commentId}/replies` (cambios `add-comment-replies`, `add-album-song-comment-replies`)

Respuestas de **un solo nivel** a comentarios de **artista, álbum o canción** (ADR 0077). Responder a una respuesta
crea una respuesta de la **misma raíz** (el servidor sube a la raíz). La respuesta copia el objetivo de su raíz —nunca
lo recibe del cliente— y no tiene tema propio: en artista la respuesta del servidor trae `topic` con el de la raíz; en
álbum y canción, `null`.

- `GET` (público, sesión opcional solo para `likedByMe`): acepta `page` y `pageSize` como el listado de
  comentarios (`400 VALIDATION_ERROR` si no son válidos) y devuelve `{ comments, page, pageSize, hasNext }`
  con las respuestas visibles **de la más antigua a la más reciente**, cada una con `parentId` (la raíz) y
  `replyCount: 0`. Si el id no es un comentario raíz visible (no existe, es una respuesta, o está oculto por
  moderación) → `404 COMMENT_NOT_FOUND`.
- `POST`: requiere sesión (`401 AUTH_REQUIRED`) y actividad social permitida (`403
  SOCIAL_SUSPENSION_ACTIVE`). Recibe `{ body }` y devuelve `201 { comment }`. `400 INVALID_COMMENT` si el
  texto está vacío o supera el máximo de un comentario (o el id no es UUID); `404 COMMENT_NOT_FOUND` si el
  comentario no existe, está oculto o su raíz está oculta; `403 BLOCKED` si hay un bloqueo en cualquier dirección con la autora de la raíz.
- Las respuestas se editan (`PATCH`, solo el texto), se borran (`DELETE`), se likean y se reportan como
  cualquier comentario (`targetType: "comment"`). Borrar una raíz borra sus respuestas.
- En `GET/POST /api/catalog/{target}/{id}/comments` cada comentario trae ahora `parentId` (`null` en una
  raíz) y `replyCount` (respuestas visibles, sin las ocultas ni las de cuentas desactivadas; `0` en una
  respuesta). **El listado devuelve solo raíces.** Las respuestas no generan entradas de
  feed ni de actividad de la comunidad y no entran en «Comentarios populares».

### `GET/PATCH/DELETE /api/catalog/comments/{commentId}`

`GET` (cambio `add-notifications-core`) devuelve `{ comment }` con una **raíz** visible, en la misma forma que
el listado (`replyCount`, `likeCount` umbralizado y `likedByMe` con sesión opcional). Es pública, como el hilo.
La usa el enlace de una notificación de respuesta (`/artist/<slug>?thread=<rootId>`) para abrir el hilo aunque
la raíz no esté en la primera página. `400 INVALID_COMMENT` si el id no es UUID; `404 COMMENT_NOT_FOUND` si no
existe, es una respuesta o está oculta por moderación.

`PATCH` recibe `{ body }` y solo permite editar el comentario propio. `DELETE` realiza borrado físico
solo del comentario propio y devuelve `204`; devuelve `404 { error, code: "COMMENT_NOT_FOUND" }` si
el comentario no existe y `403 { error, code: "PERMISSION_DENIED" }` si pertenece a otro usuario.

### `PUT/DELETE /api/catalog/comments/{commentId}/like` (cambio `add-comment-likes`)

Da o quita el like propio a un comentario. Ambos son **idempotentes** (repetir no cambia nada) y
devuelven `200 { liked, likeCount }`, con `likeCount` ya umbralizado (`null` bajo 3 likes; el conteo
real bajo el umbral nunca sale del servidor). El conteo excluye likes de cuentas desactivadas.

- Requieren sesión (`401 AUTH_REQUIRED`). Id que no es UUID → `400 INVALID_COMMENT`.
- `PUT` además exige que no haya suspensión social (`403 SOCIAL_SUSPENSION_ACTIVE`), que el comentario
  exista y esté visible (`404 COMMENT_NOT_FOUND`; uno oculto por moderación cuenta como inexistente), que
  no sea propio (`403 PERMISSION_DENIED`) y que no haya bloqueo en ninguna dirección con su autor
  (`403 BLOCKED`).
- `DELETE` solo exige sesión y que el comentario exista: sigue permitido bajo suspensión social y bloqueo.
- La identidad de quien likeó no se expone nunca, ni al autor.

### `GET/POST /api/catalog/{target}/{id}/reviews` (cambio `add-album-review`)

La reseña es la superficie crítica del álbum: texto largo, título opcional, **una vigente por
(usuario, objetivo)**, editable. Distinta de `comment`. El rating no vive en la reseña — el listado
lo trae por `LEFT JOIN` con `rating` (refleja el valor **vigente** del autor, o `null` si lo borró).

`GET` es **público** (con o sin sesión), acepta `page` / `pageSize` (entero 1-100) y `sort`
(`recent` por defecto, `best`, `worst` — cambio `redesign-album-page`; otro valor →
`400 { code: "VALIDATION_ERROR" }`) y devuelve `{ reviews, page, pageSize, hasNext }`. `recent`
ordena por fecha de creación descendente; `best` / `worst` por las estrellas vigentes del autor
(descendente / ascendente, reseñas sin rating al final) y luego por fecha. Cada entrada:
`{ id, user: { id, username, displayName }, title: string | null, body, language: string | null, languageSource: "auto" | "author", rating: { stars, detailedScore } | null, createdAt, updatedAt }`.

`POST` requiere sesión y recibe `{ body, title?, language?, stars?, detailedScore? }`:

- `title` ausente o `""` → se guarda `null`; en otro caso 1–120.
- `body` obligatorio, 1–10000.
- `language` (cambio `add-content-language`): un código de la lista cerrada (`src/lib/content-languages.ts`), que se guarda como elegido por su autor
  (`languageSource: "author"`), o `"auto"`. Ausente equivale a `"auto"`: lo detecta el servidor. Otro valor → `400 { code: "VALIDATION_ERROR" }`.
- Si llegan `stars`, hace upsert del rating del autor (misma validación que el endpoint de rating).
- Si **no** llegan `stars` y el autor no tiene un rating del objetivo → `400 { code: "REVIEW_REQUIRES_RATING" }`.
- Crea o **reemplaza** la reseña propia del objetivo (idempotente). Devuelve `201 { review }`.
- En esta versión solo se aceptan objetivos `release-group`; `artist` y `recording` → `400 { code: "REVIEW_TARGET_NOT_SUPPORTED" }`. El listado responde `200` con lista vacía para esos objetivos.

### `PATCH/DELETE /api/catalog/reviews/{reviewId}` (cambio `add-album-review`)

`PATCH` recibe `{ title?, body?, language?, stars?, detailedScore? }` (al menos un campo); `title: null` o `""`
borra el título; si llegan `stars`, hace upsert del rating. Solo la reseña propia. `DELETE` borra
físicamente la reseña propia y devuelve `204`; **no toca el `rating`** del autor. `404
{ code: "REVIEW_NOT_FOUND" }` si no existe (o el id no es UUID); `403 { code: "PERMISSION_DENIED" }`
si es de otro usuario. Sin `language`, un `body` nuevo se vuelve a detectar, salvo que el idioma lo haya elegido su autor; `"auto"` lo detecta de
nuevo sobre el cuerpo vigente.

**Feed:** las reseñas entran en `GET /api/me/feed` como `kind: "review"` (`rework-feed-tiers`).

## Favoritos (Fase 5.5, cambio `add-favorites-and-lists`)

Señal de interés simple sobre artista, álbum o canción. Toggle idempotente: un usuario tiene a lo
sumo un favorito por objetivo. Tiene audiencia propia (`private`/`followers`/`public`), independiente
de escucha, rating y comentario. Las mutaciones requieren sesión y el usuario se deriva de la cookie
server-side.

### `POST /api/me/favorites`

**Alterna** el favorito (toggle): si el objetivo no era favorito lo crea; si ya lo era, lo **quita**.
No es idempotente. Quien necesite agregar sin riesgo de quitar debe conocer el estado antes
(`GET /api/me/marks`) o usar `DELETE` para quitar.

**Body:** `{ target: { type: "artist" | "release-group" | "recording", id }, audience? }`.
**201 OK:** `{ favorite }` si se creó. **200 OK:** `{ favorite: null }` si ya existía y se quitó. **404** con
`FAVORITE_TARGET_INVALID` si el objetivo no existe. **401** con `AUTH_REQUIRED` sin sesión.

### `DELETE /api/me/favorites`

Quita un favorito (toggle off). Idempotente: si no existe, responde `204` igual.

**Body:** `{ target: { type, id } }`. **204.** **401** con `AUTH_REQUIRED` sin sesión.

### `PATCH /api/me/favorites`

Cambia la audiencia de uno o varios favoritos propios (cambio `rework-favorites-section`).

**Body (individual):** `{ id, audience }` → **200 OK:** `{ favorite }`. **404** con
`FAVORITE_NOT_FOUND` si el favorito no existe o no es del usuario.
**Body (en lote):** `{ ids: string[] (1..50), audience }` → **200 OK:** `{ updatedIds }` con los
ids efectivamente actualizados; los ids ajenos o inexistentes del conjunto se ignoran. **404** con
`FAVORITE_NOT_FOUND` si ningún id es del usuario. **400** con `VALIDATION_ERROR` si el conjunto
está vacío, excede 50, o la audiencia es inválida.
**401** con `AUTH_REQUIRED` sin sesión.

### `GET /api/me/favorites?page=&pageSize=&q=&type=&audience=&sort=`

Lista paginada de los favoritos propios. Orden por rango de tipo (artista → álbum → canción) y,
dentro de cada tipo, por `sort` (cambio `rework-favorites-section`). Parámetros opcionales,
combinables, aplicados en el servidor sobre el conjunto completo:
- `q`: búsqueda parcial (sin distinguir mayúsculas) sobre el título del objetivo **o el nombre del
  artista principal acreditado** de álbumes y canciones (cambio `improve-favorites-picker`); los
  favoritos de artista coinciden por su nombre. También aplica a `GET /api/users/[username]/favorites`.
- `type`: `artist` | `release-group` | `recording`.
- `audience`: `private` | `followers` | `public`.
- `sort`: `recent` (default) | `alpha` (alfabético por título del objetivo).

**200 OK:** `{ favorites: [{ id, targetType, audience, createdAt, target: { id, title, coverThumbUrl } }], page, pageSize, hasNext, counts: { artist, "release-group", recording } }`.
`counts` refleja `q`/`audience` pero no `type`. La lista propia suma `facets: { audience: { private,
followers, public } }` (cambio `redesign-favorites-summary-toolbar`, campo aditivo): la cantidad por audiencia
calculada con `q` y `type` pero **sin** el filtro `audience`, para que cada audiencia siga mostrando su cantidad al
filtrar por otra. Solo la lista propia la incluye (la de un perfil ajeno no, porque el visitante no filtra por
audiencia). **400** con `VALIDATION_ERROR` si un parámetro es inválido.

### `GET /api/users/[username]/favorites?page=&pageSize=`

Favoritos de un usuario visibles para un lector. La sesión es opcional. Aplica la matriz de
visibilidad (bloqueos, perfil privado, relación de seguimiento); sin permiso devuelve lista vacía
sin revelar si el usuario tiene favoritos. Mismo orden por rango de tipo que el listado propio.

**200 OK:** `{ favorites: [...], page, pageSize, hasNext, counts }`. **404** con `USER_NOT_FOUND`
si el username no existe.

## Want to Listen (cambio `add-want-to-listen`)

Señal prospectiva "quiero escuchar" sobre artista o álbum — **nunca canción**. Toggle
idempotente: un usuario tiene a lo sumo una entrada por objetivo. Sin audiencia ni superficie
pública: es una lista de gestión personal. Registrar una escucha (`POST /api/me/diary`) del
mismo objetivo retira automáticamente la entrada correspondiente, si existe. Las mutaciones y
lecturas requieren sesión.

### `POST /api/me/want-to-listen`

**Alterna** la entrada (toggle): si el objetivo no estaba en la lista lo agrega; si ya estaba, lo
**quita**. No es idempotente (usar `GET /api/me/marks` para conocer el estado antes).

**Body:** `{ target: { type: "artist" | "release-group", id } }`.
**201 OK:** `{ entry }` si se creó. **200 OK:** `{ entry: null }` si ya existía y se quitó. **400** con
`VALIDATION_ERROR` si `type` es `recording` u otro valor inválido. **404** con
`WANT_TO_LISTEN_TARGET_INVALID` si el objetivo no existe. **401** con `AUTH_REQUIRED` sin sesión.

### `DELETE /api/me/want-to-listen`

Quita una entrada (toggle off). Idempotente: si no existe, responde `204` igual.

**Body:** `{ target: { type, id } }`. **204.** **401** con `AUTH_REQUIRED` sin sesión.

### `GET /api/me/want-to-listen?page=&pageSize=&type=&sort=`

Lista paginada de la lista propia. Parámetros opcionales (cambio `redesign-want-to-listen-toolbar`):
- `type`: `artist` | `release-group`. Solo entradas de ese tipo.
- `sort`: `recent` (default, la más reciente primero) | `oldest` | `alpha` (por título visible —nombre del
  artista o título del álbum— sin distinguir mayúsculas). Desempate por `id`, estable entre páginas.

**200 OK:** `{ items: [{ id, targetType, createdAt, target: { id, title, coverThumbUrl, artistName, artistId } }],
page, pageSize, hasNext, counts: { artist, "release-group" } }`. `counts` es la cantidad de entradas por tipo de
toda la lista, calculada **sin** el filtro de tipo. `artistName`/`artistId` son el artista principal acreditado de
un álbum (`null` en entradas de artista).
Desde `redesign-want-to-listen-views`, `target` también trae `year` (año de primera publicación) y `category`
(`studio` | `single_ep` | `compilation` | `live_other`) de un álbum (`null` en artistas), y `coverThumbUrl` de una
entrada de **artista** es su foto (`artist.photo_url`, `null` si no tiene; antes siempre `null`). Sin foto (o con la foto
retirada) es la carátula del disco que lo representa y `target.imageKind` vale `"cover"` (`add-artist-portrait-fallback`;
el campo solo viene en ese caso y el cliente la dibuja cuadrada); sin ninguna carátula, `null`.
**400** con `VALIDATION_ERROR` si `type` o `sort` no son válidos (o la paginación). **401** con `AUTH_REQUIRED` sin
sesión.

## Mis valoraciones (cambio `add-my-ratings-library`)

Biblioteca propia de valoraciones de álbumes y canciones. Solo del dueño: el endpoint toma el
`userId` de la sesión y no acepta ningún parámetro de usuario. No existe ruta pública equivalente.

### `GET /api/me/ratings?page=&pageSize=&sort=&stars=&type=&year=&decade=&q=&group=&untuned=`

Lista paginada de las valoraciones propias (álbumes y canciones; las de artista se excluyen).
Parámetros opcionales combinables:
- `sort`: `best` (default) | `worst` | `recent` | `title`.
- `stars`: valor de ½ a 5 en pasos de ½.
- `type`: `release-group` | `recording`.
- `year`: entero.
- `decade`: entero múltiplo de 10. Año y década son excluyentes; si llegan ambos, el año manda.
- `q` (cambio `add-ratings-view-modes`): búsqueda de texto, sin distinguir mayúsculas, sobre el
  título del álbum o la canción y el nombre de su artista principal acreditado. Se recorta; vacío
  equivale a ausente; máximo 100 caracteres. Los comodines de `LIKE` (`%`, `_`) se escapan.
- `group` (cambio `add-ratings-view-modes`): `type` (default) | `artist` | `none`. Con `type` el
  orden antepone el tipo — álbumes antes que canciones — y aplica `sort` dentro de cada tipo, de
  modo que "Cargar más" agrega al final de la sección correspondiente. Con `artist` el orden es
  nombre del artista principal acreditado (sin distinguir mayúsculas; sin artista al final), id del
  artista (cada artista queda contiguo aunque haya nombres repetidos), tipo (álbumes antes que
  canciones) y por último `sort`. Con `none` el orden `sort` rige para toda la lista (conserva el
  ranking mezclado, p. ej. el top de un año). Los artistas no se valoran: `artist` solo reúne las
  valoraciones de álbumes y canciones bajo su artista; no hay conteo de artistas.
- `untuned` (cambio `redesign-ratings-score-phase2`): solo `true`; deja las valoraciones **sin puntaje
  detallado** (`detailed_score IS NULL`). Ausente = sin filtro; cualquier otro valor → 400. Se combina con
  los demás filtros y también restringe `total`, `counts` y las facetas. Lo usa la bandeja «Por afinar».

**200 OK:** `{ items: [{ id, targetType, stars, detailedScore, updatedAt, target: { id, title, coverThumbUrl, artistName, artistId, year } }], page, pageSize, hasNext, total, counts: { "release-group": number, recording: number }, facets: { years: number[], stars: { value: number, count: number }[], types: { "release-group": number, recording: number }, scale: { scores: { value: number, count: number }[], levels: { veryHigh, high, upperMid, mid, lowerMid, low, veryLow: number }, untuned: number } } }`.
`counts` desglosa `total` por tipo y respeta todos los filtros, incluida la búsqueda (campo aditivo
de `add-ratings-view-modes`). `facets.years` lista solo los años con valoraciones, ordenados
descendente.
`facets.stars` (cambio `redesign-ratings-header-toolbar`, campo aditivo) son siempre diez entradas, una
por cada valor de ½ a 5 en pasos de ½ y de menor a mayor, con `count` 0 si no hay valoraciones de ese
valor; se calcula con la búsqueda, el año o la década y el tipo vigentes pero **sin** el filtro `stars`.
`facets.types` es la cantidad por tipo calculada con la búsqueda, el año o la década y las estrellas
vigentes pero **sin** el filtro `type`. Así cada faceta sigue ofreciendo las alternativas de su propio
filtro; `total`, `counts` e `items` no cambian.
`facets.scale` (cambio `redesign-ratings-score-phase2`, campo aditivo) describe el conjunto visible con
**todos** los filtros vigentes, estrellas y tipo incluidos: `scores` es un cubo por puntaje 1–100 usado
(solo `count` > 0, de menor a mayor), `levels` cuenta por nivel de la escala de siete niveles
(`score-levels`; una valoración sin puntaje cuenta en el nivel de su banda de estrellas) y `untuned` las
que no tienen puntaje. Media, mediana y rango se derivan en el cliente de `scores`. Sale de la misma
consulta agrupada que `facets.stars` y `facets.types` (agrupada además por puntaje): no agrega consultas. **400** con `VALIDATION_ERROR` si un parámetro es
inválido (incluida una agrupación fuera de vocabulario). **401** con `AUTH_REQUIRED` sin sesión.

## Marcas de un disco (cambio `extend-album-quick-actions`)

### `GET /api/me/release-groups/[id]/marks`

Marcas del usuario en sesión sobre un disco, para el menú "…" de acciones fuera de la discografía
del artista (búsqueda, Explorar, listas ajenas, tira de la discografía del álbum). El menú las pide
al abrirse; ninguna página las precarga.

**200 OK:** `{ listened, stars, detailedScore, favorite, pending, lists: [{ listId, itemId, kind, title }] }`
— `stars` y `detailedScore` son `null` sin valoración; `lists` son las listas propias (comunes y
Caminos no archivados) que contienen el disco. `Cache-Control: no-store`.
**400** con `VALIDATION_ERROR` si el id no es UUID. **401** con `AUTH_REQUIRED` sin sesión.
**404** con `ALBUM_NOT_FOUND` si el disco no existe.

## Recorridos de artista (cambio `batch-artist-journey-status`)

### `GET /api/me/artist-journeys?artistIds=`

Cuáles de los artistas dados tienen recorrido propio (activo o archivado), por lote. Lo usa Quiero
escuchar para decidir qué acción ofrecer en cada tarjeta de artista con **una** petición por página
en vez de una por tarjeta. Solo consulta `user_list`: nunca lee ni ingiere discografías ni llama a
MusicBrainz.

**Query:** `artistIds` — UUID separados por coma, de 1 a 100 (se quitan duplicados).
**200 OK:** `{ journeyArtistIds: [id, …] }` — el subconjunto con recorrido. `Cache-Control: no-store`.
**400** con `VALIDATION_ERROR` si falta, está vacío, supera 100 o trae un id que no es UUID.
**401** con `AUTH_REQUIRED` sin sesión.

### `GET /api/me/artist-journeys/[artistId]`

Detalle del recorrido propio sobre un artista; `{ journey: null }` si no hay. Sin recorrido responde
sin leer la discografía (antes la leía siempre, lo que podía lanzar una ingesta completa desde
MusicBrainz para artistas nunca visitados). Con recorrido, la lee para armar los álbumes.

## Marcas de un objetivo (cambio `add-header-quick-actions`)

### `GET /api/me/marks?type=&id=`

Marcas del usuario en sesión sobre un artista, álbum o canción, para el diálogo de acciones rápidas
del Header. Se piden antes de marcar un favorito o un Pendiente, porque sus `POST` alternan. Más chico
que `GET /api/me/release-groups/[id]/marks` (que sigue sirviendo al menú "…" de los discos).

**Query:** `type` ∈ `artist` | `release-group` | `recording`; `id` UUID.
**200 OK:** `{ favorite, pending, stars, detailedScore }` — `pending` es `null` para canciones
(Pendiente no las admite); `stars` y `detailedScore` son `null` sin valoración.
`Cache-Control: no-store`. **400** con `VALIDATION_ERROR` si `type` o `id` son inválidos.
**401** con `AUTH_REQUIRED` sin sesión. **404** con `INVALID_TARGET` si el objetivo no existe.

## Listas (Fase 5.5, cambio `add-favorites-and-lists`)

Colecciones curadas de un solo tipo de entidad (`artist`/`release-group`/`recording`), propiedad de
un único usuario. Título obligatorio (≤100), descripción opcional (≤500), audiencia propia,
orden manual de ítems. Las mutaciones requieren sesión; las lecturas propias requieren sesión y las
ajenas aplican la matriz de visibilidad.

### `POST /api/me/lists`

Crea una lista vacía. `entityType` queda fijo y no es modificable después.

**Body:** `{ entityType, title, description?, audience?, theme, subjectArtistId?, subjectGenreId? }`.
`theme` es **obligatorio** (cambio `add-list-themes-phase1`): uno de `start_here`, `recommendations`,
`personal_ranking`, `hidden_gems`, `moment`, `history`, `connections`, `year_review`, `curiosities`, `other`. El "sobre"
es opcional: un artista **o** un género (ids locales); los dos con valor, un id inexistente o un tema fuera del
vocabulario responden **400** `VALIDATION_ERROR`.
**201 OK:** `{ list }` con `{ id, entityType, title, description, audience, theme, subject, createdAt, updatedAt, items: [] }`.

**Tema y "sobre" en las respuestas de lista** (propias, de perfil, públicas, detalle): `theme` (uno de los diez o
`null` = sin tema) y `subject`: `{ type: "artist", id, name }`, `{ type: "genre", id, slug, name, nameEs }` o `null`.

### `GET /api/me/lists?page=&pageSize=&q=&entityType=&theme=&sort=&emptyLast=`

Lista paginada de las listas propias (cambio `rework-lists-section`). Query params opcionales:
`q` (búsqueda parcial por título), `entityType` (`artist`/`release-group`/`recording`), `sort`
(`recent` por defecto, o `alpha`). Un `entityType` o `sort` fuera de vocabulario responde `400`
con `VALIDATION_ERROR`. Las listas **fijadas** aparecen primero. Cada lista incluye `itemCount`,
`coverThumbs` (hasta 4 carátulas de sus ítems) y `pinned`. `counts` (cambio `redesign-me-lists-toolbar`) dice cuántas
listas propias hay de cada tipo, contadas **sin** `q` ni `entityType`: son las cifras de los segmentos de tipo y su suma es
el total de la pestaña "Mis listas". `theme` (cambio `add-list-themes-phase1`) filtra por tema; `theme=none` devuelve las
listas sin tema; un valor desconocido se ignora. `unthemedCount` cuenta las listas propias sin tema (el contador de `/me/lists`). `emptyLast=true`
(cambio `redesign-me-lists-phase2`) deja, después de las fijadas, las listas con elementos antes que las vacías, cada
grupo según `sort`; lo pide `/me/lists` y no los selectores de «Añadir a lista». Otro valor que no sea `true` o `false`
responde `400`.

**200 OK:** `{ lists: [{ id, entityType, title, description, audience, theme, subject, createdAt, updatedAt, itemCount, coverThumbs, pinned }], page, pageSize, hasNext, counts: { artist, "release-group", recording }, unthemedCount }`.

### `POST` / `DELETE /api/me/lists/{listId}/pin`

Fija / desfija una lista propia (cambio `rework-lists-section`). Idempotente. Escribe solo en
`user_list_pin` — no toca `user_list.updated_at`. **204.** **404** con `LIST_NOT_FOUND` si no es
del usuario. **401** con `AUTH_REQUIRED` sin sesión.

### `GET /api/me/lists/{listId}`

Detalle de una lista propia, con sus ítems ordenados por posición.

**200 OK:** `{ list }` con `items: [{ id, position, target: { id, title, artistName, coverThumbUrl } }]`.
`artistName` (campo aditivo de `rework-list-detail`) es el artista principal acreditado de un
álbum o canción, `null` para ítems de tipo artista. `coverThumbUrl` de un ítem de canción es la
carátula de un álbum representativo que la contiene, `null` si ninguna edición tiene arte.
**404** con `LIST_NOT_FOUND` si no existe o no es del usuario.

### `PATCH /api/me/lists/{listId}`

Modifica título, descripción, audiencia, tema o "sobre" de una lista propia. Al menos un campo obligatorio;
`entityType` no es modificable. `theme` se puede cambiar pero no volver a `null` (400). Fijar `subjectArtistId` o
`subjectGenreId` limpia el otro; `null` quita el "sobre".

**Body:** `{ title?, description?, audience?, theme?, subjectArtistId?, subjectGenreId? }`. **200 OK:** `{ list }`. **404** con `LIST_NOT_FOUND`.

### `DELETE /api/me/lists/{listId}`

Borra físicamente la lista y sus ítems (cascade). **204.** **404** con `LIST_NOT_FOUND`.

### `POST /api/me/lists/{listId}/items`

Agrega un ítem al final de la lista. Idempotente: un mismo objetivo no se duplica. El tipo del
ítem debe coincidir con `entityType` de la lista.

**Body:** `{ target: { type, id } }`. **201 OK:** `{ list }`. **400** con `VALIDATION_ERROR` si el
tipo no coincide. **404** con `LIST_NOT_FOUND` o `LIST_TARGET_INVALID`.

### `DELETE /api/me/lists/{listId}/items/{itemId}`

Quita un ítem de la lista. **200 OK:** `{ list }`. **404** con `LIST_NOT_FOUND` o
`LIST_ITEM_NOT_FOUND`.

### `PUT /api/me/lists/{listId}/items`

Reordena los ítems de la lista. El array `itemIds` define el nuevo orden completo.

**Body:** `{ itemIds: [uuid] }`. **200 OK:** `{ list }`. **404** con `LIST_NOT_FOUND`.

### `GET /api/users/[username]/lists?page=&pageSize=`

Listas de un usuario visibles para un lector. La sesión es opcional. Aplica la matriz de
visibilidad; sin permiso devuelve lista vacía. Desde `rework-lists-section` cada lista incluye
`itemCount` y `coverThumbs` (igual que la superficie propia; `pinned` siempre `false`).

**200 OK:** `{ lists: [...], page, pageSize, hasNext }`. **404** con `USER_NOT_FOUND`.

### `GET /api/users/[username]/lists/{listId}`

Detalle de una lista ajena visible, con sus ítems ordenados por posición. Si la lista no es
visible para el visitante, se comporta como inexistente. La página
`/<locale>/users/[username]/lists/[listId]` (cambio `rework-list-detail`) consume este endpoint.

**200 OK:** `{ list }` con `items: [{ id, position, target: { id, title, artistName, coverThumbUrl } }]`
(misma forma que el detalle propio). **404** con `LIST_NOT_FOUND` o `USER_NOT_FOUND`.

## Guardar / descubrir listas (Fase 5.5, cambio `rework-lists-section`)

Guardar una lista ajena es un marcador privado por `(saver, list)` con un eje `following`.
Descubrir lista las listas públicas de la comunidad. Ambas superficies requieren sesión.

### `POST /api/me/saved-lists`

Guarda (o actualiza `following` de) una lista ajena visible. Idempotente por `(saver, list)`.

**Body:** `{ listId, following? }` (`following` por defecto `false`; no toca `tracking`).
**201 OK:** `{ list }` con `{ id, entityType, title, description, createdAt, updatedAt, itemCount, coverThumbs, owner: { id, username, displayName }, following, tracking, unavailable }`.
**400** con `VALIDATION_ERROR` si el body no es válido o la lista es propia.
**404** con `LIST_NOT_FOUND` si la lista no existe o no es visible.
**401** con `AUTH_REQUIRED` sin sesión.

### `DELETE /api/me/saved-lists/{listId}`

Quita el guardado (y su tracking, si estaba activo). Idempotente. **204.** **400** si el id no
es UUID. **401** sin sesión.

### `PATCH /api/me/saved-lists/{listId}` (cambio `add-camino`)

Activa o desactiva el tracking de progreso propio sobre una lista ajena de álbumes
(`entityType = 'release-group'`), sin tocar `following`. Crea el guardado si todavía no existía.

**Body:** `{ tracking: boolean }`.
**200 OK:** `{ list }` — mismo `SavedListSummary` que `POST`, con el campo `tracking` actualizado.
**400** con `VALIDATION_ERROR` si el body no es válido o la lista no es de álbumes.
**404** con `LIST_NOT_FOUND` si la lista no existe o no es visible.
**401** con `AUTH_REQUIRED` sin sesión.

### `GET /api/me/saved-lists?page=&pageSize=&q=&entityType=&sort=`

Listas guardadas del usuario, orden por fecha de guardado descendente. Una lista que dejó de ser
visible se marca `unavailable: true` en vez de filtrarse. Desde `redesign-me-lists-toolbar` acepta los mismos filtros
opcionales que `GET /api/me/lists`: `q` (título), `entityType` y `sort` (`recent` = fecha de guardado, `alpha` = título);
un valor fuera de vocabulario responde `400` con `VALIDATION_ERROR`. `counts` cuenta las guardadas por tipo sin filtros.

**200 OK:** `{ lists: [SavedListSummary], page, pageSize, hasNext, counts: { artist, "release-group", recording } }`. **401** sin sesión. Cada `SavedListSummary` (y cada
`TrackedListSummary` de `/me/caminos`) trae `generated`: `{ templateKey, periodKey }` si la lista es una colección generada
por plantilla (el cliente deriva su título en el idioma activo y enlaza a `/explore/collections/<slug>-<id>`), o `null`
(cambio `localize-collection-titles`).

### `GET /api/lists/discover?page=&pageSize=&q=&entityType=&theme=&sort=` (cambio `rework-public-lists-surface`)

Listas de audiencia `public` de perfiles `public`, excluyendo cualquier bloqueo y —con
sesión— las propias, en orden cronológico descendente (sin recomendación algorítmica).
**Público** (cambio `add-community-lists-surface`): alimenta la sección "Recientes" de `/lists` y el modo explorar de
`/lists` (la pestaña "Descubrir" de `/me/lists` se retiró en `redesign-me-lists-toolbar`: ahora es un enlace a `/lists`).

Parámetros opcionales (cambio `rework-public-lists-surface`):

- `q` — texto libre; coincide con título **y** descripción de la lista.
- `entityType` — `artist` | `release-group` | `recording`.
- `sort` — `recent` (default, cronológico) | `popular`.
- `theme` — uno de los diez temas (cambio `add-list-themes-phase1`): solo listas con ese tema. Un valor desconocido se
  ignora; las listas sin tema solo aparecen sin este filtro. Cada lista de la respuesta trae `theme` y `subject`.

Sin texto (`q`), la respuesta excluye las colecciones generadas por plantilla de `@exploracion`, también con
`sort` o `entityType` (cambio `redesign-lists-page`: antes un orden o un tipo sin texto las traía); una búsqueda por
texto sí las encuentra. Con `sort=popular` se ordena por conteo
agregado de guardados descendente (a igualdad, por creación) e **incluye** las listas sin
guardados al final; esto difiere de la sección "Populares" (`/api/lists/popular`), que exige
un mínimo de guardados (`MIN_POPULAR_SAVES`, 2). Cada entrada incluye `saveCount` en cualquier orden (0 si no tiene; cambio
`redesign-lists-phase2`: las filas del lector de `/lists` lo muestran en todas las pestañas; antes solo venía con `sort=popular`).

**200 OK:** `{ lists: [{ ..., owner, saved, following, saveCount, generated }], page, pageSize, hasNext }`. Sin
sesión, `saved`/`following` son `false`. `generated` es `{ templateKey, periodKey }` si la lista es una colección
generada por plantilla, o `null`: con él el cliente muestra el título del idioma y enlaza a `/explore/collections/<slug>-<id>`
sin pasar por la ruta de usuario (cambio `redesign-lists-page`; mismo campo que `SavedListSummary`). Lo traen también
`/api/lists/popular` y `/api/lists/from-following`.
**400** con `VALIDATION_ERROR` si la paginación es inválida o si `entityType`/`sort` no están
soportados.

### `GET /api/lists/popular?page=&pageSize=` (cambio `add-community-lists-surface`)

Sección "Populares" de `/lists`: listas públicas de perfiles públicos con al menos
`MIN_POPULAR_SAVES` (2) guardados, ordenadas por conteo agregado de guardados descendente (a
igualdad, por fecha de creación). Con un solo guardado la lista no entra: la sección promete
popularidad y una única persona no la sostiene; si ninguna llega al mínimo, la respuesta va vacía
y `/lists` omite la sección. **Público**; con sesión excluye las listas propias.

**200 OK:** `{ lists: [{ ..., owner, saved, following, saveCount }], page, pageSize, hasNext }`.
**400** con `VALIDATION_ERROR` si la paginación es inválida.

### `GET /api/lists/from-following?page=&pageSize=` (cambio `add-community-lists-surface`)

Sección "De la gente que seguís" de `/lists`: listas de audiencia `public` o `followers` de
usuarios que el lector sigue con relación aceptada, orden cronológico descendente, excluyendo
bloqueos y las listas propias.

**200 OK:** `{ lists: [{ ..., owner, saved, following, saveCount }], page, pageSize, hasNext }` (`saveCount` desde
`redesign-lists-phase2`).
**400** con `VALIDATION_ERROR` si la paginación es inválida. **401** con `AUTH_REQUIRED` sin sesión.

## Camino (cambio `add-camino`)

Generaliza el mecanismo de progreso derivado de "Recorrido de artista" más allá de un artista: un
Camino es un `user_list` con `kind = 'custom_journey'`, siempre `entityType = 'release-group'`,
sin discografía de fondo — el Camino ES el conjunto de álbumes que su dueño agregó. Todos los
endpoints propios requieren sesión; el progreso (`{ selectedCount, listenedCount }`) se deriva en
cada lectura, nunca se persiste.

### `GET /api/me/caminos`

Listado combinado: Caminos dinámicos propios + listas ajenas trackeadas.

**200 OK:** `{ caminos: [CaminoSummary], trackedLists: [TrackedListSummary] }`, donde
`CaminoSummary = { id, title, state, progress, coverThumbUrl, updatedAt, nextUp, lastListenedAt }` y
`TrackedListSummary = { id, title, kind, owner, state, progress, updatedAt, nextUp, lastListenedAt }` (`kind` distingue
`standard` de `custom_journey` para resolver la ruta de lectura correcta). **401** sin sesión.

Desde `redesign-progress-views`: `nextUp` es `{ id, title, artistName, year } | null`, el primer álbum de la lista sin
escuchar según su orden manual (`null` si no queda ninguno o la lista está vacía). `lastListenedAt` es la fecha ISO de la
escucha más reciente de un álbum de la lista (`null` si no hay ninguna). Los dos se calculan sobre el diario de quien
sigue el progreso, por lote, y nunca dicen cuántos álbumes faltan.

### `POST /api/me/caminos`

Crea un Camino vacío.

**Body:** `{ title, description?, audience? }` (mismos límites que Listas: título ≤100,
descripción ≤500).
**201 OK:** `{ camino: CaminoDetail }`, con
`CaminoDetail = { id, title, description, audience, state, createdAt, updatedAt, progress, albums }`
y `albums: [{ id, title, coverThumbUrl, listened }]`.
**400** con `VALIDATION_ERROR`. **401** sin sesión.

### `GET /api/me/caminos/{caminoId}` · `DELETE /api/me/caminos/{caminoId}`

Detalle propio; borrado físico e irreversible. **200** / **204**.
**404** con `CAMINO_NOT_FOUND` si no existe o no es propio. **401** sin sesión.

### `POST /api/me/caminos/{caminoId}/archive` · `DELETE /api/me/caminos/{caminoId}/archive`

Archiva / desarchiva, conservando contenido y progreso. **200 OK:** `{ camino }`.
**404** con `CAMINO_NOT_FOUND`. **401** sin sesión.

### `POST /api/me/caminos/{caminoId}/albums`

Agrega un álbum al final del Camino propio. Idempotente.

**Body:** `{ releaseGroupId }`. **201 OK:** `{ camino }`.
**400** con `VALIDATION_ERROR` si el álbum no existe. **404** con `CAMINO_NOT_FOUND`. **401** sin sesión.

### `DELETE /api/me/caminos/{caminoId}/albums/{releaseGroupId}`

Quita un álbum del Camino propio. Idempotente. **200 OK:** `{ camino }`.
**404** con `CAMINO_NOT_FOUND` o `ALBUM_NOT_FOUND` según qué id no es válido. **401** sin sesión.

### `GET /api/caminos/discover?page=&pageSize=&family=&genre=&artist=`

Descubrimiento público de Caminos populares — **sin sesión**. Lista las listas de álbumes
visibles (`public`, `kind` `standard` o `custom_journey`) con al menos un trackeo activo,
ordenadas por conteo de trackeo descendente (no por guardado simple). `family` (clave de familia de
géneros) y `genre` (slug de la taxonomía, incluye subgéneros) filtran por al menos un álbum con ese
género efectivo (`add-genre-taxonomy`; una clave o un slug desconocido da la lista vacía); `artist` busca por nombre de artista acreditado
en al menos un álbum (sin distinguir mayúsculas), no por id.

**200 OK:** `{ caminos: [{ id, title, kind, owner, itemCount, coverThumbs, trackingCount }], page, pageSize, hasNext }`.
**400** con `VALIDATION_ERROR` si la paginación es inválida.

## Colección física (Fase 5.5, cambios `add-physical-collection` y `rework-collection-section`)

Declaración de coleccionismo físico por álbum (`release-group`). Cada entrada tiene un `format`
(`vinyl`/`cd`/`cassette`/`other`), cero o más `attributes` de un vocabulario cerrado, una `note`
libre opcional (≤140) y audiencia propia. **No es un toggle idempotente:** `POST` siempre crea una
entrada nueva y se permiten varias entradas por álbum (mismo o distinto formato). Las mutaciones
requieren sesión; la lectura propia requiere sesión y la ajena aplica la matriz de visibilidad.

Vocabulario de `attributes`: `limited-edition`, `numbered`, `first-press`, `reissue`, `remaster`,
`anniversary-edition`, `deluxe-edition`, `colored-vinyl`, `picture-disc`, `180g`, `gatefold`,
`box-set`, `regional-edition`, `bonus-tracks`, `extra-disc`, `signed`, `promo`.

Forma de `entry`: `{ id, format, attributes: [...], note, audience, createdAt, updatedAt,
album: { id, title, coverThumbUrl, artistId, artistName, year?, coverColor? } }`. `album.year` (aditivo en
`redesign-collection-views`) es el año de `first_release_date` o, si no hay fecha completa, `first_release_year`; `null` si no
se conoce. `album.coverColor` (aditivo en `redesign-collection-vitrina-phase3`) es el color dominante de la carátula vigente
(`#rrggbb`), ajustado para llevar texto encima; `null` sin carátula o si aún no se calculó: la respuesta no lo espera, se calcula
después y aparece en una lectura posterior.

### `POST /api/me/collection`

Crea una entrada. **Body:** `{ releaseGroupId, format, attributes?, note?, audience? }`.
**201 OK:** `{ entry }`. **400** con `VALIDATION_ERROR` si el `format` o un `attribute` está fuera
del vocabulario, si un atributo de vinilo (`colored-vinyl`, `picture-disc`, `180g`, `gatefold`) llega con
un formato que no es `vinyl`, o si la `note` supera 140. **404** con `ALBUM_NOT_FOUND` si el álbum no existe.

### `GET /api/me/collection?page=&pageSize=&format=&attribute=&q=&sort=&group=`

Colección propia paginada. Parámetros opcionales, combinables y aplicados en servidor sobre el
conjunto completo (aditivo en `rework-collection-section`):

- `format`, `attribute` — filtran por un valor cada uno.
- `q` — búsqueda parcial sobre el **título del álbum y el nombre del artista acreditado** (a diferencia de
  listas/favoritos, que solo buscan por título). Ignora mayúsculas, tildes, apóstrofos y demás signos, y cada
  palabra debe aparecer en el título o en el artista ("dokken tooth"); un texto que es solo signos se busca
  tal cual, sin comodines (`redesign-collection-vitrina-phase2`).
- `sort` — `recent` (default) · `alpha` (título) · `artist` (y, dentro de cada artista, año y título; sin año al final) · `format`.
- `group` — `none` (default, sin agrupar) · `artist` · `format` · `date` (mes de alta). Solo afecta al orden; el
  cliente secciona.

**200 OK:** `{ entries: [...], page, pageSize, hasNext, counts: { vinyl, cd, cassette, other }, total }`.
`total` (aditivo en `redesign-collection-header-toolbar`) es la cantidad de copias del usuario sin ningún
filtro. La lectura de perfil (`/api/users/[username]/collection`) no lo trae.
`counts` se calcula tras aplicar `q` y `attribute` pero **ignorando** `format`, de modo que el
encabezado siempre muestre la distribución completa entre formatos. **400** con `VALIDATION_ERROR`
si la paginación, un filtro, el orden o la agrupación no son válidos.

### `PATCH /api/me/collection`

Cambio de audiencia en lote de entradas propias (aditivo en `rework-collection-section`). **Body:**
`{ ids: string[] (1..50), audience: "private"|"followers"|"public" }`. Idempotente; los ids ajenos
o inexistentes del conjunto se ignoran. **200 OK:** `{ updatedIds: [...] }`. **400** con
`VALIDATION_ERROR` si el lote está vacío o supera 50. **404** con `COLLECTION_ENTRY_NOT_FOUND` si
ningún id corresponde a una entrada propia.

### `PATCH /api/me/collection/{entryId}`

Modifica `format`, `attributes`, `note` o `audience` de una entrada propia. Al menos un campo
obligatorio. `note: null` limpia la nota.

**Body:** `{ format?, attributes?, note?, audience? }`. **200 OK:** `{ entry }`. **400** con
`VALIDATION_ERROR` si los `attributes` enviados incluyen uno de vinilo y el formato resultante (el enviado o
el guardado) no es `vinyl`. Si se cambia solo `format` a uno que no es vinilo, los atributos de vinilo
guardados se quitan (`refine-collection-page-phase1`). **404** con `COLLECTION_ENTRY_NOT_FOUND` si no existe
o no es del usuario.

### `DELETE /api/me/collection/{entryId}`

Borra una entrada propia. **204.** **404** con `COLLECTION_ENTRY_NOT_FOUND`.

### `GET /api/users/[username]/collection?page=&pageSize=&format=&attribute=&q=&sort=&group=`

Colección de un usuario visible para un lector. Sesión opcional. Aplica la matriz de visibilidad
por entrada; sin permiso devuelve lista vacía sin revelar si el usuario tiene colección. Acepta los
mismos parámetros opcionales que la lectura propia.

**200 OK:** `{ entries: [...], page, pageSize, hasNext, counts: { vinyl, cd, cassette, other } }`.
**404** con `USER_NOT_FOUND`.

## Mis conciertos (`add-my-concerts`, ADR 0056)

Conciertos a los que fue el usuario. Cada registro es un recuerdo de la persona sobre un artista del catálogo, no un
concierto verificado. **No es un toggle:** `POST` siempre crea un registro nuevo. Las mutaciones requieren sesión; la
lectura propia también y la ajena aplica la matriz de visibilidad de la colección física.

Forma de `entry`: `{ id, artist: { id, name }, eventDate, country, city, venue, tour, setlistfmUrl, note, audience,
concertId, createdAt, updatedAt }`. `concertId` (aditivo en `add-shared-concerts-phase1`) es el concierto compartido
enlazado o `null`; las mutaciones de Mis conciertos no lo cambian. `eventDate` es una fecha parcial: `YYYY`, `YYYY-MM` o `YYYY-MM-DD`.

Reglas del cuerpo: `eventDate` real, desde 1900 y no futura; `country` código ISO de dos letras (se acepta en minúsculas);
`city`, `venue`, `tour` hasta 100 caracteres y `note` hasta 140, recortados (vacío = `null`); `setlistfmUrl` solo un
setlist de setlist.fm (`https://(www.)setlist.fm/setlist/…`, hasta 500); `audience` `private` / `followers` / `public`.

### `GET /api/me/concerts?artistId=`

Conciertos propios por fecha descendente (la fecha más precisa antes que la parcial del mismo período), hasta 500.
`artistId` opcional acota a un artista. **200 OK:** `{ entries: [...], totals: { concerts, artists, cities, countries },
truncated }`; los totales siguen el filtro (`cities` cuenta pares ciudad + país distintos). Cada registro trae además
`artist.photoUrl` (y `artist.coverUrl`, la carátula que representa a un artista sin foto, `add-artist-portrait-fallback`) y, si está enlazado, `concertKind` (`concert` | `festival`) y `concertAttendees` (cifra con umbral de
5) (`redesign-my-concerts`). **400** `VALIDATION_ERROR` si `artistId` no es un UUID. **401**
`AUTH_REQUIRED`.

### `POST /api/me/concerts`

**Body:** `{ artistId, eventDate, country?, city?, venue?, tour?, setlistfmUrl?, note?, audience? }`. Sin `audience`,
la audiencia por defecto del usuario o `followers`. **201 OK:** `{ entry }`. **400** `VALIDATION_ERROR` por cualquier
regla del cuerpo. **404** `ARTIST_NOT_FOUND` si el artista no existe. **401** `AUTH_REQUIRED`.

### `PATCH /api/me/concerts/{id}`

Edita un registro propio. **Body:** cualquier subconjunto de los campos del alta (incluido `artistId`), al menos uno;
`null` quita un dato opcional. **200 OK:** `{ entry }`. **400** `VALIDATION_ERROR`. **404** `CONCERT_NOT_FOUND` si el
id no es un UUID, no existe o es de otra persona; `ARTIST_NOT_FOUND` si se cambia a un artista inexistente.

### `DELETE /api/me/concerts/{id}`

Quita un registro propio. **204** sin cuerpo. **404** `CONCERT_NOT_FOUND`.

### `GET /api/users/[username]/concerts`

Conciertos de un perfil visibles para quien consulta, misma forma que la lista propia. Sin permiso (bloqueo, perfil
privado sin seguir) responde una lista vacía con totales en cero, sin revelar si hay registros. **404**
`USER_NOT_FOUND` si el usuario no existe.

## Conciertos compartidos (`add-shared-concerts-phase1`, ADR 0057)

Las páginas (pestaña Conciertos del artista y `/concert/{id}`) se renderizan en el servidor; la API solo cubre "Estuve
ahí".

### `POST /api/concerts/{id}/attendance`

"Estuve ahí". **Body** opcional: `{ artistId? }` (artista de contexto, el de la pestaña). **200 OK:** `{ entryId }`, el
recuerdo personal enlazado. Idempotente. Si la persona tiene un recuerdo sin enlazar del mismo artista y la misma fecha
exacta, lo enlaza; si no, crea uno con fecha, recinto, ciudad y país del concierto y su audiencia por defecto. Desde
`add-shared-concerts-phase2` también vale en uno por confirmar, y la asistencia puede confirmarlo. **404**
`SHARED_CONCERT_NOT_FOUND` si el id no es un UUID, no existe, está oculto o fue cancelado. **400**
`VALIDATION_ERROR` si el concierto es futuro, ningún artista del cartel está en el catálogo o el cuerpo no es válido.
**401** `AUTH_REQUIRED`.

### `DELETE /api/concerts/{id}/attendance`

Quita "Estuve ahí": borra el recuerdo si lo creó la acción y nunca se editó; si no, solo lo desenlaza. Idempotente.
**204** sin cuerpo. **401** `AUTH_REQUIRED`. Quitar asistencias no deshace una confirmación.

## Conciertos de la comunidad (`add-shared-concerts-phase2`, ADR 0058)

Con sesión, la pestaña Conciertos agrega la sección "Por confirmar" y la página `/concert/{id}` existe también para uno
por confirmar (sin cifra ni lista de personas, con `noindex`); sin sesión responde 404. Una página de un concierto
fusionado redirige (308) al destino.

### `POST /api/concerts`

Crea un concierto de la comunidad. **Body:** `{ artistId, performers?: [{ artistId, role: "main" | "support" }] (≤10),
eventDate: "YYYY-MM-DD", venue, city, country (ISO), name?, setlistfmUrl?, fromEntryId? }`. `venue` y `city` 1–100,
`name` ≤300 (por defecto "<artista> en <recinto>"), `setlistfmUrl` solo de un setlist de setlist.fm. `fromEntryId`
("Compartir este concierto") enlaza ese recuerdo propio sin enlazar, que debe tener la misma fecha y un artista del
cartel. Nace por confirmar con quien lo crea como asistente; un setlist del mismo artista y año lo confirma al nacer.
**201 Created:** `{ concert: { id, name, status: "pending" | "confirmed" }, entryId }`. **400** `VALIDATION_ERROR`
(falta un dato, fecha parcial o futura, setlist inválido, artista sin mbid, recuerdo que no coincide) o
`CONCERT_IMPLAUSIBLE`. **401** `AUTH_REQUIRED`. **403** `CONCERT_CREATE_NOT_ALLOWED` (cuenta sin email verificado, de
menos de 7 días o desactivada) o `SOCIAL_SUSPENSION_ACTIVE`. **404** `ARTIST_NOT_FOUND` o `CONCERT_NOT_FOUND` (recuerdo
ajeno, inexistente o ya enlazado). **409** `CONCERT_DUPLICATE` con `{ error, code, concertId }`: mismo artista
principal, fecha y ciudad normalizada que uno no oculto. **429** `CONCERT_CREATE_LIMIT` (5 en 24 horas).

### `GET /api/concerts/candidates?artistId=&date=&city=`

Candidatos antes de crear: conciertos confirmados o por confirmar, no cancelados, con el artista en el cartel y fecha a
±1 día; primero los de la misma ciudad normalizada, después por cercanía, hasta 10. **200 OK:** `{ candidates: [{ id,
name, eventDate, venue, city, country, status, sameCity, attending }] }`. **400** `VALIDATION_ERROR` (fecha parcial o
futura). **401** `AUTH_REQUIRED`. **404** `ARTIST_NOT_FOUND`.

### Sugerencias de enlace (`add-shared-concerts-phase3`, ADR 0059)

Las sugerencias se renderizan en el servidor en `/me/concerts` (sin filtro). Las mutaciones:

- `POST /api/me/concerts/{id}/link` con `{ concertId }`: enlaza el recuerdo propio `{id}` si el par cumple las
  condiciones de una sugerencia (aunque se haya descartado). **200 OK:** `{ entry }`. Idempotente si ya está enlazado a
  ese concierto. **400** `CONCERT_LINK_INVALID` (no coincide, o el recuerdo está enlazado a otro concierto) o
  `VALIDATION_ERROR`. **401** `AUTH_REQUIRED`. **404** `CONCERT_NOT_FOUND` (recuerdo ajeno, inexistente o id mal formado) o
  `SHARED_CONCERT_NOT_FOUND`. **409** `CONCERT_LINK_CONFLICT` (ya tiene otro recuerdo en ese concierto).
- `DELETE /api/me/concerts/{id}/link`: desvincula sin borrar el recuerdo y descarta ese concierto como sugerencia.
  **200 OK:** `{ entry }`. Idempotente. **401**, **404** como arriba.
- `POST /api/me/concerts/{id}/dismissals` con `{ concertId }`: "No es este". **204**. Idempotente. **400**
  `VALIDATION_ERROR`, **401**, **404** como arriba.

Páginas: `/{locale}/tour/{segment}` (gira; 404 si no tiene conciertos visibles). La página de un concierto muestra su gira
y su festival; la de un festival, sus días y escenarios y el cartel reunido.

### `POST /api/concerts/{id}/report`

Reporta un concierto que quien reporta puede ver. **Body:** `{ reason: "did_not_happen" | "duplicate" | "wrong_data",
details? (≤500) }`. **201 Created:** `{ report: { id } }`; **200 OK** con `{ report: null }` si ya tenía uno abierto.
**400** `VALIDATION_ERROR`. **401** `AUTH_REQUIRED`. **404** `SHARED_CONCERT_NOT_FOUND`.

### Moderación de conciertos

- `PATCH /api/moderation/content/concert/{id}` con `{ action: "hide" | "restore", reason }`: oculta, o restaura a
  confirmado (si es de MusicBrainz o alguna vez se confirmó) o a por confirmar. Resuelve sus reportes abiertos. **400**
  `CONCERT_MERGE_INVALID` al restaurar uno fusionado.
- `POST /api/moderation/concerts/{id}/merge` con `{ targetId, reason }`: fusiona el concierto en `targetId`. **200 OK:**
  `{ ok: true, moved, unlinked }`. **400** `CONCERT_MERGE_INVALID` (el mismo, destino oculto u origen ya fusionado).
  **403** sin permiso de moderación. **404** `SHARED_CONCERT_NOT_FOUND`.
- `GET /api/moderation/reports` acepta `targetType=concert`; cada reporte trae `reasonCode` (nulo fuera de conciertos) y
  `concert: { id, name, eventDate, status, source }`.

## Wishlist de colección (`add-collection-wishlist`)

Señal prospectiva ("quiero conseguir este álbum"), independiente de la colección física
(`collection_entry`): tener una entrada en una no impide tener el álbum en la otra, y viceversa.
A diferencia de `collection_entry`, `format` es **opcional** (`null` = "cualquier formato"). Sin
lectura por `username`; desde `expand-feed-coverage` (migración `0061`) cada entrada tiene
`audience` (`private` · `followers` · `public`), que solo decide si su alta aparece en el feed de
seguidos (`GET /api/me/feed`, `kind: "wanted"`). Las entradas anteriores a `0061` quedaron
`private`. Mismo vocabulario
cerrado de `format`/`attributes` que la colección física. **No es un toggle idempotente:** `POST`
siempre crea entradas nuevas, y se permiten varias entradas por álbum sin deduplicar.

Forma de `entry`: `{ id, format, attributes: [...], note, audience, createdAt, updatedAt, owned?,
album: { id, title, coverThumbUrl, artistId, artistName, year? } }`. Aditivos en `redesign-collection-views`:
`album.year` (como en la colección) y `owned`, las copias del mismo álbum en la colección del dueño
(`[{ format, attributes }]`, la más reciente primero), que solo trae el listado propio (`GET`).

### `POST /api/me/collection/wanted`

Crea una o varias entradas de deseo para un mismo álbum en una sola operación (transacción
atómica). **Body:** `{ releaseGroupId, entries: [{ format?, attributes?, note? }] (1..10),
audience? }` — una audiencia para todo el lote; sin ella, la audiencia por defecto del usuario o
`followers` (`default-audience`).
**201 OK:** `{ entries: [...] }`. **400** con `VALIDATION_ERROR` si el lote está vacío, supera 10
variantes, `audience` no es válida, o alguna variante tiene un `format`/`attribute` fuera del
vocabulario, un atributo de vinilo con un `format` que no es `vinyl` (sin `format` se admiten todos) o una
`note` de más de 140 caracteres (ninguna entrada del lote se crea). **404** con `ALBUM_NOT_FOUND` si el
álbum no existe.

### `GET /api/me/collection/wanted?page=&pageSize=&q=&sort=`

Wishlist propia paginada. `q` busca con el mismo criterio que `GET /api/me/collection`
(título y artista, sin tildes ni signos); `sort` es `recent` (default) o `alpha`. **200 OK:**
`{ entries: [...], page, pageSize, hasNext, total }`, donde `total` (aditivo en
`redesign-collection-header-toolbar`) es la cantidad de entradas del usuario sin filtros ("Busco N" en
`/me/collection`). **400** con `VALIDATION_ERROR` si la paginación o el orden no son válidos.

### `PATCH /api/me/collection/wanted/{entryId}`

Modifica `format`, `attributes`, `note` o `audience` de una entrada de deseo propia. Al menos un campo
obligatorio. `format: null` vuelve la entrada a "cualquier formato"; `note: null` limpia la nota.

**Body:** `{ format?, attributes?, note?, audience? }`. **200 OK:** `{ entry }`. **400** con
`VALIDATION_ERROR` si los `attributes` enviados incluyen uno de vinilo y el formato resultante es otro que
`vinyl` (con `format: null` se admiten todos). Si se cambia solo `format`, los atributos que dejan de aplicar
se quitan. **404** con `WANTED_ENTRY_NOT_FOUND` si no existe o no es del usuario.

### `DELETE /api/me/collection/wanted/{entryId}`

Borra una entrada de deseo propia. **204.** **404** con `WANTED_ENTRY_NOT_FOUND`.

## Moderación

### `POST /api/moderation/reports`

Requiere sesión. Crea un reporte pendiente sobre un comentario, una reseña, el perfil de un usuario, un enlace «Escuchar» o un elemento propio de
una tier list.

**Body:** `{ targetType: "comment" | "review" | "user" | "listen-link" | "tier-item", targetId, reason }`. Un `tier-item` solo se reporta si se está
mostrando, en una tier list que no es privada ni está oculta (si no, `404 LAMINA_NOT_FOUND`), y nunca el propio (`400 VALIDATION_ERROR`).
**201:** `{ report }` cuando se crea un reporte nuevo. **200:** `{ report: null }` cuando ya existe
un reporte pendiente del mismo usuario sobre el mismo objetivo. **400** con `VALIDATION_ERROR` para
un body inválido (o un auto-reporte de perfil), **404** con `COMMENT_NOT_FOUND`/`REVIEW_NOT_FOUND`/
`USER_NOT_FOUND` si el objetivo no existe y **401** con `AUTH_REQUIRED` sin sesión.

La asignación y revocación de roles continúa siendo una operación interna; las acciones de
ocultar/restaurar contenido, aplicar restricciones sociales y gestionar listas editoriales se
exponen en las superficies protegidas descritas abajo.
## Moderación y administración editorial

### `GET /api/moderation/reports`

Requiere `moderation.review_content`. Devuelve reportes paginados; acepta `status` (`pending` |
`resolved` | `dismissed`, default `pending`), `targetType` (`comment` | `review` | `user` | `concert` | `listen-link` | `tier-item`), `page`
y `pageSize` (máx. 50). La respuesta contiene `reports`, `status`, `page`, `pageSize` y `hasNext`. Un reporte de `tier-item` trae `tierItem`:
`{ id, name, imageTitle, imageUrl, hidden, imageHidden, list: { title, href } }` (la imagen llega aunque esté retirada: es lo reportado).
Un `reportId`, `targetId` o `userId` no-UUID devuelve `400 VALIDATION_ERROR` (o `INVALID_TARGET`
en el endpoint de contenido).

### `PATCH /api/moderation/reports/[reportId]`

Requiere `moderation.review_content`. Recibe `{ "status": "resolved" | "dismissed" }` y actualiza
el actor y la fecha de resolución. Solo puede resolver/descartar un reporte `pending` (uno ya
resuelto o descartado devuelve `404 MODERATION_REPORT_NOT_FOUND`). Cada resolución o descarte
registra una fila de auditoría `moderation_action` (`report_resolve` / `report_dismiss`).

### `PATCH /api/moderation/content/[targetType]/[targetId]`

Requiere `moderation.review_content`. `targetType` es `comment`, `review`, `list`, `concert`, `league`, `live`, `listen-link` o `tier-item`; recibe
`{ "action": "hide" | "restore", "reason": "string" }`. Un `tier-item` admite además `hide_image` y `restore_image` (retirar o restaurar solo su
imagen: queda como ficha de texto); en otro objetivo son `400 VALIDATION_ERROR`. Ocultar un `tier-item` o retirar su imagen resuelve sus reportes
abiertos. El objetivo inexistente devuelve
`404 COMMENT_NOT_FOUND` / `REVIEW_NOT_FOUND` / `LIST_NOT_FOUND`.

### `GET|POST /api/moderation/restrictions`

Requiere `moderation.suspend_social`. `GET` lista restricciones y acepta `userId` (no-UUID →
`400 VALIDATION_ERROR`). `POST` recibe `{ "userId": "uuid" }` **o** `{ "identifier":
"username|email" }` (se resuelve server-side), más `{ "reason": "string", "expiresAt": "ISO-8601"
}`. Usuario inexistente → `404 USER_NOT_FOUND`. Si faltan ambos `userId` e `identifier`, o llegan
los dos, la respuesta es `400 VALIDATION_ERROR`.

### `DELETE /api/moderation/restrictions/[restrictionId]`

Requiere `moderation.suspend_social` y revoca una restricción social activa. Si la restricción no
existe o ya fue revocada devuelve `404 RESTRICTION_NOT_FOUND`.

### `GET /api/admin/editorial/lists`

Requiere `editorial.author`. Devuelve las listas administrables de la **cuenta curadora
`@exploracion`** (las listas generales de `/explore`); las listas personales de otros usuarios no
aparecen ni pueden publicarse. Cada lista incluye `author` (la persona que la creó, o `null` para
listas legadas) y `state` (`draft` | `submitted` | `published` | `withdrawn` | `personal`). Acepta
`status=draft|submitted|published|withdrawn`: `draft` filtra borradores nunca publicados sin
propuesta, `submitted` los propuestos para revisión, `published` las oficiales y `withdrawn` las
retiradas por un administrador.

### `POST /api/admin/editorial/lists`

Requiere `editorial.author`. Recibe `{ entityType, title, description? }` y crea un **borrador**
propiedad de `@exploracion`, con audiencia `public` y autoría registrada. Devuelve `{ list }` con
`201`.

### `PATCH /api/admin/editorial/lists/[listId]`

Requiere `editorial.author`. Recibe `{ title?, description? }` y edita un borrador nunca publicado
(la audiencia se fuerza a `public`). Devuelve `{ list }`. Una lista personal, publicada o retirada
responde `404 LIST_NOT_FOUND`.

### `DELETE /api/admin/editorial/lists/[listId]`

Requiere `editorial.author`. Borra un borrador que nunca fue publicado ni retirado (responde `204`).
Una lista personal, publicada o retirada responde `404 LIST_NOT_FOUND`. Sin permiso, `403`.

### `POST /api/admin/editorial/lists/[listId]/submit`

Requiere `editorial.author`. Propone un borrador para publicación (registra actor y fecha); no lo
publica. Responde `{ ok: true }`.

### `POST /api/admin/editorial/lists/[listId]/publish` · `POST /api/admin/editorial/lists/[listId]/withdraw`

Requieren `editorial.publish`. Publican o retiran una lista oficial de `@exploracion` (retirar deja
de mostrarla como contenido editorial, sin borrarla). Responden `{ ok: true }`. Publicar una lista
personal de otro usuario responde `404 LIST_NOT_FOUND`; sin `editorial.publish`, `403`.

### `POST|PUT /api/admin/editorial/lists/[listId]/items` · `DELETE /api/admin/editorial/lists/[listId]/items/[itemId]`

Requieren `editorial.author`. `POST` agrega un `{ target: { type, id } }` a un borrador, `PUT`
recibe `{ itemIds }` y reordena, `DELETE` quita un ítem. Devuelven `{ list }` (el detalle actualizado).

### `GET /api/admin/editorial/featured`

Requiere `editorial.author`. Devuelve `{ featured, eligible }` (cambio `manage-explore-featured-console`,
ADR 0034). `featured` lista **todas** las filas de `user_list_featured` (curadas y generadas por plantilla),
en el orden del riel y con las vencidas al final: `listId`, `title`, `source` (`curated` | `template`), `group`
(`curated` | `automatic`: grupo del panel de la consola, **no** un riel público —el riel es uno solo, ADR 0038),
`templateKey`, `periodKey`, `family` (`ephemeris` | `awards` | `releases` | `discovery` | `rankings`),
`rank`, `weight`, `startsAt`, `expiresAt`, `itemCount`, `orderable` (vigente o
programada) y `status` (`in_rail` | `beyond_limit` | `own_section`: la portada no la muestra porque su regla ya tiene sección | `scheduled` | `expired` | `withdrawn` | `hidden` |
`not_public` | `empty`). `status` se evalúa contra el **tope único** del riel, contando curadas y generadas juntas. `eligible` son las listas que se pueden destacar (`{ id, title }`): oficiales publicadas de
`@exploracion`, de álbumes, públicas y visibles, aún sin fila destacada.

### `POST /api/admin/editorial/featured`

Requiere `editorial.publish`. Recibe `{ listId, family, startsAt?, expiresAt?, weight? }` (`family` obligatoria
desde el ADR 0038: `ephemeris` | `awards` | `releases` | `discovery` | `rankings`; fechas ISO 8601 con
huso; `weight` 0–1000) y destaca una lista. Devuelve `{ ok: true }` con `201`. Errores: `404 LIST_NOT_FOUND`,
`409 FEATURE_NOT_ELIGIBLE` (no es de `@exploracion`, no es de álbumes, no es pública o está oculta),
`409 FEATURE_NOT_PUBLISHED` (no es oficial o fue retirada), `400 VALIDATION_ERROR` (`expiresAt` ≤ `startsAt`,
o `family` ausente o desconocida).
Si la lista ya estaba destacada solo aplica la vigencia y el peso dados (idempotente). Registra `feature`
en `editorial_action`.

### `PATCH /api/admin/editorial/featured/[listId]` · `DELETE /api/admin/editorial/featured/[listId]`

Requieren `editorial.publish`. `PATCH` recibe `{ startsAt?, expiresAt?, weight? }` (al menos uno;
`expiresAt: null` quita el vencimiento) y devuelve `{ ok: true }`. `DELETE` quita la colección de las
destacadas (`204`): una **curada** pierde su fila; una **generada** vence ahora (para que no vuelva se pausa
su plantilla). Sin fila destacada, `404 FEATURED_NOT_FOUND`. Registran `feature` / `unfeature`.

### `PUT /api/admin/editorial/featured/order`

Requiere `editorial.publish`. Recibe `{ listIds }`: el conjunto **completo** de filas vigentes o programadas
(`orderable`), sin distinguir el origen, de la primera a la última. Desde el ADR 0038 **ya no recibe `group`**: el
orden es una secuencia única sobre las curadas y las generadas, así que reordenar mueve también las automáticas. Es
atómico: asigna `weight` descendente y `rank` consecutivo, y responde
`409 FEATURED_ORDER_CONFLICT` si el conjunto enviado difiere del vigente (o repite ids). Devuelve `{ ok: true }`.

### `GET /api/admin/editorial/templates`

Requiere `editorial.author`. Devuelve `{ templates }` con, por plantilla: `key`, `paused`, `pausedAt`,
`lastRun` (`status`, `startedAt`, `finishedAt`, `itemCount`, `error`), `lastSuccessAt`, `lastItemCount` (álbumes que
cumplió la regla en la última corrida exitosa; si es menor que `MIN_ALBUMS_FOR_SECTION` no se crea colección), `nextDueAt` y
`current` (la colección vigente: `listId`, `title`, `periodKey`, `inRail`).

### `POST /api/admin/editorial/templates/[key]/pause` · `.../resume` · `.../run`

Requieren `editorial.publish`. `pause` marca la plantilla como pausada (no se regenera por visita ni por
script) y retira del riel su colección vigente; `resume` la reanuda y devuelve al riel la colección de su
período vigente; ambas responden `{ ok: true }`. `run` fuerza la regeneración **en segundo plano** (respeta el
lock de corridas) y responde `202 { ok: true }`. Una clave desconocida responde `404 TEMPLATE_NOT_FOUND`.

Ninguno de estos endpoints borra la lista subyacente salvo el `DELETE` de un borrador nunca
publicado. Un `listId` o `itemId` no-UUID devuelve `404`.

Todos estos endpoints devuelven el formato uniforme `{ error, code }` ante errores y no exponen
credenciales, roles internos ni datos privados innecesarios.

## Notificaciones (cambios `add-notifications-core`, `add-notification-milestones-and-releases` y `add-notification-digest-and-awards`)

Bandeja de entrada dentro de la aplicación. Salvo la baja del resumen, todas las rutas requieren sesión
(`401 AUTH_REQUIRED` sin ella) y derivan la persona de la sesión: ningún body ni query acepta un
destinatario, así que una clave de entrada de otra persona no cambia nada. Las notificaciones se
materializan al emitir (ADR 0045 y ADR 0046) y se leen con los filtros de privacidad de
`docs/05-features/notifications.md`: actores desactivados, bloqueos en cualquier dirección, respuestas
o raíces ocultas, listas ocultas y discos retirados de la discografía quedan fuera; las de moderación
están exentas. Los premios se filtran al leer: la entrada solo existe mientras la persona siga a algún
artista de la ceremonia.

### `GET /api/me/notifications?tab=&cursor=&tz=`

Entradas agrupadas, de la más reciente a la más antigua (20 por página).

- `tab` — `for_you` (por defecto) o `releases`. `for_you` reúne la Fase 1 y los hitos; `releases`, los
  tres tipos de lanzamiento. Cualquier otro valor responde `400 VALIDATION_ERROR`.
- `cursor` — opaco: el `nextCursor` de la respuesta anterior. Uno mal formado responde
  `400 VALIDATION_ERROR`.
- `tz` — zona IANA opcional: parte los seguidores por día local (UTC sin ella). Desconocida →
  `400 VALIDATION_ERROR`.

**200 OK:** `{ groups: [NotificationGroup], nextCursor: string | null }`. `NotificationGroup`:
`{ id, kind, lastAt, unread, eventCount, actorCount, actors: [{ id, username, displayName, avatarUrl }],
target }`. `kind` ∈ `comment_reply` · `thread_reply` · `new_follower` · `follow_request` ·
`follow_accepted` · `moderation` · `comment_like_milestone` · `list_save_milestone` · `artist_release` ·
`artist_release_announced` · `artist_single` · `artist_award_nomination` · `artist_award_win`. `id` es la
clave que acepta `POST /read`. `actors` trae como mucho dos personas; `actorCount` permite escribir "y N
personas más". Los hitos, los lanzamientos y los premios no tienen actor: `actors` vacío y `actorCount` 0.
Los dos tipos de premio comparten una sola entrada por ceremonia (prefiere la victoria). `target` es uno
de:

- `{ type: "thread", subject, subjectId, subjectName, subjectArtistName, rootId }` — respuestas
  (`comment_reply`, `thread_reply`) en un artista, un álbum o una canción; mismos campos que el hito de likes, con
  `rootId` siempre presente (cambio `add-album-song-comment-replies`).
- `{ type: "profile", username }` — seguimientos.
- `{ type: "moderation", action, contentType, reason }` — moderación.
- `{ type: "comment", subject, subjectId, subjectName, subjectArtistName, rootId, milestone }` — hito de
  likes; `subject` ∈ `artist` · `album` · `song` (página donde vive el comentario), `subjectName` es el
  nombre del artista o el título del disco / la canción, `subjectArtistName` el artista principal del disco
  o la canción (`null` en un artista), `rootId` la raíz del hilo (las tres páginas tienen
  hilos) y `milestone` el más alto del grupo.
- `{ type: "list", listId, title, isCamino, milestone }` — hito de guardados; `isCamino` decide entre
  `/me/lists/<id>` y `/me/caminos/<id>`.
- `{ type: "release", releaseGroupId, title, artistName, category, releaseDate, coverUrl }` —
  lanzamientos; `category` ∈ `album` · `ep` · `single`, `releaseDate` es `YYYY-MM-DD` o `null` si el
  disco solo tiene año, y `coverUrl` es la miniatura de 250 px o `null`.
- `{ type: "award", ceremonyId, awardSlug, awardName, year, isHallOfFame, artistName, artistCount, count }`
  — premios. `awardName` es el slug del premio (la interfaz lo localiza con `awards.names.<slug>` y cae al
  slug), `artistName` el primer artista seguido y `artistCount` cuántos están involucrados; `count` suma
  las nominaciones (o los premios, si la entrada es una victoria) de esos artistas. `isHallOfFame` decide
  entre `/awards/<slug>/<year>` y `/hall-of-fame/<slug>/<year>`.

o `null` si el grupo no puede construir su destino.

La poda de retención (leídas de más de 90 días y cualquiera de más de 180) corre en `after()`, después
de responder: no depende de un proceso operativo.

### `GET /api/me/notifications/count?tz=`

**200 OK:** `{ count, newReleases }`.

- `count` — entradas de "Para ti" con al menos una notificación sin leer creadas desde la última vez
  que se abrió la bandeja. La interfaz muestra como mucho "9+". Nunca suma lanzamientos.
- `newReleases` — booleano: hay novedades de "Novedades" sin leer desde su propia marca. La pestaña
  muestra un punto, sin cifra.

### `PUT /api/me/notifications/seen?tab=`

Marca la pestaña como vista: el contador de "Para ti" (o el punto de "Novedades") vuelve a 0 y las
entradas siguen sin leer. `tab` acepta `for_you` (por defecto) y `releases`; otro valor responde
`400 VALIDATION_ERROR`. Las dos marcas son independientes. **200 OK:** `{ ok: true }`.

### `POST /api/me/notifications/read?tz=`

**Body:** `{ groupKeys: string[] }` (1–100 claves) **o** `{ all: true }`. Marca leídas esas entradas, o
todas las del usuario (de las dos pestañas). `tz` es el mismo del listado: una clave
`followers:<aaaa-mm-dd>` identifica el día local. **200 OK:** `{ ok: true }`. Las dos formas a la vez,
ninguna, o un día inválido responden `400 VALIDATION_ERROR`.

### `GET|PUT /api/me/notification-preferences`

`GET` **200 OK:** `{ preferences, emailDigest, emailVerified }`.

- `preferences` trae las **trece** claves del contrato: las once desactivables (`comment_reply`,
  `thread_reply`, `new_follower`, `follow_accepted`, `comment_like_milestone`, `list_save_milestone`,
  `artist_release`, `artist_release_announced`, `artist_single`, `artist_award`, que gobierna los dos
  tipos de premio, y `year_in_discs`, la invitación de diciembre) y las dos fijas (`follow_request` y `moderation`, siempre `true`; la interfaz las
  muestra como texto, no como interruptor). El valor es el **efectivo**: la fila guardada si existe y,
  si no, el defecto del tipo. Defectos: activados `comment_reply`, `thread_reply`, `new_follower`,
  `follow_accepted`, `comment_like_milestone`, `artist_release`, `artist_award` y `year_in_discs`; desactivados
  `list_save_milestone`, `artist_release_announced` y `artist_single`.
- `emailDigest` — opt-in del resumen semanal por email; desactivado por defecto.
- `emailVerified` — hay email verificado. Sin él, la interfaz deshabilita el interruptor y ofrece
  verificarlo.

`PUT` **body:** `{ preferences?: { <kind>?: boolean }, emailDigest?: boolean }` — cambio parcial; al
menos uno de los dos campos. Un tipo fijo (`follow_request`, `moderation`) responde
`400 VALIDATION_ERROR`, igual que una clave desconocida (`artist_award_nomination` y `artist_award_win`
tampoco son claves: se usa `artist_award`). Volver al defecto del tipo borra la fila: solo se guarda lo
que difiere. Activar `emailDigest` sin el email verificado responde `409 EMAIL_NOT_VERIFIED` y no cambia
nada; desactivarlo siempre se permite. **200 OK:** los tres campos completos. Una preferencia no borra
las notificaciones existentes.

### `POST /api/notifications/unsubscribe?token=`

Baja en un clic del resumen semanal (RFC 8058), la que invoca el cliente de correo desde la cabecera
`List-Unsubscribe`. **No requiere sesión** y el token firmado solo sirve para apagar
`notification_digest_enabled` de esa persona. **200 OK:** `{ unsubscribed: true }` (también si la cuenta
ya no existe: no distingue). Sin token, o con uno alterado o firmado con otro secreto, responde
`400 INVALID_UNSUBSCRIBE_TOKEN` y no cambia nada. Un `GET` sobre esta ruta no existe: el enlace del
cuerpo del correo abre la página de confirmación, que es quien hace el `POST`.

## Láminas (cambios `add-top-n-lamina-phase1`, `add-top-n-lamina-phase2` y `add-tier-list-lamina-phase1` a `phase3`)

Todas con sesión. `LAMINA_NOT_FOUND` (404) si no existe o no es propia. Hacer pública exige que no haya suspensión social
(`SOCIAL_SUSPENSION_ACTIVE`).

- `GET /api/me/cards` → `{ laminas }`. `POST` con `{ title, format, entityType, audience?, targetIds? }` → `201 { lamina }`. `format`: `top5`,
  `top10`, `grid9`. `entityType`: `release-group`, `recording`. `targetIds` (de 1 a 10, en orden) son los ítems elegidos desde una fuente: la
  Lámina nace `private` y mandar además `audience` es `VALIDATION_ERROR`, igual que pasar del tope del formato.
- `GET|PATCH|DELETE /api/me/cards/[id]`. `PATCH` con `{ title?, format?, audience?, showScores? }`. Un formato con menos lugares quita los
  últimos ítems.
- `POST /api/me/cards/[id]/items` con `{ targetId }` o `{ targetIds }` (de 1 a 10): agrega al final, en orden, omite lo que ya está y no cambia la
  audiencia. `VALIDATION_ERROR` si no entra (un lote se agrega entero o no se agrega); `LIST_TARGET_INVALID` (404) si un objetivo no existe.
- `PUT /api/me/cards/[id]/items` con `{ itemIds }`: reordena; debe traer exactamente los ítems de la Lámina.
- `DELETE /api/me/cards/[id]/items/[itemId]`.
- `GET /api/me/cards/sources?source=&entityType=&tz=` → `{ years, decades, listenYears, genres, artists, lists }`. `source`: `ratings`, `favorites`,
  `list`. Solo lo que la fuente tiene: hasta 20 géneros (con sus ancestros) y 200 artistas, de mayor a menor presencia; `source=list` trae solo `lists`,
  las propias del tipo y con ítems.
- `GET /api/me/cards/candidates?source=&entityType=&tz=&year=&decade=&listenYear=&genre=&artist=&list=&limit=` → `{ candidates }`, hasta `limit` (de 1 a
  50, 30 por defecto; la tier list pide 50), cada uno con
  `{ target, score }`. Orden: valoraciones, de mejor a peor; favoritos, por la nota propia y después del más reciente; lista, por su orden.
  `VALIDATION_ERROR` con `year` y `decade` juntos, sin `list` en esa fuente o con filtros en ella. `list` ajena: `LIST_NOT_FOUND`; de otro tipo:
  `VALIDATION_ERROR`. Un `genre` desconocido devuelve una lista vacía.

**Tier list** (`add-tier-list-lamina-phase1`): las mismas rutas, con la respuesta `{ tierList }` en lugar de `{ lamina }`. `tierList` trae
`{ id, kind: 'tier', title, entityType, instrument, audience, updatedAt, showScores, showTitles, labels, tiers, tray }`: siete etiquetas, siete niveles de S a F (cada uno, ítems en
orden con `{ id, position, target, score, custom, bands }`) y la bandeja, que solo llega a su dueño. `instrument` es el de una tier list de músicos (nulo en
las demás). `custom` es `{ imageTitle, hidden, imageHidden, hasImage }` en un elemento propio (nulo en los demás): su `target` es `{ id, title, artistName:
null, coverThumbUrl }` con el id del elemento, su nombre y su imagen (nula sin imagen o con la imagen retirada). `bands`, en un músico, son hasta dos bandas
donde toca el instrumento (vacío en los demás). Un elemento oculto por la moderación solo llega a su dueño, con `hidden: true`.

- `POST /api/me/cards` con `{ kind: 'tier', title, entityType, instrument?, source }` → `201 { tierList }`. `entityType`: `release-group`, `recording`,
  `artist` o `custom` (add-tier-list-kinds); `instrument` (`guitar` | `bass` | `drums` | `keyboards` | `vocals`, solo con `artist`) hace una de músicos. `source`:
  - `{ type: 'discography', artistId }` (discos): la sección principal del artista, hasta 50, primero los valorados.
  - `{ type: 'album', releaseGroupId }` (canciones): las pistas de la edición representativa en orden, sin repetir una grabación, hasta 50.
  - `{ type: 'picked', targetIds }` (los dos tipos): de 1 a 50 objetivos elegidos en la vista previa de valoraciones o de una lista.
  - `{ type: 'lamina', id, copyLabels? }` ("Arma la tuya", `add-tier-list-lamina-phase3`): los ítems en niveles de otra tier list, en su orden, leída con
    las reglas de su página pública (nunca su bandeja ni sus notas). `copyLabels` (`false` por defecto) copia sus siete etiquetas. Propia, que no se puede
    ver o que no es una tier list: `LAMINA_NOT_FOUND`; de otro tipo (o de músicos de otro instrumento): `VALIDATION_ERROR`. Desde una personalizada copia
    los nombres y los textos de sus elementos visibles, sin imágenes, como elementos nuevos, todos a la bandeja.
  - `{ type: 'members', artistId }` (artistas y músicos): los integrantes de la banda; en músicos, solo quienes tocan ese instrumento.
  - `{ type: 'followed' }` (artistas): los artistas que sigue el dueño, hasta 50, los últimos primero.
  - `{ type: 'instrument' }` (músicos): los más conocidos de ese instrumento.
  - `{ type: 'empty' }` (artistas, músicos y personalizada; la única de una personalizada): nace vacía.

  Cada ítem cae en el nivel del tramo de la nota del dueño, que lee el servidor; sin nota, en la bandeja. Los músicos y los elementos propios no tienen
  nota: siempre a la bandeja. Nace `private`. `VALIDATION_ERROR` con una fuente que
  no corresponde al tipo, un objetivo que no existe o de otro tipo, un artista sin discos principales o un disco sin pistas.
- `GET /api/me/cards` lista las dos clases, con `kind` (`top` o `tier`) y `format` nulo en una tier list.
- `GET|PATCH /api/me/cards/[id]` de una tier list: `PATCH` con `{ title?, audience?, showScores?, showTitles?, tierLabels? }` (`showTitles`: títulos sobre las carátulas en la imagen para compartir, add-tier-list-titles); `tierLabels` son siete etiquetas de 1 a
  12 caracteres (`VALIDATION_ERROR` si no). `format` no aplica. `DELETE` es el mismo para las dos clases.
- `PUT /api/me/cards/[id]/tiers` con `{ tiers: string[][7], tray: string[] }` (ids de ítem) → `{ tierList }`. Seis niveles (un cliente anterior a `redesign-ratings-score-phase4`) →
  `VALIDATION_ERROR`, igual que seis etiquetas en el `PATCH`. Debe traer exactamente los ítems de la tier
  list; si no, `VALIDATION_ERROR` sin cambiar nada. Nunca toca valoraciones. En un Top N, `LAMINA_NOT_FOUND`.
- `POST /api/me/cards/[id]/items` con `{ targetId }` en una tier list → `{ tierList }`: lo agrega al final del nivel de la nota del dueño, o de la bandeja.
  Un repetido no cambia nada; pasar de 50, un objetivo inexistente o de otro tipo, o `{ targetIds }` responden `VALIDATION_ERROR`.
- `DELETE /api/me/cards/[id]/items/[itemId]` de una tier list → `{ tierList }`. `PUT /items` es solo del Top N (`LAMINA_NOT_FOUND`). En una personalizada,
  quitar un elemento lo borra con su imagen. En una de músicos, `targetId` debe ser una persona (una banda: `VALIDATION_ERROR`).
- **Elementos propios** (add-tier-list-kinds), solo en una personalizada propia (en otra tier list, `VALIDATION_ERROR`; ajena o inexistente,
  `LAMINA_NOT_FOUND`), todos → `{ tierList }`:
  - `POST /api/me/cards/[id]/custom-items` con `{ name, imageTitle? }` → `201`: al final de la bandeja. `name` de 1 a 80 caracteres, `imageTitle` de 1 a
    40 o nulo (nulo = la imagen usa el nombre). Pasar de 50 ítems: `VALIDATION_ERROR`.
  - `PATCH /api/me/cards/[id]/custom-items/[customId]` con `{ name?, imageTitle? }` (al menos uno; `imageTitle: null` vuelve a automático). No levanta una
    ocultación de la moderación.
  - `PUT /api/me/cards/[id]/custom-items/[customId]/image`, multipart con el campo `file` (JPG, PNG o WebP, hasta 10 MB), como el avatar: se guarda una
    miniatura cuadrada de 256 px sin metadatos y la anterior se borra. Errores del avatar: `IMAGE_UNSUPPORTED_FORMAT`, `IMAGE_TOO_LARGE` (413),
    `IMAGE_DIMENSIONS_EXCEEDED`, `IMAGE_DIMENSIONS_INSUFFICIENT` (menos de 64 × 64); 60 subidas cada 10 minutos por persona (`429 RATE_LIMITED`). Una
    imagen retirada por la moderación sigue retirada aunque se suba otra. `DELETE` en la misma ruta la quita.

**Cuadro** (`add-tournaments-phase1`, tramo B): las mismas rutas base, con la respuesta `{ bracket }`. `bracket` trae `{ id, kind: 'bracket', title,
entityType, size, tournamentId, audience, updatedAt, items, picks }`; cada ítem lleva `seed`, la nota del dueño (`score`, solo para él) y `face`
(`{ imageUrl, imageCredit: { author, license, sourceUrl, licenseUrl } | null, imageKind: "photo"|"cover", initials, color }`, `redesign-bracket-play`: foto de Commons solo con autor y licencia y sin
retirar, o carátula de hasta 250 px; sin imagen, iniciales sobre `color`; `imageKind` dice qué es `imageUrl`, y un artista sin foto con carátula propia trae esa carátula como `cover`, `add-artist-portrait-fallback`); `picks` son
`{ round, slot, winner, automatic }` (id de ítem), solo las vigentes. `tournamentId` es su torneo (`add-tournaments-phase2`).

- Cuadro de músicos (`add-musician-tournaments`): `instrument` (`guitar`, `bass`, `drums`, `keyboards`, `vocals`) es opcional al crear y solo
  con `entityType: 'artist'`; con él, un grupo o «varios artistas» entre los participantes es `VALIDATION_ERROR`, entran los primeros
  `targetIds` y ese orden es la siembra. El detalle trae `instrument` (nulo en los demás), y cada ítem `bands` (hasta dos bandas donde lo toca)
  y `score: null`.
- `GET /api/catalog/musicians?instrument=&page=` → `{ musicians: [{ id, name, bands }], hasMore }`, de 24 en 24, `page` de 1 a 20: sugerencias por
  instrumento según el catálogo guardado. Nunca sale a MusicBrainz. Otro `instrument` o `page` → `VALIDATION_ERROR`.
- `POST /api/me/game-entrants` (`redesign-game-creation-forms`) con `{ entityType, ids }` (de 1 a 80, sin repetidos en la respuesta) o
  `{ entityType: 'release-group' | 'recording', artistId }` (la discografía de un artista: los discos de la sección principal o sus canciones, hasta 300, con
  los mejor valorados siempre dentro) → `{ entrants: [{ id, title, artistName, face, score }] }`, en el orden pedido y sin los que no existen. `score` es la
  nota de quien pide. Exige sesión y no escribe nada suyo; por ids nunca sale a un proveedor. Un artista sin sincronizar se trae de MusicBrainz, como al
  crear el cuadro desde él: puede responder sus errores. Mal formado → `VALIDATION_ERROR`.
  Dos formas más (`add-tournament-entrant-sources`): `{ entityType, awardEditionIds: [...] (de 1 a 60), winnersOnly? }` carga los nominados (en el orden
  curado) o, con `winnersOnly`, los ganadores de esas ediciones de categoría, de la ceremonia más reciente a la más antigua; solo los resueltos contra el
  catálogo, sin repetidos, y una categoría de otro tipo → `VALIDATION_ERROR`. `{ entityType, listId }` carga una lista oficial publicada del tipo, en su
  orden; si no lo es → `LIST_NOT_FOUND` (404). En ambas, hasta 300.
- `GET /api/me/game-sources/awards` (`add-tournament-entrant-sources`) → `{ awards: [{ slug, kind, ceremonies: [{ id, year }] }] }`, las ceremonias de la más
  reciente a la más antigua. Con `?ceremonyId=` → `{ categories }` de esa ceremonia con 4 o más nominados resueltos; con `?awardSlug=` → `{ categories }` con 4 o
  más ganadores resueltos entre todas sus ceremonias. Cada categoría: `{ editionIds, key, name: { es, en }, entityType, tier, entrants }`; en el orden de la
  página del premio. Los dos parámetros juntos o mal formados → `VALIDATION_ERROR`.
- `GET /api/me/game-sources/lists?type=` → `{ lists: [{ id, title, count }] }`: las listas oficiales publicadas del tipo con 4 o más ítems, las más recientes
  primero (hasta 200). Otro `type` → `VALIDATION_ERROR`. Las dos rutas exigen sesión y solo leen datos públicos.
- `POST /api/me/game-entrants` con `{ entityType: 'recording', albumId }` (`add-versus-albums`) → las canciones de la edición representativa de un disco, en su
  orden, con `durationSec` y `house` (la nota media de la casa) además de `score`. Si faltan las pistas, las trae de MusicBrainz y puede responder sus errores.
- `POST /api/me/game-entrants` con `{ entityType: 'release-group', versusArtistId }` (`add-versus-artists`) → los discos principales de un artista, por año; con
  `entityType: 'recording'`, hasta 10 canciones propuestas de los que tienen pistas guardadas (vacío si no hay ninguno). Con `{ entityType: 'recording', ids,
  versus: true }`, esas canciones para editar los cruces. Las tres, y la de un disco, suman `house` y `artistIds` (los artistas acreditados); los discos, `ep`.
- `GET /api/me/game-sources/versus?mode=&a=&b=` (`add-versus-albums`, `add-versus-artists`) → `{ versus: { id, title, plays } | null, tones: { a, b } }`: el duelo «Canción por canción»
  público más jugado entre los dos discos o artistas, en cualquier orden y de ese `mode` (`albumSongs`, `artistSongs`, `artistAlbums`), y el color de cada lado
  (`{ color, ink }`). Exige sesión. Ids repetidos o mal formados, u otro `mode` →
  `VALIDATION_ERROR`.
- `GET /api/me/game-entrants/suggestions?type=` → `{ entrants }`, hasta 12 del tipo (`artist`, `release-group`, `recording`): lo mejor valorado y después los
  favoritos de quien pide, solo de la base propia. Otro `type` → `VALIDATION_ERROR`.
- `POST /api/me/cards` con `{ kind: 'bracket', title, entityType, instrument?, layout?, source }` → `201 { bracket }`. `entityType`: `artist`, `release-group` o `recording`.
  `size` ya no se pide (`add-bracket-byes`): el cuadro de eliminación directa es la menor potencia de 2 que contiene a los participantes
  (hasta 64, con pases directos) y el de grupos el mayor que cabe. Si llega, debe ser 4, 8, 16, 32 o 64 (otro → `VALIDATION_ERROR`) y se ignora. `source`: `{ type: 'discography', artistId }` (discos de la sección principal o, en un cuadro de canciones, sus canciones; no de artistas) o `{ type: 'picked', targetIds }` (de 1 a
  64). Con más de 64 entran los mejor valorados; con menos de 4 participantes (8 en grupos), `VALIDATION_ERROR`. Nace `private`; no pide la comprobación social.
- `POST /api/me/cards` de un cuadro acepta `official: true` (`add-official-tournaments`, ADR 0093): lo arma como torneo oficial, un cuadro de la cuenta
  curadora sin publicar, y exige `editorial.publish` (`ROLE_REQUIRED` si no). `BracketDetail.official` indica si lo es, y `BracketDetail.withdrawn` si está retirado (privado después de haberse publicado; siempre `false` fuera de los oficiales).
- `POST /api/admin/editorial/tournaments/[id]/publish` y `.../withdraw` (`editorial.publish`) → `200 { bracket }`: lo hacen público o lo retiran y dejan su
  rastro en `editorial_action`. Un cuadro que no es un torneo oficial → `LAMINA_NOT_FOUND` (404). En un cuadro oficial, `PATCH /api/me/cards/[id]` con `audience` →
  `VALIDATION_ERROR`; un admin lo lee y cambia título, siembra y participantes por las mismas rutas `/api/me/cards/[id]…`, y no puede jugarlo. Borrarlo tiene su propia ruta:
- `DELETE /api/admin/editorial/tournaments/[id]` (`add-official-tournament-delete`, `editorial.publish`) → `204`: borra un torneo oficial **no publicado** en el que **nadie más tiene
  cuadro** (cuadro oficial con participantes y elecciones, y torneo con entradas) y deja una fila en `official_tournament_deletion`. Publicado →
  `OFFICIAL_TOURNAMENT_PUBLISHED` (409); con el cuadro de otra cuenta, público o privado → `OFFICIAL_TOURNAMENT_PLAYED` (409), sin tocar nada; sin permiso →
  `ROLE_REQUIRED`; un cuadro que no es un torneo oficial → `LAMINA_NOT_FOUND` (404).
- `GET /api/me/cards` lista los cuadros con `kind: 'bracket'`, `format` nulo y `size`.
- `GET|PATCH|DELETE /api/me/cards/[id]` de un cuadro: `PATCH` con `{ title?, audience? }`; abrir la audiencia respeta la suspensión social.
- `PUT /api/me/cards/[id]/seeds` con `{ itemIds }` (de 4 a 64): la nueva siembra; debe traer exactamente los ítems del cuadro (`VALIDATION_ERROR` si no).
- `layout: 'winner_stays'` («El que gana sigue», `add-winner-stays-format`, ADR 0098): admite de 4 a 64 participantes sin completar un tamaño (`size` es su número) y
  `entryOrder?` (`random` por defecto, `strong_last` o `manual`). Con `instrument` u `official` → `VALIDATION_ERROR`. `BracketDetail.layout` y
  `BracketDetail.entryOrder` (nulo en los demás formatos) lo dicen; `items` va en el orden de entrada. El duelo *i* es `{ round: i, slot: 0 }`; cambiar uno borra
  todos los posteriores. `PUT …/seeds` → `VALIDATION_ERROR`; `PUT …/participants` vuelve a ordenar según `entryOrder`.
- `layout: 'versus'` («Canción por canción», `add-versus-albums` y `add-versus-artists`, ADR 0099 y 0100): `{ kind: 'bracket', layout: 'versus', title, source: { type: 'versus',
  mode, sideIds: { a, b }, targetIds } }`, con `targetIds` de a pares (A, B, A, B…), de 6 a 40. `mode` dice qué son los lados y los participantes:
  `albumSongs` (discos, por canciones), `artistSongs` (artistas, por canciones) o `artistAlbums` (artistas, por discos). `VALIDATION_ERROR` si los lados son el
  mismo, si un participante no es de su lado, es de los dos o se repite. `BracketDetail.versus` (nulo en los demás) trae `mode`, los dos lados con su color y `tieSide`. El cruce *i* es
  `{ round: 1, slot: i }` y cambiar uno no borra otros; `automatic: true` lo salta sin sumar. `PUT …/seeds` → `VALIDATION_ERROR`; `PUT …/participants` recibe los
  pares y puede cambiar cuántos son. `PUT …/picks` acepta `tieSide?` (`a` o `b`, también solo): sin empate con todo resuelto → `VALIDATION_ERROR`.
- `PUT /api/me/cards/[id]/participants` con `{ targetIds }` (de 4 a 64, ids del catálogo en orden de siembra) → `200 { bracket }` (`add-bracket-byes`):
  cambia los participantes antes de jugar y recalcula el tamaño. `VALIDATION_ERROR` si el cuadro tiene elecciones, si no es el de origen de su
  torneo, si otro cuadro juega ese torneo, si hay repetidos o de otro tipo (o grupos en un cuadro de músicos) o, en grupos, si cambia el número;
  `LAMINA_NOT_FOUND` si no es un cuadro propio. El detalle suma `editsParticipants`: si se puede ahora. Con pases directos, `items` trae menos
  que `size` y los cruces de primera ronda sin rival no se eligen.
  Si cambia, borra las elecciones.
- `PUT /api/me/cards/[id]/picks` con `{ picks }` (de 1 a 63), aplicadas en orden: cada ganador debe llegar a su cruce (`VALIDATION_ERROR` si no, sin cambiar
  nada); cambiar una borra las posteriores que dependían de ella. `DELETE /api/me/cards/[id]/picks` borra todas. Cada elección puede llevar `automatic`
  (por defecto `false`): `true` desde «Resolver por mis notas» y «No conozco a ninguno», que no cuentan como voto del torneo.
- `POST /api/tournaments/[id]/play` con `{ title, fromBracketId? }` («Arma la tuya», `add-tournaments-phase2`) → `201 { bracket, existing: false }` con el cuadro
  propio nuevo (privado, sin elecciones, mismos participantes y siembra) o `200 { bracket, existing: true }` con el que ya tenías. Exige sesión; no pide la
  comprobación social. Se puede si `fromBracketId` es un cuadro de ese torneo que quien juega puede ver, o si el torneo tiene página; si no,
  `TOURNAMENT_NOT_FOUND` (404). `title` (1 a 100) es el que ve quien juega.
  `picks?` (`add-anonymous-tournament-play`, hasta 127) son las elecciones hechas sin sesión, con `winner` = el participante del torneo (artista, disco o
  canción), no un ítem: el cuadro todavía no existe. Se aplican al cuadro nuevo con las reglas de `PUT …/picks`; si no encajan, el cuadro queda sin
  elecciones y la respuesta trae `picksDropped: true`. Con `existing: true` no se aplican: el cuadro que ya tenías no cambia.
  `tieSide?` acompaña a `picks` en «Canción por canción»; si no hay empate, se ignora.
- En un Top N o una tier list, `/seeds` y `/picks` responden `LAMINA_NOT_FOUND`. La imagen es `/api/share/image/bracket/<id>`, en `post`, `link` y `story`.

## Discografía compartida (cambio `add-discography-lamina-phase1`, ADR 0053)

`/api/me/share/discography/<ref>` usa las rutas de lo propio, con `ref` = `<userId>.<artistId>`: `GET` da el estado, `POST` crea la marca y `DELETE` la quita.
`DISCOGRAPHY_NOT_FOUND` (404) si no es propia o aún no llega a 3 discos valorados; `PROFILE_PRIVATE` (409) con el perfil privado. `POST` exige que no haya
suspensión social. La imagen es `/api/share/image/discography/<ref>`, en `post`, `link` y `story`.

Las páginas de registro y login y `GET /api/auth/google/start` aceptan `lamina=<uuid>` o `discografia=<uuid>` (ADR 0052 y 0054); con las dos manda `lamina`.
El destino lo arma el servidor con el usuario autenticado.

`PUT /api/me/discography/<artistId>` con `{ sections, view }` → `{ preference }` guarda qué muestra la discografía propia (`add-discography-lamina-phase2`):
`sections` solo `live` y `compilations`, `view` `disc` o `song`. No pide marca ni la comprobación social. `VALIDATION_ERROR` (400) con otro valor;
`ARTIST_NOT_FOUND` (404) si el artista no existe. La Lámina de un álbum usa la referencia `<userId>.<artistId>.<albumId>` en las mismas rutas de imagen y de lo propio.

## Compartir (cambios `add-share-foundation` y `add-share-user-actions`, ADR 0049 y 0050)

Diseño y decisiones en `docs/05-features/sharing.md`. Las dos rutas aceptan pedidos con y sin sesión y no guardan
datos de quien las llama; el límite por IP vive en memoria.

### `GET /api/share/payload/[kind]/[ref]?locale=`

Datos de la hoja de un objeto, calculados como anónimo: `{ kind, ref, url, title, images: [{ format, url }], imageAlt, downloadName }`, con el
formato por defecto primero.
La hoja los pide al abrirse, para que un menú no cueste consultas. `SHARE_TARGET_NOT_FOUND` (404) si un anónimo no puede verlo,
`VALIDATION_ERROR` (400) con tipo o idioma desconocidos, `RATE_LIMITED` (429) con más de 60 pedidos por minuto por IP.

### `GET|POST|DELETE /api/me/share/[kind]/[ref]?locale=`

Compartir lo propio, con sesión. `kind` es `rating`, `listen`, `top`, `discography`, `tier` o `year`. Lo ajeno o inexistente responde `404`
(`RATING_NOT_FOUND`, `LISTEN_ENTRY_NOT_FOUND`, `LAMINA_NOT_FOUND`, `DISCOGRAPHY_NOT_FOUND`, `YEAR_NOT_FOUND`), igual que una valoración o escucha de un
artista.

**Tu año en discos** (`add-year-in-discs-phase1`): `kind = year` con `ref` = `<userId>.<año>` (2000 a 2100). `POST` crea la marca del año y guarda la
zona horaria del dueño (cookie `tz`; UTC si no hay); repetirlo desde otra zona la actualiza. `DELETE` quita la marca. Un año sin escuchas responde
`YEAR_NOT_FOUND`. La página es `/users/<usuario>/year/<año>` y no tiene API de lectura propia.

**Curaduría del año** (`add-year-in-discs-phase2`), con sesión y sobre el año propio, en la zona del pedido (cookie `tz`):

- `PUT /api/me/year/<año>/top` con `{ releaseGroupIds }` (de 1 a 5, sin repetir) → `204`: guarda el Top 5 elegido, en ese orden. Cada disco debe tener
  escuchas ese año y no estar oculto (`VALIDATION_ERROR`). `DELETE` → `204`: vuelve al prellenado.
- `POST /api/me/year/<año>/hidden/<releaseGroupId>` → `204`: oculta el disco del año (`VALIDATION_ERROR` si no tiene escuchas ese año) y lo saca del Top 5
  elegido. `DELETE` → `204`: lo vuelve a mostrar. No tocan el diario.
- Un año fuera de 2000 a 2100 responde `YEAR_NOT_FOUND`.

**Intención de año** (`add-year-in-discs-phase3`, ADR 0055): `/auth/register`, `/auth/login` y `GET /api/auth/google/start` aceptan `anio=<año>` (entero de
2000 a 2100; otro valor se descarta) y, al autenticarse, llevan a `/<locale>/users/<usuario>/year/<año>`. Con `lamina` o `discografia` en el mismo pedido,
mandan esas. Las notificaciones suman el tipo `year_in_discs` en la pestaña `releases`, con destino `{ type: "year", year, username }`, y la preferencia
`year_in_discs` en `GET|PUT /api/me/notification-preferences`.

**Intención de comentar** (`redesign-comment-box-phase2`, ADR 0076): `/auth/register`, `/auth/login` y `GET /api/auth/google/start` aceptan
`comentar=<tipo>:<uuid>` (`tipo` = `artist`, `album` o `song`; otro valor se descarta) y, al autenticarse, llevan a `/<locale>/<tipo>/<uuid>#comentar`.
Es la de menor prioridad: con `lamina`, `discografia` o `anio` en el mismo pedido, mandan esas.

- `GET`: `{ state, canUnshare, hasNote, payload }`. `state` es `public`, `needs_gesture` o `private_profile`. `payload` son los
  datos de la hoja; fuera de `public`, su imagen es la personal.
- `POST`: hace pública solo esa fila y responde lo mismo que `GET`. Idempotente. `PROFILE_PRIVATE` (409) con el perfil privado y
  `SOCIAL_SUSPENSION_ACTIVE` (403) con una suspensión activa.
- `DELETE`: solo `rating`, quita la marca. Una escucha se cierra con `PATCH /api/me/diary/<id>`.

### `GET /api/share/image/[kind]/[ref]?locale=&format=&v=&download=&personal=`

PNG para compartir de un objeto. `kind` es uno de `album`, `song`, `artist`, `genre`, `awards`, `ceremony`, `halls`,
`hall_class`, `collections`, `collection`, `profile`, `review`, `comment`, `list`, `camino`, `user_collection`,
`fingerprint`, `rating`, `listen`, `top` (la lista de `src/lib/share/kinds.ts` incluye además `award` y `hall`, que no tienen imagen propia porque
su ficha redirige a la última ceremonia o clase). `ref` es la referencia estable del objeto: el id interno (álbum,
canción, artista, colección, cuenta, reseña, comentario, lista, Camino), el id de la cuenta para `user_collection` y
`fingerprint`, el slug del género, `<slug>:<año>` de una ceremonia o clase, o `-` en los índices. La referencia de una
respuesta da la imagen de su comentario raíz.

- `locale`: `es` (por defecto) o `en`; idioma de los textos de la imagen.
- `format`: `link` (1200×630) o `story` (1080×1920), y en una Lámina `post` (1080×1350) o `square` (1080×1080). Mismos datos y misma versión;
  la carátula sigue en 250 px como máximo. Un formato que el objeto no declara responde `VALIDATION_ERROR`.
- `v`: versión de contenido que anuncian los metadatos de la página. Si coincide con la vigente y es un objeto de catálogo, la
  respuesta lleva `Cache-Control: public, max-age=31536000, immutable`; lo que es de una persona lleva siempre la caché corta. Si no viene o no coincide, se genera con los datos actuales y
  `public, max-age=300`. Si alguna carátula, foto o avatar con URL no se pudo obtener (fuente lenta o caída), la
  respuesta lleva la caché corta aunque la versión coincida: esa imagen sale con el recuadro tipográfico y no debe
  quedar congelada en el CDN. Las imágenes ya convertidas se recuerdan 1 hora en memoria y los fallos 5 minutos.
- `download=1`: agrega `Content-Disposition: attachment; filename="<nombre legible>.png"`.
- `personal=1`: solo `rating` y `listen`. Imagen privada para su dueño, con `Cache-Control: private, no-store`; a cualquier
  otro visitante le responde la imagen genérica. La pide la hoja; nunca se anuncia en metadatos.

La imagen se calcula siempre como visitante anónimo. Un objeto inexistente, oculto por moderación, de una cuenta
desactivada o que un anónimo no puede ver responde **200 con la imagen genérica** de la marca (no 404: los crawlers no
muestran nada útil ante un error). Errores: `VALIDATION_ERROR` (400) con `kind`, `format` o `locale` desconocidos o
una referencia vacía o de más de 200 caracteres; `RATE_LIMITED` (429) con más de 60 imágenes por minuto por IP.

Los metadatos de las páginas de destino (álbum, artista, canción, género, premios e índice de premios, salones e
índice de salones, colecciones e índice de colecciones, perfil, reseña, `/comment/<id>`, lista, Camino, colección y
huella de un perfil) anuncian esta URL, absoluta y versionada, en
`og:image` y `twitter:image`, junto con `og:title`, `og:description`, `og:url` (canónica, sin query),
`og:locale`, `og:image:alt` y `twitter:card = summary_large_image`.

### `POST /api/share/events`

Registra un uso de la hoja de compartir en `share_event`. Cuerpo:

```json
{ "kind": "album", "ref": "<id>", "channel": "whatsapp", "format": "link" }
```

`channel` es uno de `native`, `copy`, `x`, `whatsapp`, `threads`, `bluesky`, `facebook`, `telegram`, `reddit`,
`download`. Respuesta `204` sin cuerpo. No guarda usuario, IP ni agente. Errores: `VALIDATION_ERROR` (400) con un
valor fuera de lista o una referencia vacía o de más de 200 caracteres; `RATE_LIMITED` (429) con más de 30 eventos
por minuto por IP. El cliente lo dispara sin esperar la respuesta: un fallo nunca impide compartir.

## Reportes de datos del catálogo (`add-catalog-data-reports`)

### `POST /api/catalog-reports`

Con sesión. Cuerpo según `kind`:

```json
{ "kind": "wrong_data", "target": { "type": "release_group", "id": "<uuid>" }, "field": "date", "details": "…", "sourceUrl": "https://…" }
{ "kind": "missing_release", "artistId": "<uuid>", "title": "…", "releaseType": "album", "year": 2021, "sourceUrl": "https://…" }
{ "kind": "missing_artist", "name": "…", "sourceUrl": "https://…" }
{ "kind": "duplicate_or_misattributed", "target": { "type": "artist", "id": "<uuid>" }, "details": "…" }
```

`missing_info` usa la forma de `wrong_data`. `target.type` es `artist`, `release_group` o `recording`; los campos válidos
de cada uno están en `src/lib/catalog-reports.ts`. `201 { "created": true }`, o `200 { "created": false }` si ya había uno
abierto igual. Errores: `VALIDATION_ERROR` (400), `AUTH_REQUIRED` (401), `SOCIAL_SUSPENSION_ACTIVE` (403), `ARTIST_NOT_FOUND`,
`ALBUM_NOT_FOUND`, `RECORDING_NOT_FOUND` (404), `EMAIL_NOT_VERIFIED` (409), `CATALOG_REPORT_LIMIT` (429).

### Curación (permiso `catalog.curate`; sin él `403 ROLE_REQUIRED`)

- `GET /api/curation/reports?status=pending&kind=&page=`: `{ reports, status, kind, page, pageSize, total, pendingTotal }`.
  Los abiertos del más antiguo al más nuevo; los cerrados, del último cierre al primero.
- `PATCH /api/curation/reports/{id}`: `{ "status": "on_hold" | "pending", "note"? }`,
  `{ "status": "resolved", "code": "corrected" | "already_available", "note"? }`,
  `{ "status": "rejected", "code": "no_evidence" | "not_an_error" | "not_supported", "note" }` o
  `{ "status": "duplicate", "duplicateOfId", "note"? }`. `{ "ok": true }`. `404 CATALOG_REPORT_NOT_FOUND`,
  `409 CATALOG_REPORT_CLOSED`.
- `POST /api/curation/refresh`: `{ "target": "artist" | "release_group", "id", "reportId"? }`. Responde el resumen de lo que
  cambió (por paso en un artista; título, ediciones y pistas en un álbum). Puede tardar decenas de segundos.
  `409 CATALOG_REFRESH_UNAVAILABLE`.

La bandeja de avisos suma el destino `{ "type": "catalog_report", status, code, note, reportKind, proposedName, entity }`, y las
preferencias la clave fija `catalog_report`. La descarga de datos pasa a `version: 2` con `catalogReports`. Desde `add-content-language` es
`version: 3`: cada reseña lleva `language` y `languageSource`, y cada comentario `language`.

### Sugerencias de foto de artista (`add-artist-photo-suggestions`, ADR 0070)

- `POST /api/catalog-reports/photo-preview` (con sesión; exige lo mismo que reportar): `{ artistId, fileUrl }` →
  `{ photo: { file, url, author, license, licenseUrl, sourceUrl } }`. No escribe. `fileUrl` es la página de un archivo de
  Commons o el archivo en `upload.wikimedia.org` o `thumb.wikimedia.org` bajo `/wikipedia/commons/`; el servidor no la
  visita.
- `POST /api/catalog-reports` admite `{ "kind": "photo_suggestion", "artistId", "fileUrl", "confirmed": true, "details"? }`.
  Vuelve a verificar el archivo. Sin `confirmed: true`, `VALIDATION_ERROR`.
- Errores de ambas: `PHOTO_LINK_INVALID`, `PHOTO_FILE_NOT_FOUND`, `PHOTO_LICENSE_NOT_FREE`, `PHOTO_FORMAT_UNSUPPORTED`,
  `PHOTO_TOO_SMALL` (400), `ARTIST_PHOTO_UNSUPPORTED`, `ARTIST_PHOTO_BLOCKED`, `PHOTO_ALREADY_SET`, `EMAIL_NOT_VERIFIED`
  (409), `PHOTO_PREVIEW_LIMIT` (429; 30 por persona y hora en cada una), `PHOTO_SOURCE_UNAVAILABLE` (503).
- `GET /api/curation/reports` suma por reporte `proposedPhoto` (la forma de `photo`, o `null`) y `currentPhoto` (sin
  `file`, o `null`).
- `POST /api/curation/reports/{id}/photo` (`catalog.curate`, sin cuerpo): verifica, publica y cierra como
  `photo_applied`. `{ ok: true }`. `409 PHOTO_NO_LONGER_VALID`, `ARTIST_PHOTO_BLOCKED` o `CATALOG_REPORT_CLOSED`;
  `503 PHOTO_SOURCE_UNAVAILABLE`.
- `DELETE /api/curation/artists/{artistId}/photo` (`catalog.curate`): quita la foto elegida y actualiza desde Wikimedia.
  `{ ok: true }`. `409 PHOTO_NOT_CURATED`.
- `PATCH /api/curation/reports/{id}` no acepta `photo_applied`, ni `corrected` en una sugerencia (`400`).

### Videos de concierto y «Dónde verlo» (`add-concert-videos-phase1`, ADR 0080)

- `GET /api/out/watch/{id}` (público): redirige `302` a la URL guardada del enlace visible y suma un clic del día. No toma el
  destino del pedido; no cuenta `HEAD` ni agentes declarados como bots; `Cache-Control: no-store`. `404` si el enlace no
  existe o está oculto.
- `POST /api/catalog-reports` admite `{ "kind": "watch_link_suggestion", "releaseGroupId", "url", "details"? }`. El servidor
  valida el proveedor contra la lista cerrada y no visita la URL. Errores: `WATCH_LINK_PROVIDER_NOT_ALLOWED` (400),
  `WATCH_LINK_NOT_VIDEO`, `WATCH_LINK_DUPLICATE`, `EMAIL_NOT_VERIFIED` (409).
- `GET /api/curation/reports` suma por reporte `proposedLink` (`{ provider, offerKind }` o `null`).
- `POST /api/curation/reports/{id}/watch-link` (`catalog.curate`): `{ offerKind? }`; crea el enlace con origen `community` y
  cierra como `link_published` (o `already_available` si ya estaba). `409 CATALOG_REPORT_CLOSED`.
- `POST /api/curation/releases/{releaseGroupId}/watch-links` (`catalog.curate`): `{ url, offerKind? }` → `201 { id }`.
- `DELETE /api/curation/releases/{releaseGroupId}/watch-links/{linkId}` (`catalog.curate`): oculta uno de MusicBrainz y borra
  uno propio. `404 WATCH_LINK_NOT_FOUND`.
- `PATCH /api/curation/reports/{id}` acepta `not_an_official_source` solo en una sugerencia de enlace y no acepta
  `link_published` ni `corrected` en ella (`400`).

## Duelos (`add-tournaments-phase1`, ADR 0082)

- `POST /api/duels` (sesión): `{ entityType: "artist"|"release-group"|"recording", first, second }` (uuids) → `201 { id, created: true }`
  o `200 { id, created: false }` si el par ya existía (en cualquier orden). Errores: `VALIDATION_ERROR` (400, misma entidad dos
  veces o cuerpo inválido), `INVALID_TARGET` (404, alguna entidad no existe o no es de ese tipo), `RATE_LIMITED` (429),
  `SOCIAL_SUSPENSION_ACTIVE` (403).
- `GET /api/duels/{id}` (público): `{ duel }` con `id`, `entityType`, `a`/`b` (`id`, `name`, `artistName`, `href`, `imageUrl`,
  `imageCredit`, `imageKind`, `initials`, `color`), `totalVotes`, `viewerSide` (`"a"|"b"|null`), `results` (`{ a: { votes, percent }, b }` solo
  si quien mira votó; si no, `null`) y `createdAt`. `404 DUEL_NOT_FOUND`. Desde `add-tournaments-phase5` suma `kind` (`"direct"|"league"|"live"`)
  y `window` (`{ opensAt, closesAt, state: "upcoming"|"open"|"closed" }` en un partido de liga o un cruce en vivo, `null` en un directo); un partido cerrado
  trae `results` para todos, con sus votos congelados. `imageCredit` es `{ author, license, sourceUrl, licenseUrl }` (los dos enlaces pueden
  ser `null`) o `null` sin foto de artista. `imageKind` es `"photo"` (foto de Commons que llena el lado) o `"cover"` (carátula de 250 px a su tamaño: la de un disco o
  una canción y, desde `add-artist-portrait-fallback`, la de un artista sin foto, con la misma regla que su retrato); un artista sin ninguna imagen trae `imageUrl: null` y `"photo"`.
- `PUT /api/duels/{id}/vote` (sesión): `{ side: "a"|"b" }` → `{ duel }` (vota o cambia el voto). `DELETE` retira el voto → `{ duel }`.
  `RATE_LIMITED` (429) por cuenta. En un partido de liga o un cruce en vivo fuera de su ventana, `409 DUEL_CLOSED` (también al retirar).
- `POST /api/duels/{id}/skip` (sesión, sin cuerpo): «No conozco a ninguno» → `{ skipped: true }`. Idempotente y privado; no cuenta como voto y
  votar el duelo lo deja sin efecto. `404 DUEL_NOT_FOUND`, `400 VALIDATION_ERROR` en un partido de liga o un cruce en vivo, `429 RATE_LIMITED`
  (el mismo tope que votar).
- `GET|POST /api/duels/{id}/comments`: mismos parámetros y respuesta que los comentarios del catálogo, sin `topic`
  (`INVALID_TOPIC` si llega). Cada comentario suma `authorDuelSide` (`"a"|"b"|null`). `404 DUEL_NOT_FOUND`.
- `GET /api/share/image/duel/{id}`: imagen `story` o `link`, sin reparto ni votos.
- `GET /api/share/image/crowned/{tipo}` o `/crowned/{tipo}.{familia}` (`artist`, `release-group` o `recording`, y una familia de géneros;
  `add-most-crowned-share`, `add-crowned-by-genre`): «Los más coronados» de ese tipo, filtrado por género si lo lleva,
  solo texto (puesto, nombre y veces campeón de los 10 primeros), en `post`, `story`, `square` y `link`. Un tipo sin nadie en el ranking no tiene
  objetivo: imagen genérica.

## Ligas (`add-tournaments-phase5`, ADR 0085)

- `POST /api/leagues` (sesión): `{ title, entityType, cadence: "daily"|"weekly", promotionSpots: 1–3, divisions: uuid[][] }` (1–4
  divisiones de 4–20) → `201 { id }`; la temporada 1 empieza ya. Errores: `VALIDATION_ERROR` (400: forma inválida, repetidos, plazas que no
  caben), `INVALID_TARGET` (404), `LEAGUE_LIMIT_REACHED` (409, 3 en curso), `SOCIAL_SUSPENSION_ACTIVE` (403).
- `POST /api/leagues/{id}/seasons` (sesión, solo el dueño) → `201 { number }` con ascenso y descenso. `404 LEAGUE_NOT_FOUND`,
  `403 PERMISSION_DENIED`, `409 SEASON_IN_PROGRESS`, `409 LEAGUE_LIMIT_REACHED`.
- `PATCH /api/moderation/content/league/{id}`: `{ action: "hide"|"restore", reason }`, como una lista. `404 LEAGUE_NOT_FOUND`.
- `GET /api/share/image/league/{id}`: tabla de Primera, solo texto (`post`, `story`, `link`).

## Torneos en vivo (`add-tournaments-phase6`, ADR 0086)

- `POST /api/live` (sesión): `{ title, entityType, roundLength: "hour"|"day"|"three_days", startsAt: ISO | null, entries: uuid[] }` (4, 8, 16, 32
  o 64, en orden de siembra; `startsAt: null` empieza ya y, con fecha, dentro de los próximos 14 días) → `201 { id }`. Errores:
  `VALIDATION_ERROR` (400), `INVALID_TARGET` (404), `LIVE_NOT_ELIGIBLE` (403, cuenta de menos de 30 días sin `editorial.author`),
  `LIVE_LIMIT_REACHED` (409, ya tiene uno sin terminar), `SOCIAL_SUSPENSION_ACTIVE` (403).
- Los cruces se votan por `/api/duels/{id}/vote`; su `kind` es `"live"`.
- «Canción por canción» en vivo (`add-versus-live`, ADR 0101): el mismo `POST` con `versus: { mode: "albumSongs"|"artistSongs"|"artistAlbums", sides: { a, b } }`.
  `entries` son entonces los participantes de a pares (A, B, A, B…), de 6 a 40, `roundLength` es la duración total y `entityType` tiene que ser el del modo
  (`recording` o, en `artistAlbums`, `release-group`). `VALIDATION_ERROR` (400) también si un participante no es de su lado o es de los dos.
- `PATCH /api/moderation/content/live/{id}`: `{ action: "hide"|"restore", reason }`, como una lista. `404 LIVE_NOT_FOUND`.
- `GET /api/share/image/live/{id}`: el cuadro, solo texto (`post`, `story`, `link`); en un «Canción por canción», sus dos lados, sin marcador hasta el cierre.
- Los datos de compartir (`GET /api/share/payload/{kind}/{ref}` y los que la página pasa a la hoja) suman `video` en un cuadro o un torneo en vivo con
  campeón: el guion de textos que el navegador dibuja y graba. `POST /api/share/events` admite `format: "video"`.

## Enlaces «Escuchar» (`add-tournament-listen-links`, ADR 0091)

- `GET /api/listen-links?container=tournament|league|live&id=` (sesión, solo quien creó el torneo): `{ entityType, items }` con cada participante
  `{ targetId, name, artistName, link }`; `link` es `{ id, provider: "youtube"|"spotify", url, hidden }` o `null`. `hidden`: lo retiró moderación.
  `INVALID_TARGET` (404), `PERMISSION_DENIED` (403). En un cuadro, `id` es el de su torneo (`tournamentId`).
- `PUT /api/listen-links` (sesión, solo quien creó el torneo): `{ container, id, targetId, url: string | null }` → `{ item }`; `null` lo quita. La `url`
  devuelta es la construida con el identificador guardado, sin parámetros. Errores: `LISTEN_LINK_NOT_ALLOWED` (400, no es un contenido admitido),
  `LISTEN_LINK_WRONG_TYPE` (400, no corresponde al tipo del participante), `LISTEN_LINK_REMOVED` (409, moderación retiró ese contenido de ese
  participante), `INVALID_TARGET` (404), `PERMISSION_DENIED` (403), `SOCIAL_SUSPENSION_ACTIVE` (403), `RATE_LIMITED` (429).
- El enlace vigente sale como `listen: { id, provider, url } | null` en cada ítem de un cuadro y, por lado, en `duel.listen.a`/`.b` (siempre `null` en un
  duelo directo). El cuadro suma `editsListenLinks`: si quien lo mira edita los de su torneo.
- `POST /api/moderation/reports` admite `targetType: "listen-link"` (`LISTEN_LINK_NOT_FOUND`, 404, si ya no está vigente) y cada reporte de la cola trae
  `listenLink` (`{ id, url, hidden, replaced, targetName, targetArtistName, tournament: { title, href } }` o `null`).
- `PATCH /api/moderation/content/listen-link/{id}`: `{ action: "hide"|"restore", reason }`; resuelve sus reportes abiertos.

## Discos cargados a mano (`add-manual-releases`, permiso `catalog.curate`)

- `POST /api/curation/releases`: `{ artistId, title, releaseType, date?, sourceUrl, tracks: [{ title, durationSec | null }], reportId?, confirmDuplicate? }`.
  `201 { created: true, id }`, o `200 { created: false, duplicate: { id, title } }` si el artista ya tiene uno del mismo tipo y
  título y no se confirmó. `date` es `YYYY` o `YYYY-MM-DD`; de 1 a 100 canciones.
- `PUT /api/curation/releases/{id}` (mismo cuerpo sin `artistId`) y `DELETE`: `{ ok: true }`. `409 MANUAL_RELEASE_NOT_MANUAL`,
  `409 MANUAL_RELEASE_HAS_CONTENT`.
- `PUT /api/curation/releases/{id}/visibility`: `{ hidden }`.
- `POST /api/curation/releases/{id}/link/preview`: `{ source }` (enlace o id de un release-group). Responde qué disco es, sus
  canciones, la pareja de cada canción manual, la ficha duplicada y `blocked`. No escribe.
- `POST /api/curation/releases/{id}/link`: `{ mbid }` → `{ ok: true, refreshed }`. `409 MANUAL_LINK_ARTIST_MISMATCH`,
  `409 MANUAL_LINK_HAS_CONTENT`, `409 CATALOG_REFRESH_UNAVAILABLE`.
- `POST /api/curation/releases/{id}/dismiss`: `{ candidateId }`.
- `PATCH /api/curation/reports/{id}` admite `{ "status": "resolved", "code": "added_manually", "resultReleaseGroupId" }`;
  la cola suma `manualReleases` por reporte.

Los objetos `releaseGroup` del catálogo suman `origin` y `sourceUrl`.

## Correcciones locales del catálogo (`add-protected-catalog-corrections`, ADR 0072, permiso `catalog.curate`)

- `GET /api/curation/corrections?attention=false&page=1`: `{ corrections, attention, page, pageSize, total, attentionTotal }`.
  Primero las que piden decisión y después las más recientes. Con `attention=true`, solo esas. Cada una:
  `{ id, target: { type, id, name }, targetArtist, field, value, replacedValue, source: { value, seenAt } | null,
  state: "active" | "source_matches" | "source_changed", sourceUrl, note, createdAt, createdBy }`.
- `GET /api/curation/corrections/targets/{type}/{id}` (`type`: `artist`, `release_group` o `recording`):
  `{ target, targetArtist, releaseGroups, fields: [{ field, value, correction }] }`. `releaseGroups` solo en una canción.
- `PUT /api/curation/corrections/targets/{type}/{id}/{field}`: `{ value, sourceUrl, note?, reportId? }` → `{ id }`. Campos y
  forma de `value`:

  | Ficha | Campo | `value` |
  |---|---|---|
  | `artist` | `name` | texto |
  | `artist` | `country` | código ISO 3166-1 de 2 letras, o `null` |
  | `artist` | `begin_area`, `end_area` | texto o `null` |
  | `artist` | `life_begin` | `YYYY`, `YYYY-MM`, `YYYY-MM-DD` o `null` |
  | `artist` | `life_end` | `{ date, ended }` |
  | `release_group` | `title` | texto |
  | `release_group` | `type` | `album`, `ep`, `single`, `compilation`, `live` u `other` |
  | `release_group` | `date` | `YYYY`, `YYYY-MM-DD` o `null` |
  | `recording` | `title` | texto |
  | `recording` | `duration` | `"m:ss"` o `"h:mm:ss"`, o `null` |

  `sourceUrl` es obligatorio (`http`/`https`, hasta 500); `note` hasta 500. `reportId` cierra ese reporte como
  `corrected_here` y avisa a quien lo envió: tiene que ser `wrong_data` o `missing_info` sobre esa ficha y sobre ese dato
  (`dates_place` cubre país, lugares y fechas). Errores: `400 VALIDATION_ERROR` (campo o valor no válidos, valor igual al
  actual, reporte de otra ficha o dato), `404 ARTIST_NOT_FOUND` / `ALBUM_NOT_FOUND` / `RECORDING_NOT_FOUND` /
  `CATALOG_REPORT_NOT_FOUND`, `409 CATALOG_CORRECTION_UNAVAILABLE` / `CATALOG_REPORT_CLOSED`.
- `POST /api/curation/corrections/{id}/keep` (sin cuerpo): da por visto lo que dice la fuente. `{ ok: true }`.
  `400 VALIDATION_ERROR` si no dice nada nuevo; `404 CATALOG_CORRECTION_NOT_FOUND`.
- `DELETE /api/curation/corrections/{id}`: quita la corrección y restaura lo último visto en la fuente (o lo que se
  reemplazó). `{ ok: true }`. `404 CATALOG_CORRECTION_NOT_FOUND`.
- `PATCH /api/curation/reports/{id}` no acepta `corrected_here` (`400`). La cola suma `correctable` por reporte.
- Los objetos `artist` y `releaseGroup` de `/api/catalog/*` suman `correctedFields` (son la fila completa); `recording` no cambia.

## Salud de la instancia (ADR 0067)

Para balanceadores y orquestadores. Sin sesión, sin caché (`Cache-Control: no-store`), solo `GET`.

- `GET /api/health` — **liveness**: `200 { "status": "ok" }` mientras el proceso responde. No toca la base ni servicios
  externos (si la base cae, reiniciar la instancia no lo arregla).
- `GET /api/health/ready` — **readiness**: `200 { "status": "ok", "checks": { "database": "ok" } }` si un `SELECT 1` a la
  base contesta en menos de 2 s; si no, `503 { "status": "unavailable", "checks": { "database": "error" } }` (con el pool
  agotado también cuenta como no lista). Nunca devuelve el detalle del error: queda en el log del servidor.
  Durante el apagado (`SIGTERM`, ADR 0069) responde `503 { "status": "shutting_down" }` sin consultar la base; la liveness
  sigue en 200 hasta que el proceso sale.
