## Context

Hoy la tier list solo existe como Lámina de autor (spec `tier-laminas`). Hay tres superficies: el editor
(`/me/cards/<id>`), la página pública (`/users/<u>/cards/<id>`, `TierListView`) y el botón de un toque
`TierFromDiscographyButton` en la discografía propia (`/users/<u>/artist/<id>`).

La página pública del artista (`src/app/[locale]/(catalog)/artist/[id]/(tabs)/`) ya tiene lo necesario para el tier
de la comunidad:

- `getArtistDiscography` (`src/services/catalog/artist-discography-view.ts`) entrega por disco
  `community: { average, count }`, con `average = null` bajo `COMMUNITY_MIN_COUNT = 5`.
- `ArtistDiscography.tsx` (cliente, ~1000 líneas) tiene las vistas `grid | table`, recordadas por sección en
  `localStorage` (`artist-discography-view:<sección>`), además del filtro personal y la búsqueda.
- La escala de la casa vive en `src/lib/share/score-scale.ts` (`SCORE_BANDS`, `bandForStars = round(stars × 20)`).
  Los niveles de tier, en `src/lib/laminas/tiers.ts` (`DEFAULT_TIER_LABELS`, `tierBand`), con el mismo índice que
  `SCORE_BANDS`.

Lo que falta es el vínculo entre una tier list y un artista. `createTierList` no guarda `subject_artist_id` y la
fuente (`discography`, `album`, `picked`, `lamina`) no se persiste. Las listas públicas que contienen un objeto ya
tienen su filtro de visibilidad en `src/services/lists/discovery.ts` (`publicListBaseConditions`), con
`kind = 'standard'` fijo.

## Goals / Non-Goals

**Goals:**
- Vista «Tier» de la comunidad sobre los datos que la discografía ya carga, sin consultas nuevas.
- Tier lists de la gente sobre un artista, con la misma visibilidad que el descubrimiento de listas.
- «Arma la tuya» de un toque desde la página del artista, que sobreviva al registro.

**Non-Goals:**
- Comparar tiers; tiers de la comunidad en géneros, décadas o premios; actividad e Inicio (fase 2).
- Persistir el artista de una tier list, cambiar su modelo o crear una imagen del tier de la comunidad.

## Decisions

### D1. El nivel de la comunidad sale de la media de estrellas que ya se muestra

`communityTierIndex(average)` es una función pura nueva en `src/lib/laminas/tiers.ts`. Hace `bandForStars(average)`,
acota el resultado a 1–100 y devuelve el índice de `SCORE_BANDS`. Devuelve `null` si `average` es `null`, y
`average` ya viene en `null` bajo el umbral. El cálculo ocurre en el cliente, sobre `item.community`: no hay cambios
en el servicio ni en la carga.

- *Alternativa descartada:* promediar `detailed_score` cuando existe, como hace la página del álbum. El tier podría
  contradecir la Media de la tabla (por ejemplo ★4,5 en la tabla con el disco en S), y haría falta otra agregación.
  Si más adelante la discografía muestra la media detallada, el tier la sigue cambiando una sola función.
- *Alternativa descartada:* `levelForScore` de `score-levels.ts`. Lanza un error con valores no enteros y está
  pensada para una nota individual, no para una media.

### D2. La vista Tier es un componente aparte

`ArtistDiscographyTier.tsx` recibe los ítems ya filtrados y agrupados de la sección y las marcas personales, para
atenuar con el filtro. Renderiza los 7 niveles con `tierBand`, la franja «Sin votos suficientes» como `<details>` y el
estado vacío. `ArtistDiscography.tsx` solo suma `"tier"` al tipo de vista, al selector y a la validación del valor
leído de `localStorage` (un valor desconocido equivale a no tener elección). Así el archivo grande no crece y la vista
se prueba sola. No se reutiliza `TierListView`: ese componente renderiza un `TierListDetail` de autor, con etiquetas
editables y notas opcionales, y forzar los discos de la comunidad en ese tipo mezclaría dos conceptos que la interfaz
debe distinguir. Sí comparten `tierBand` y las clases de las franjas, extraídas a una pieza común si el código lo
pide.

### D3. Pertenencia a un artista derivada de los ítems, en la consulta

Una tier list es de un artista si tiene al menos un ítem con `tier IS NOT NULL` y todos esos ítems tienen
`credit.role = 'primary'` de ese artista, sobre `release_group_id` o `recording_id` según `entity_type`. Se resuelve
con un `EXISTS` (al menos un ítem del artista) y un `NOT EXISTS` (ningún ítem ubicado sin ese crédito).

- *Alternativa descartada:* empezar a guardar `subject_artist_id` al crear desde la discografía. Deja afuera las
  tier lists armadas a mano, desde un disco o desde una lista, y las ya existentes. Rellenar las existentes sería
  inventar un valor que nunca se eligió.
- *Alternativa descartada:* «contiene algún disco del artista», como las listas estándar. Una tier list de «mis
  discos de 2024» con un disco de Metallica aparecería como tier list de Metallica.
