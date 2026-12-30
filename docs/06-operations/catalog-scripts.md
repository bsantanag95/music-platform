# Scripts de mantenimiento del catálogo

Scripts operativos, no parte del path de request. Todos requieren `DATABASE_URL` y salen a
MusicBrainz solo por el cliente único con rate limit (`src/services/musicbrainz/client.ts`).

## `scripts/recanonicalize-release-group.ts`

Reevalúa la **edición representativa** de release-groups ya ingeridos (openspec:
`canonicalize-release-group`) y repuebla su **fecha de lanzamiento canónica**
(`release_group.first_release_date` / `first_release_year`).

```bash
tsx --env-file=.env scripts/recanonicalize-release-group.ts --all --dry-run   # audita, no escribe
tsx --env-file=.env scripts/recanonicalize-release-group.ts --all             # aplica
tsx --env-file=.env scripts/recanonicalize-release-group.ts <id> [<id> ...]   # ids puntuales
```

**Cuándo correrlo:**

- Una vez tras desplegar `canonicalize-release-group`, para corregir álbumes ingeridos con
  la lógica vieja (`primera oficial o primera`), que podían quedar en una deluxe / remaster
  / edición regional, y para poblar la fecha canónica de las filas existentes.
- Puntualmente, cuando MusicBrainz mejora los datos de un álbum concreto o si se ajusta la
  función de ranking (`pickRepresentativeRelease`).

**Qué hace y qué no:** evalúa sobre **todas** las ediciones del grupo (browse paginado) y
también repuebla el resumen de ediciones. Si la edición representativa cambió, **mueve la
marca** `is_representative` (cambio `enrich-album-editions-and-credits`, ADR 0019): si la
nueva ya estaba ingerida como variante, solo intercambia la marca; si no, desmarca la anterior
—que queda como edición no representativa— e ingiere la nueva. No borra ediciones. **Nunca** toca `rating`, `favorite`, `comment`,
`listen_entry`, `user_list_item`, `user_pinned_item` ni `collection_entry` — todas
referencian el `release_group`, no la edición. La fecha canónica se repuebla siempre,
cambie o no la edición. `--all` recorre todos los grupos con `mbid` con una pausa de ~1,1 s
entre cada uno.

Los fallos son por ítem: un `mbid` inválido, un 404 de MusicBrainz o un `fetch failed`
transitorio se registran y el script sigue con el siguiente. Como la operación es
idempotente, re-correr el script (o pasar solo los ids que fallaron) retoma el trabajo.
Los datos sembrados (`scripts/seed-*.ts`) usan mbids ficticios y siempre darán 404 — es
esperado.

## `scripts/backfill-release-credits.ts`

Sincroniza los **créditos** (`feat.`) de las ediciones ya ingeridas cuyo
`release.credits_synced_at` es `NULL` (releases cacheados antes de la ingesta de créditos,
migración `0004`).

**Relación con el anterior:** son complementarios y no se pisan.
`recanonicalize-release-group` decide *qué edición* representa al álbum;
`backfill-release-credits` completa los créditos *de la edición ya elegida*. Tras correr
una re-canonicalización que reemplazó ediciones, conviene correr también el backfill de
créditos para las ediciones nuevas (la re-ingesta ya trae créditos, así que en la práctica
solo hace falta si el path de re-ingesta falló a mitad).

## `scripts/backfill-release-editions.ts`

Sincroniza el **resumen de ediciones** (todas las ediciones del álbum, con sello, número de
catálogo, formato y recuento de pistas) de los álbumes cuyo `release_group.editions_synced_at`
es `NULL` — los ingeridos antes del cambio `enrich-album-editions-and-credits`. La página de
álbum hace lo mismo en segundo plano en la primera visita; el script lo hace en lote.

```bash
tsx --env-file=.env scripts/backfill-release-editions.ts --limit 20 --dry-run --report-representative
tsx --env-file=.env scripts/backfill-release-editions.ts --report-representative
```

**Nunca cambia la edición representativa.** Con `--report-representative` lista los álbumes
cuya representativa sería otra con el conjunto completo de ediciones; se corrigen a mano, uno
por uno, con `recanonicalize-release-group.ts <id>`. Cuesta una request por cada 100
ediciones del álbum (tope de 5).

## `scripts/backfill-concert-videos.ts`

