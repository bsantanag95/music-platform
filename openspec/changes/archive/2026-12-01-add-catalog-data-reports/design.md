## Context

El catálogo se completa bajo demanda desde MusicBrainz, Wikimedia y Cover Art Archive. Nadie lo edita. Estado actual
relevante, comprobado en el código:

- La discografía se vuelve a leer cada 7 días y la ficha cada 30, y ambas **sobrescriben** lo guardado.
- La lista de canciones se ingiere una sola vez; `track` se inserta con `ON CONFLICT DO NOTHING`, así que volver a pedir
  la edición no corrige posiciones ni quita pistas.
- Los créditos de un disco y de una grabación (`credit`) solo se agregan, nunca se quitan.
- Los créditos de personal y de autoría sí se reemplazan al guardarlos, pero solo se piden una vez.
- `syncArtistProfileFacts({ force })` no actualiza `artist.name` ni `disambiguation`.
- Ninguna tabla referencia `track.id`: lo social cuelga de `recording` y `release_group`.
- `content_report` es de moderación de contenido social, con sus propios objetivos, motivos y estados.

## Goals / Non-Goals

**Goals:**

- Recibir reportes estructurados del catálogo y resolverlos actualizando desde la fuente.
- Que "Actualizar desde la fuente" refleje de verdad lo que hoy dice la fuente, incluidas las pistas y los créditos.
- Dejar los reportes que necesiten carga o corrección manual identificables para las fases siguientes.

**Non-Goals:**

- Edición manual, entidades locales, fotos aportadas, géneros, rol de curador, "Mis reportes" (ver `proposal.md`).

## Decisions

### 1. Tabla propia `catalog_report`, no extender `content_report`

Otro ciclo de vida (en espera, duplicado, nota para quien reporta), otros objetivos (artista, disco, grabación o
ninguno), otro permiso y datos propuestos estructurados. Meterlo en `content_report` obligaría a volver condicionales
sus `CHECK`. *Alternativa descartada:* una tabla genérica de reportes con `jsonb`, que perdería las restricciones en la
base.

Columnas: `reporter_id` (`ON DELETE CASCADE`, como `content_report`), `kind`, `artist_id` / `release_group_id` /
`recording_id` (`RESTRICT`: es texto de una persona, mismo criterio que la 0100 de `fix-db-medium-priority`), `field`, `details`, `source_url`, `proposed_name`, `proposed_release_type`,
`proposed_year`, `status`, `resolution_code`, `curator_note`, `duplicate_of_id` (`SET NULL`), `resolved_by`
(`SET NULL`), `resolved_at`, `created_at`, `updated_at` (trigger).

- `kind`: `wrong_data`, `missing_info`, `missing_release`, `missing_artist`, `duplicate_or_misattributed`.
- `status`: `pending`, `on_hold` (abiertos), `resolved`, `rejected`, `duplicate` (cerrados).
- `resolution_code`: `corrected` | `already_available` (resuelto); `no_evidence` | `not_an_error` | `not_supported`
  (rechazado).
- Los `CHECK` por `kind` (qué objetivo y qué datos exige cada uno) usan `IS NOT NULL` explícito: con un nulo, `IN`
  da `NULL` y el `CHECK` lo acepta (error ya corregido en la 0094).
- Repetidos: índice único parcial por persona, tipo, objetivo, campo y `search_key` del nombre propuesto, solo sobre
  `pending` y `on_hold`. La regla vive en la base, no en una consulta previa.

### 2. `on_hold` en lugar de más estados

Cubre tanto "lo corregí en MusicBrainz y aún no se refleja" como "no se puede arreglar en la fuente, espera la carga
manual". La nota del curador distingue. La Fase 2 parte de esos reportes. *Alternativa descartada:* rechazar como "no
soportado" lo que se podrá arreglar después, que perdería el pedido.

### 3. Actualizar es una acción separada de cerrar

El curador actualiza, mira el resumen de lo que cambió y decide. Cerrar solo tras actualizar con éxito obligaría a
acertar qué cambio resuelve cada reporte.

### 4. Actualización forzada: primero pedir todo, después escribir

Sigue el ADR 0063: las requests a la fuente van fuera de toda transacción y la escritura en una transacción corta con
el candado de la entidad. Si una request falla, no se escribe nada de ese paso.

**Artista** (`refreshArtistFromSource`), en tres pasos independientes, cada uno con su resultado:

1. Ficha e integrantes (`syncArtistProfileFacts({ force: true })`) más `name`, `disambiguation` y `type` de la misma
   respuesta, solo en este camino forzado.
2. Discografía completa (`syncArtistDiscography` con `forceFullWalk` e `ignoreFreshness`).
3. Wikimedia (`enrichArtistFromWikimedia({ force: true })`), que respeta `photo_blocked_at`.

**Álbum** (`refreshAlbumFromSource`):

1. Lookup nuevo `musicbrainz.getReleaseGroup` (título, tipos, `artist-credit`, relación `wikidata`), en el único
   cliente de salida.