- Una tier list de un artista que la persona edita después para sumar otro artista deja de serlo en la siguiente
  carga. Es correcto: la regla describe lo que la tier list es ahora.

### D4. Visibilidad compartida con el descubrimiento de listas

`publicListBaseConditions(readerId)` pasa a recibir el `kind` (por defecto `'standard'`, sin cambios para quienes
ya lo llaman). El servicio nuevo `src/services/laminas/artist-tier-lists.ts` lo usa con `'tier'`, así que la
visibilidad (audiencia, moderación, retiro, cuenta activa, perfil público, bloqueos) vive en un solo lugar.

- *Alternativa descartada:* copiar las condiciones. Una regla de visibilidad que diverge en silencio es justo lo
  que la base compartida evita.

El servicio expone:
- `countArtistTierLists(artistId, readerId)`
- `listArtistTierLists(artistId, readerId, page, pageSize)`: tarjetas con dueño, título, `entityType`, ítems
  ubicados y la vista previa de los tres primeros niveles con ítems, hasta 4 carátulas cada uno. La vista previa
  se trae en una consulta por lote sobre los ids de la página, sin N+1 (el contador de consultas lo vigila).
- `findOwnArtistTierList(artistId, ownerId)`: la más reciente propia, con cualquier audiencia, para «Ver la tuya».

Las carátulas pasan por `src/services/cover-art.ts` (miniaturas de 250 px, ADR 0018/0051), como el resto de las
Láminas.

### D5. Estante en un Suspense; página completa fuera de las pestañas

El estante es un Server Component asíncrono, envuelto en `<Suspense>` dentro de `(tabs)/page.tsx` y debajo de
`ArtistDiscography`, así que no retrasa la discografía. La página completa va en
`src/app/[locale]/(catalog)/artist/[id]/tier-lists/page.tsx`, hermana de `lists/`, que ya resuelve la cabecera
mínima, el 404 de un artista inexistente y la paginación (`?page=`). Las tarjetas son un componente compartido
`ArtistTierListCard` en `src/components/laminas/`.

### D6. «Arma la tuya» de artista: un botón con sesión, una intención sin sesión

- Con sesión y sin tier list propia del artista: `TierFromDiscographyButton` tal cual (crea una tier list privada
  desde la discografía y abre el editor). La ruta REST que usa es la de hoy.
- Con una propia: un enlace «Ver la tuya» a `/me/cards/<id>`, para no crear duplicados con cada toque.
- Sin sesión: `LaminaCta` con una intención nueva, `{ kind: "tier"; artistId }`, en el parámetro `tier=<uuid>`. Su
  destino tras autenticarse es `/artist/<id>#tier-lists`, el estante, donde la persona ya ve el botón de un toque.
  - El retorno no crea la tier list solo: una navegación que escribe sería un efecto secundario de un GET.
  - Como las intenciones existentes, el cliente aporta solo el id y la ruta la arma `buildIntentDestination`.
  - Prioridad: después de `year` y antes de `comment`.
  - Va en un ADR nuevo (0079) que extiende ADR 0052/0076, sin reescribirlos.

## Risks / Trade-offs

- [Riesgo] La consulta de pertenencia con `NOT EXISTS` sobre `credit` crece con las tier lists del sitio. →
  Los candidatos se acotan primero por un `EXISTS` sobre los ítems del artista (`idx_credit_artist` y el índice de
  `user_list_item` por objeto), y se pagina. Se mide con `countQueries` y `EXPLAIN` sobre la BD de scratch con un
  artista con muchas tier lists. Si hiciera falta, un índice nuevo va en su propia migración.
- [Riesgo] Con pocas valoraciones, el tier de la comunidad casi siempre estará vacío en artistas poco conocidos. →
  Se aplica el umbral de siempre (5) y el estado vacío convierte la vista en una invitación a «Arma la tuya».
- [Trade-off] El tier usa la media de estrellas y no la detallada: un disco con ★4,5 de media y notas detalladas
  de 92 queda en A. Es coherente con la Media visible (D1).
- [Riesgo] Confundir el tier de la comunidad con una tier list de autor. → Encabezado y aclaración fijos en la
  vista, y las tier lists de la gente siempre con el nombre de su dueño.
- [Trade-off] Las tier lists para seguidores no aparecen ni a los seguidores, igual que en el descubrimiento de
  listas. Así una sola regla cubre todas las superficies públicas.

## Migration Plan

Sin migración ni backfill. Se despliega de una vez. Para volver atrás, alcanza con revertir el cambio: el valor
`"tier"` guardado en `localStorage` cae a la vista por defecto en cualquier versión, porque un valor desconocido se
ignora. `readStoredView` ya acepta solo `grid` y `table` y devuelve `null` para cualquier otro valor.

## Open Questions

- Ninguna que bloquee. El orden del estante es por recencia. Si las tier lists empiezan a tener guardados o
  reacciones, podría pasar a «populares» en una fase posterior.