Marca los **videos de concierto** (`release_group.has_video`) de los artistas con la discografía sincronizada y
`artist.videos_synced_at` en `NULL` (openspec `add-concert-videos-phase1`, ADR 0080). La ficha del artista lo hace sola en segundo
plano; el script lo hace en lote. Solo marca discos que ya existen.

```bash
tsx --env-file=.env scripts/backfill-concert-videos.ts --limit 20
```

## `scripts/backfill-artist-discography.ts`

Completa las **discografías de artista** guardadas antes del cambio
`fix-artist-discography-ingestion` (`artist.discography_synced_at` con valor y
`discography_complete_at` en `NULL`): la ingesta anterior se cortaba en 100 release-groups y no
filtraba bootlegs. Recorre todas las páginas del browse sin bootlegs, guarda los tipos crudos de
MusicBrainz y marca `release_group.discography_unlisted_at` en los release-groups acreditados que
ya no vuelven (solo bootleg, fusionados o borrados en MusicBrainz), **sin borrarlos**. La página
de artista hace lo mismo en segundo plano en la próxima visita; el script lo hace en lote.

```bash
tsx --env-file=.env scripts/backfill-artist-discography.ts --limit 20 --dry-run
tsx --env-file=.env scripts/backfill-artist-discography.ts --artist <uuid>
tsx --env-file=.env scripts/backfill-artist-discography.ts
```

`--dry-run` informa, por artista, cuántos release-groups se guardarían, cuántos quedarían fuera
de la discografía y cuántos vuelven, sin escribir. `--artist <uuid>` procesa un solo artista
(se omite si su discografía está al día). Cuesta una request por cada 100 release-groups
oficiales (tope de 20). Con el tope alcanzado se informa `TOPE DE PÁGINAS` y no se marca nada.

## `scripts/backfill-artist-profile.ts`

Completa el **perfil de artista** (cambio `enrich-artist-profile`, ADR 0021) de los artistas con
`profile_synced_at` o `wikimedia_synced_at` en `NULL`: la ficha de MusicBrainz (país, lugares,
fechas, enlaces curados) y, solo si MusicBrainz declara la relación `wikidata`, la foto libre de
Commons con su crédito, la descripción corta, el resumen de Wikipedia (es, en) y el lugar de
nacimiento o formación. La página de artista hace lo mismo en segundo plano cada 30 días; el
script lo hace en lote.

```bash
tsx --env-file=.env scripts/backfill-artist-profile.ts --limit 20 --dry-run
tsx --env-file=.env scripts/backfill-artist-profile.ts --artist <uuid> --force
tsx --env-file=.env scripts/backfill-artist-profile.ts
```

Requiere `WIKIMEDIA_USER_AGENT` además de `MUSICBRAINZ_USER_AGENT`. Cuesta una request a
MusicBrainz y hasta cinco a Wikimedia por artista. Cada paso escribe por separado: si Wikimedia
falla, el artista conserva los datos anteriores y queda pendiente.

## `scripts/load-genre-portraits.ts`

Trae a la base los artistas elegidos para representar a cada género en `/explore` (`src/services/discovery/portrait-picks.ts`, cambio
`redesign-explore-genre-portraits`): crea los que falten por su MBID y completa su ficha, sus géneros y su foto. No carga discografías.

```bash
tsx --env-file=.env scripts/load-genre-portraits.ts --dry-run   # informa quién falta o no tiene foto; solo lee la base
tsx --env-file=.env scripts/load-genre-portraits.ts
```

Correrlo una vez por base y al cambiar la lista. Es repetible: salta a quien ya tiene foto, y un fallo de red queda pendiente para la
próxima corrida. Los artistas nuevos cuentan para el mínimo de su escena, así que puede aparecer alguna que antes no llegaba a 5. Sin
correrlo, la sección usa a los artistas que ya están. Requiere los mismos `*_USER_AGENT` que el anterior.

## Géneros (cambio `add-genre-taxonomy`, ADR 0023)

Tres scripts. La taxonomía vive versionada en `data/genres/taxonomy.json`; solo hace falta
regenerarla para tomar géneros nuevos de MusicBrainz (propuesta: trimestral o a pedido).

### `scripts/build-genre-taxonomy.ts` (offline, solo al actualizar la taxonomía)

