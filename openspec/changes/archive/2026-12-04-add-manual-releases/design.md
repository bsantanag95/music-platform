## Context

Comprobado en el código sobre `main` (`b671ff6c`):

- `release_group.mbid`, `release.mbid` y `recording.mbid` admiten nulo.
- `getAlbumDetail` llama a `findOrIngestTracklist(rg.id, rg.mbid ?? "")`: sin una edición representativa guardada, un
  disco sin MBID pediría ediciones a MusicBrainz con un identificador vacío.
- Carátula, ediciones, personal y autoría ya se saltan cuando no hay MBID.
- Las marcas "fuera de la discografía" solo se aplican a filas con MBID: la sincronización no oculta un disco manual.
- Los géneros heredados del artista los mantiene la base (0060); un disco manual los recibe al acreditarlo.
- Hay tres caminos que crean release-groups desde MusicBrainz (browse de discografía y los dos "stubs" de búsqueda y
  calendario). Cualquiera puede crear una segunda ficha del mismo disco cuando MusicBrainz lo agregue.
- `release_group` tiene 25 referencias y `recording` 14; desde la 0100 las del contenido de las personas son `RESTRICT`.
- `refreshAlbumFromSource` no quita ediciones guardadas sin MBID.

## Goals / Non-Goals

Ver `proposal.md`.

## Decisions

### 1. Solo quien cura carga discos

Quien reporta ya aporta título y fuente; que una persona con permiso cargue evita spam, ediciones en disputa y la
necesidad de moderar el catálogo. Además lo escrito es del operador: no requiere todavía una cláusula de licencia para
aportes de las personas (sí la requerirán las fotos de la Fase 3). *Alternativa descartada:* propuestas de la comunidad
con confirmación (como los conciertos), desproporcionada mientras no se sepa el volumen.

### 2. El origen vive en `release_group`

Columnas `origin` (`musicbrainz` por defecto, o `manual`) y `source_url`. `CHECK`: `manual` implica `mbid` nulo y
`source_url` presente. Quién lo cargó queda en `catalog_curation_action`, no en la fila: la API del álbum la devuelve
entera. No se marcan ediciones ni grabaciones: se deducen del disco.
*Alternativa descartada:* inferir "manual" de `mbid IS NULL`, que también es cierto en filas de prueba y no guarda
procedencia.

### 3. La lista de canciones es obligatoria

Un disco manual se crea siempre con una edición representativa (`release` sin MBID) y al menos una pista, en una
transacción. Así la página, la valoración por canción y el diario funcionan sin casos especiales. Se agrega igualmente
una guarda en `getAlbumDetail`: sin MBID nunca se llama a MusicBrainz.

Las canciones son grabaciones nuevas. Reutilizar grabaciones existentes (una recopilación) queda fuera.

### 4. Sin carátula

La política vigente solo permite carátulas de Cover Art Archive (`data-licensing.md`); alojar una subida a mano sería
una exposición nueva, y las imágenes de Discogs no son libres. El disco usa la ficha tipográfica que ya existe. Si la
carátula importa, el camino es subir el disco a MusicBrainz.

### 5. Tipos

El formulario ofrece los mismos tipos que el reporte y los traduce a `category`, `primary_type` y `secondary_types`, de
modo que caiga en la sección correcta de la discografía: álbum → `Album`; EP → `EP`; sencillo → `Single`; compilado →
`Album` + `Compilation`; en vivo → `Album` + `Live`; otro → `Other`.

### 6. Editar conserva las canciones

Al guardar, las pistas se emparejan con las grabaciones actuales por título normalizado: las que siguen conservan su id
(y sus valoraciones). Las nuevas se crean. Las quitadas salen de la lista; la grabación se borra solo si no tiene
contenido de personas ni está en otra lista (la base lo impide con `RESTRICT`).

### 7. Borrar u ocultar

Borrar es posible solo sin contenido de personas; la base ya lo garantiza. Con contenido se ofrece ocultar
(`discography_unlisted_at`): sale de la discografía y de la búsqueda, y quien la tenga la sigue viendo.

### 8. Vincular conserva la ficha manual

Es la ficha que acumuló valoraciones y enlaces, así que recibe el identificador y la otra desaparece:

1. **Vista previa** (no escribe): lee el release-group y su edición representativa; empareja canciones por título
   normalizado y, a igualdad, por disco y posición; muestra las que quedan sin pareja y los conflictos.
2. Exige que algún artista acreditado en la fuente sea el del disco (por MBID): evita vincular un homónimo.
3. Si ya existe una ficha con ese identificador **sin** contenido de personas, se borra. **Con** contenido, no se puede
   vincular (`409`): unir contenido de dos fichas queda fuera.
4. En una transacción: el disco toma el `mbid` y pasa a `origin = musicbrainz`; cada grabación emparejada toma el `mbid`
   de la suya, salvo que ese identificador ya exista en otra grabación (se informa: la manual conserva sus valoraciones
   en su propia ficha).
5. Después, `refreshAlbumFromSource`, que se ajusta para quitar las ediciones sin MBID de un disco que sí lo tiene. Si
   la actualización falla, el disco sigue mostrando su lista manual y se puede repetir.

*Alternativas descartadas:* vincular solo (un sencillo y un álbum homónimos se confundirían); impedir que la
sincronización cree la segunda ficha (habría que bloquear tres caminos sin saber aún el artista); mover el contenido a
la ficha nueva (39 referencias entre disco y grabaciones).

### 9. Coincidencias calculadas, no guardadas

La cola consulta discos manuales con otro release-group del mismo artista principal y el mismo título normalizado. "No
es el mismo" se guarda (`catalog_link_dismissal`). Para títulos distintos se puede pegar el enlace de MusicBrainz.

### 10. Cierre del reporte

Nuevo código `added_manually` y columna `result_release_group_id` (`SET NULL`) en `catalog_report`. Crear el disco
desde un reporte no lo cierra solo: ofrece cerrarlo. El aviso enlaza al disco cuando lo hay.

### 11. Procedencia visible

La página del disco manual muestra "Agregado por el equipo del catálogo" y el dominio de la fuente con
`rel="noopener noreferrer nofollow"`. No nombra a la persona. Tras vincularlo, la línea desaparece.

## Risks / Trade-offs

- [Se carga un disco que ya estaba, con otro título] → aviso por título parecido al crear; la vinculación permite
  corregirlo si la otra ficha no tiene contenido.
- [Dos fichas del mismo disco con contenido en ambas] → no se pueden unir. La coincidencia aparece en la cola apenas
  existe la segunda ficha para vincular antes de que reciba contenido.
- [Una canción queda sin pareja al vincular] → sale del disco pero conserva ficha y valoraciones; la vista previa lo
  advierte.
- [Datos manuales equivocados] → fuente obligatoria y visible, y "Reportar un dato" funciona igual.
- [Los discos manuales nunca se actualizan solos] → es lo esperado hasta vincularlos.

## Migration Plan

1. Migración `0104_manual_releases.sql` (confirmar el número contra otras ramas). Solo agrega; las filas existentes
   quedan como `musicbrainz`.
2. Desplegar. Sin backfill.

Volver atrás: desplegar el código anterior. Los discos manuales seguirían visibles; el código anterior los mostraría
porque ya tienen su lista guardada.

## Open Questions

Ninguna bloquea el inicio. Decisiones tomadas que se pueden cambiar: solo curador, lista obligatoria, sin carátula,
procedencia visible.