2. Browse de ediciones: resumen y fecha canónica (se reutiliza `release-editions.ts`).
3. `getRelease` de la edición representativa y de cada otra edición ya ingerida.
4. Escritura: datos del disco, **reemplazo** de sus créditos, y por cada edición ingerida reemplazo de `track`, de los
   créditos de sus grabaciones, de personal y de obras. Si cambia la edición representativa se intercambia la marca,
   como `recanonicalize`. Las grabaciones nunca se borran: conservan valoraciones, diario y listas aunque salgan de la
   lista de canciones.

Reemplazar los créditos del disco es lo que corrige una atribución a un homónimo: hoy la sincronización dejaría el
crédito viejo para siempre.

**Fusiones en la fuente:** si el lookup devuelve un identificador distinto al guardado, no se escribe nada y se informa
al curador. Unir dos entidades queda fuera de esta fase.

**Reporte sobre una canción:** el curador elige uno de los discos donde aparece y actualiza ese disco; no hay un camino
aparte por grabación.

### 5. La actualización responde en la misma petición

Es una acción puntual de una persona con permiso y el resumen es lo que necesita ver. *Alternativa descartada:* una
cola en segundo plano con consulta de estado, que no existe en el proyecto y no se justifica para este volumen. Un
artista con mucha discografía puede tardar decenas de segundos (1,1 s por request, hasta 20 páginas); la interfaz
muestra progreso indeterminado y el botón se bloquea. `singleFlight` evita dos ejecuciones a la vez.

### 6. Permiso `catalog.curate`, sin rol nuevo

Corregir el catálogo no es moderar personas, así que no se reutiliza `moderation.review_content`. Lo tiene `admin`. Un
rol `catalog_curator` exigiría cambiar los `CHECK` de roles sin nadie a quien dárselo todavía; el permiso permite
agregarlo después sin tocar rutas. La página es `/curation`, separada de `/moderation`.

### 7. Auditoría en `catalog_curation_action`

Una actualización cambia el catálogo para todos: queda quién, cuándo, sobre qué, con qué reporte y el resumen
(`jsonb`), además de cada cambio de estado. *Alternativa descartada:* `moderation_action`, cuyos objetivos y acciones
son de contenido social y que además dispara avisos de moderación.

### 8. Aviso `catalog_report`

Un aviso al cerrar (no al pasar a "en espera"), sin actor, no desactivable (responde a una acción propia), en "Para ti".
Columna `catalog_report_id` en `notification`, clave de grupo `catalog_report:<id>`, emitido por `emit.ts` en la misma
transacción del cierre. No se emite si quien cierra es quien reportó. No va al resumen semanal.

### 9. Enlaces de fuente: se guardan, nunca se visitan

Solo `http` y `https`, con largo máximo. El servidor no los descarga (evita SSRF) y la cola los muestra con el dominio
visible y `rel="noopener noreferrer nofollow ugc"`. El texto libre se muestra como texto plano.

### 10. Quién puede reportar

Sesión, email verificado, sin suspensión social vigente y hasta 10 reportes en 24 horas. No se exige antigüedad de la
cuenta (a diferencia de crear conciertos): un reporte no se publica ni cambia nada por sí solo.

## Risks / Trade-offs

- [Reemplazar pistas quita una canción que alguien valoró] → la grabación se conserva con todo lo social; solo cambia a
  qué disco figura. Test que lo fija.
- [Actualizar un artista marca fuera de la discografía discos que antes mostraba] → es el comportamiento semanal actual;
  el resumen informa cuántos se ocultaron y se recuperaron.
- [La fuente está caída o responde 503] → no se escribe el paso fallido, el resumen dice cuál falló y el reporte sigue
  abierto.
- [La petición supera el tiempo máximo del hosting] → los pasos son independientes e idempotentes: repetir completa lo
  que falte. El hosting no está elegido; revisar al desplegar.
- [Actualizaciones del curador compiten con las visitas por el límite de 1 request por segundo] → solo el permiso
  `catalog.curate` puede lanzarlas y no hay actualización masiva.
- [Spam o enlaces maliciosos] → email verificado, tope diario, sin repetidos, nada es público.
- [Reportes que nadie atiende] → la cola ordena por antigüedad y muestra el total pendiente; no se promete plazo en los
  textos.
- [Lo que no se puede arreglar en la fuente queda "en espera"] → es el límite aceptado de la Fase 1.

## Migration Plan

1. Migración `0101_catalog_reports.sql` (la `0100` la ocupa otra rama en curso): tablas,
   índices, `CHECK`, columna y restricciones de `notification`. Solo agrega.
2. Desplegar el código. Sin backfill.
3. Dar el rol `admin` a quien vaya a curar, por el procedimiento actual de roles.

Para volver atrás basta desplegar el código anterior: las tablas nuevas no afectan a nada existente. Los datos del
catálogo ya actualizados no se revierten (son los de la fuente).

## Open Questions

Ninguna bloquea el inicio. Valores propuestos y fáciles de cambiar: tope de 10 reportes diarios, exigir email
verificado y no permitir reportar durante una suspensión social.