Genera `data/genres/taxonomy.json` desde el **dump core** de MusicBrainz (CC0) y las etiquetas en
español de Wikidata (P8052), aplicando la curaduría de `data/genres/curation.ts` (familias, escenas,
huérfanos, descriptores, ocultos y nombres corregidos). No toca la base y no necesita
`DATABASE_URL`; requiere `WIKIMEDIA_USER_AGENT`.

Las etiquetas de Wikidata pasan por `normalizeSpanishLabel` (minúscula inicial salvo siglas, sin
artículo ni "(música)", y descartadas si son una frase larga, llevan coma o están en otro
alfabeto). Si un nombre sale mal o P8052 apunta a otro concepto, se corrige en `namesEs`; un
valor igual al nombre de MusicBrainz deja el género con su nombre original.

```bash
# 1. Bajar mbdump.tar.bz2 (~7 GB) de https://data.metabrainz.org/pub/musicbrainz/data/fullexport/<LATEST>/
# 2. Extraer solo la marca y 4 tablas (tar con bzip2 viene en Linux, macOS y Windows 10+)
tar -xjf mbdump.tar.bz2 TIMESTAMP mbdump/genre mbdump/l_genre_genre mbdump/link mbdump/link_type
# 3. Generar (primero en simulación: imprime el reporte sin escribir)
tsx --env-file=.env scripts/build-genre-taxonomy.ts --dump <carpeta> --dry-run
tsx --env-file=.env scripts/build-genre-taxonomy.ts --dump <carpeta>
```

Falla sin escribir si la curaduría nombra un género que ya no existe (MusicBrainz lo renombró o
borró), si un sonido o una escena queda vacío o si cambió la forma del dump. Conserva el slug de
cada MBID del archivo anterior. El reporte lista los géneros sin familia (ADR 0097): conviene mirarlos,
pero no es un error. Revisar el diff de `taxonomy.json` (un género por línea), commitear y cargar.

**Cambiar solo familias o escenas no necesita el dump ni red**: tras editar `roots`, `overrides` o `scenes`, este modo recalcula las
familias del `taxonomy.json` versionado sin tocar nombres, slugs ni relaciones. Si el cambio mete o saca un género de una escena, hay que
actualizar también `src/services/genres/approved-scenes.json`: un test compara los dos.

```bash
tsx --env-file=.env scripts/build-genre-taxonomy.ts --families-only --dry-run
tsx --env-file=.env scripts/build-genre-taxonomy.ts --families-only
```

### `scripts/load-genre-taxonomy.ts`

Aplica `data/genres/taxonomy.json` a la base: upsert por MBID solo de lo que cambió, relaciones
y pertenencias a familias por diferencia, y los géneros que ya no vienen en el archivo quedan
ocultos (no se borran). Idempotente. Correr después de `pnpm run db:migrate` (migraciones `0056` y `0130`)
y cada vez que se regenera la taxonomía.

```bash
tsx --env-file=.env scripts/load-genre-taxonomy.ts
```

### `scripts/backfill-genre-seeds.ts`

Siembra los géneros (Wikidata P136) de los artistas y álbumes existentes. Correr después de cargar
la taxonomía. La página de artista y la sincronización de discografía hacen lo mismo en segundo
plano (vigencia de 30 días).

```bash
tsx --env-file=.env scripts/backfill-genre-seeds.ts --limit 20 --dry-run
tsx --env-file=.env scripts/backfill-genre-seeds.ts --artist <uuid>
tsx --env-file=.env scripts/backfill-genre-seeds.ts
```

Etapa 1: artistas con `wikidata_id`, sus entidades en lotes de 50 por request. Etapa 2: artistas con
discografía sincronizada; vuelve a recorrer el browse de MusicBrainz (una request cada 100
álbumes) para guardar la entidad de Wikidata de sus álbumes, y los siembra en lotes de 50.
`--skip-browse` omite el recorrido; `--force` ignora la vigencia. Requiere `MUSICBRAINZ_USER_AGENT` y
`WIKIMEDIA_USER_AGENT`. En simulación, la etapa 2 no ve las entidades nuevas (no se guardan).

## `scripts/mb-index/run.ts`: índice de búsqueda de MusicBrainz

Carga los nombres de todos los artistas y discos de MusicBrainz en una base aparte (`docs/03-data/musicbrainz-local-index.md`).
No toca la base principal: escribe solo en `MB_INDEX_DATABASE_URL`, cuya base debe llevar `mbindex` en el nombre y se crea si falta.
La búsqueda de Artistas y Álbumes lo usa si la variable está configurada (ADR 0106).

```bash
# 1. Bajar mbdump.tar.bz2 (7,9 GB) y SHA256SUMS de https://data.metabrainz.org/pub/musicbrainz/data/fullexport/<LATEST>/
curl -fLO -C - --retry 20 https://data.metabrainz.org/pub/musicbrainz/data/fullexport/<LATEST>/mbdump.tar.bz2   # se puede reanudar
# 2. Cargar: comprueba la suma, lee el archivo una vez sin extraerlo y pone el índice en servicio al final
npx tsx --env-file=.env scripts/mb-index/run.ts --archive <ruta>/mbdump.tar.bz2
# 3. Evaluar aciertos y tiempos
npx tsx --env-file=.env scripts/mb-index/eval/run.ts
```

- Necesita `lbzip2` (usa todos los núcleos) o `bzip2` (uno solo); `BZIP2_BIN` indica otra ruta.
- Con las tablas ya extraídas, `--folder <carpeta>` evita descomprimir otra vez: sirve para ajustar el índice.
- El índice anterior responde hasta el último momento. Si la carga falla, o trae menos del 95 % de las filas de antes, no se cambia nada.
- `mbdump-derived.tar.bz2` se rechaza: su licencia no permite el uso comercial.
- Dos cargas a la vez no se mezclan: la segunda termina sin hacer nada.

### `scripts/mb-index/reload.ts`: la recarga semanal

Lo que corre `.github/workflows/mb-index.yml` (ADR 0108): baja el último volcado sin guardarlo, arma el índice en `MB_INDEX_DATABASE_URL`, exige aciertos mínimos y
publica en `MB_INDEX_PUBLISH_URL`. Las dos bases llevan `mbindex` en el nombre; la que recibe debe existir. Puesta en marcha en `deployment.md`, paso 12.

```bash
npx tsx --env-file=.env scripts/mb-index/reload.ts --dry-run   # todo menos publicar
npx tsx --env-file=.env scripts/mb-index/reload.ts             # publica; si el último volcado ya está en servicio, no hace nada
```

`--from <url>` cambia el origen de los volcados, para ensayar con un servidor local. Una corrida de prueba también reemplaza el índice de la base donde se arma.
En Windows necesita Node 22 (ADR 0108).

## `scripts/takedown-artist-photo.ts`

**Retiro a pedido** de la foto de un artista: vacía la foto y su crédito y marca
`artist.photo_blocked_at`, así el enriquecimiento no se la vuelve a asignar. `--undo` quita la
marca y deja al artista pendiente de un nuevo enriquecimiento.

```bash
tsx --env-file=.env scripts/takedown-artist-photo.ts <artist-uuid>
tsx --env-file=.env scripts/takedown-artist-photo.ts <artist-uuid> --undo
```

## `scripts/backfill-personnel-credits.ts`

Sincroniza los **créditos de personal** (instrumentos, voz, producción, ingeniería, arte) de
las ediciones representativas cuyo `release.personnel_synced_at` es `NULL`, y las pertenencias
de la banda cuando todavía no se sincronizaron (sin ellas un integrante se clasificaría como
invitado). La página de álbum lo hace en segundo plano; el script, en lote.

```bash
tsx --env-file=.env scripts/backfill-personnel-credits.ts --limit 20 --dry-run
tsx --env-file=.env scripts/backfill-personnel-credits.ts
```

Una request por álbum (más una por banda sin pertenencias). Reemplaza los créditos de personal
de la edición y de sus grabaciones en una transacción: si falla, se conservan los anteriores y
el álbum queda pendiente.

## `scripts/backfill-release-group-category.ts`

Reclasifica los release-groups ya ingeridos con la regla de categoría vigente (cambio
`redesign-song-page`, ADR 0020): un `Album` de MusicBrainz con tipos secundarios (Demo, Remix,
DJ-mix, Mixtape/Street, Spokenword, Interview, Audiobook, Audio drama, Field recording) ya no es
`studio` sino `live_other`. Una banda sonora (`Soundtrack` solo) sigue siendo `studio`. Antes de la corrección, esos discos figuraban
entre los álbumes de estudio del artista y podían ganarle al disco original en las reglas de
disco principal y de grabación original de la página de canción.

```bash
tsx --env-file=.env scripts/backfill-release-group-category.ts --dry-run --limit 5
tsx --env-file=.env scripts/backfill-release-group-category.ts
```

No guardamos los tipos secundarios, así que el script los vuelve a pedir en dos pasos: una
request por cada 100 discos de cada artista con discografía sincronizada, y después una
request por cada disco `studio` que ningún artista cubrió (stubs de apariciones). Solo escribe
`category` en las filas que cambian y lista cada cambio. Las ingestas nuevas ya aplican la
regla (`mapReleaseGroupCategory`); el script se corre una vez por base.

## `scripts/backfill-cover-mirror.ts`: carátulas sin archivo

El uso general del espejo (backfill, `--rewrite-urls`, `--revert`) está en el ADR 0018. Dos modos tratan las filas cuya
`cover_storage_key` anuncia un objeto que no está en el storage: la app sirve la URL, recibe 404 y pinta un disco vacío.

```bash
npx tsx --env-file=.env scripts/backfill-cover-mirror.ts --check-files              # solo lecturas: cuenta y lista
npx tsx --env-file=.env scripts/backfill-cover-mirror.ts --repair-files --limit=50  # vuelve a espejar hasta 50
```

Los dos imprimen primero el nombre de la base: conviene leerlo antes de reparar. `--check-files` no escribe ni sale a
internet (con `s3` hace un `HEAD` por carátula a nuestro bucket). `--repair-files` descarga de Cover Art Archive de a dos, solo la
miniatura de 250 px, y hasta `--limit` (100 por defecto); se repite en tandas hasta que no quede ninguna. Por cada una:

- la descarga funciona → sube el objeto y actualiza la fila; si el storage falla, queda la URL de CAA, que sí se ve;
- `404` en la fuente → anula la URL y la clave, y la interfaz muestra su marcador de siempre;
- error transitorio → no toca nada y se reintenta en la próxima corrida.

Las carátulas retiradas (`cover_blocked_at`) no se tocan. Con el driver `local`, desde un worktree sin `pnpm run uploads:link` el script
se niega a correr: miraría una carpeta vacía y daría todo por ausente. Los demás scripts no reparan esto: el backfill solo
toma filas sin clave, y `revalidate-cover-mirror.ts`, si el hash no cambió, solo actualiza la fecha.

Causa del caso de 2026-12-26 (632 filas en scratch, ninguna en la base real): `docs/06-operations/dev-server.md`, "Carátulas del
espejo con 404 según el checkout".

## `scripts/backfill-cover-color.ts`

Calcula el color de las carátulas de los álbumes que están en alguna colección física (`release_group.cover_color`, migración `0118`,
cambio `redesign-collection-vitrina-phase3`), para que la vista Lomos no empiece en gris. Los demás se calculan solos al listar una
colección o al espejar la carátula. Idempotente: solo toca lo que falta o salió de una carátula anterior.

```bash
npx tsx --env-file=.env scripts/backfill-cover-color.ts --dry-run
npx tsx --env-file=.env scripts/backfill-cover-color.ts
```

Una carátula que no se puede descargar no guarda nada y se reintenta; una imagen ilegible queda marcada y no.

## `scripts/backfill-profile-tone.ts`

Calcula el tono de los perfiles que ya tienen álbum definitorio (`user_showcase.profile_tone`,
migración `0097`, cambio `redesign-user-profile-phase3`). El tono se calcula solo al elegir o
cambiar el álbum; este script cubre los perfiles anteriores y sirve para recalcular si cambiaron
las carátulas (espejo, retiros). Idempotente.

```bash
npx tsx --env-file=.env scripts/backfill-profile-tone.ts --dry-run
npx tsx --env-file=.env scripts/backfill-profile-tone.ts
```

Lee cada carátula con `fetchImageBytes` (espejo propio o los hosts permitidos de las imágenes
para compartir; ninguna salida nueva). Una carátula que no se puede descargar deja el tono como
estaba; sin carátula o sin un matiz saturado, el perfil queda en ámbar (`NULL`).
