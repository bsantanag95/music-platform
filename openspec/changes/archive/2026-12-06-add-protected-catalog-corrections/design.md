## Context

El catálogo se cachea desde MusicBrainz. Los datos de este cambio se reescriben hoy desde muchos caminos:

| Dato | Quién lo vuelve a escribir |
|---|---|
| Nombre de artista | upsert de búsquedas, créditos y alineación (`upsertArtistFromMb`, `upsertArtistStub`), actualización forzada |
| País, lugares y fechas de artista | ficha cada 30 días (`saveArtistProfileFacts`) |
| Título y tipo de disco | discografía cada 7 días, actualización forzada |
| Fecha de disco | ingesta de ediciones (`persistCanonicalReleaseDate`), actualización forzada |
| Título de canción | toda ingesta de una edición que la contenga (`writeTracks`) |
| Duración de canción | actualización forzada |

Las fichas leen esas columnas directamente y `search_text` se genera a partir de nombre y título. El ADR 0064 dejó las
correcciones locales para el final justamente porque las sincronizaciones las pisarían.

## Goals / Non-Goals

**Goals:** corregir los campos de la propuesta con fuente obligatoria; protegerlos ante cualquier escritura; mostrarlo;
revisar y revertir.

**Non-Goals:** los de la propuesta. En particular, nada de listas de canciones ni créditos: son filas que se reemplazan,
no columnas, y necesitan otro mecanismo.

## Decisions

### 1. La corrección se escribe en la columna y la base la protege

El valor corregido se guarda en la columna de siempre (`artist.name`, `release_group.title`, …), así fichas, búsqueda,
orden y listas lo usan sin cambios. La protección es un trigger de Postgres.

Alternativas:
- **Capa de reemplazo al leer** (tabla aparte que se superpone): habría que tocar cada consulta que lee nombres y
  títulos, y `search_text` seguiría indexando el valor erróneo.
- **Que cada sincronización consulte las correcciones**: depende de acordarse en cada camino actual y futuro.

### 2. Marca en la fila y un trigger por campo

- `artist`, `release_group` y `recording` ganan `corrected_fields text[] NOT NULL DEFAULT '{}'`. La mantiene un trigger
  sobre la tabla de correcciones; la aplicación no la escribe.
- Por cada campo, un `BEFORE UPDATE OF <sus columnas>` con `WHEN ('<campo>' = ANY (OLD.corrected_fields))`. Una sola
  función genérica recibe el campo y sus columnas: guarda en la corrección lo que se intentaba escribir
  (`source_value`, `source_seen_at`) y devuelve las columnas a su valor anterior.
- Las filas sin correcciones no pagan ninguna consulta: el `WHEN` se evalúa sobre la propia fila.
- Que el trigger sea por columnas listadas en el `SET` permite saber que la fuente **volvió a decir** ese dato, también
  cuando coincide con la corrección. Vale igual para `INSERT … ON CONFLICT DO UPDATE`.

Para escribir el valor corregido no hace falta ninguna bandera para saltarse el trigger: dentro de una transacción corta
con el candado de la entidad se retira la protección anterior (si la hay), se escribe la columna y se inserta la
corrección, que vuelve a marcar la fila. Quitar es retirar la corrección y escribir después el valor de la fuente.

### 3. Tabla `catalog_correction`

Una fila por corrección: una sola ficha (`artist_id`, `release_group_id` o `recording_id`, `ON DELETE RESTRICT`),
`field`, `value` y `replaced_value` (JSONB con las columnas del campo: lo corregido y lo que decía la fuente),
`source_value`/`source_seen_at`, `source_url` obligatorio `http(s)`, `note` (≤500), `report_id`, `created_by`,
`removed_at`/`removed_by`. Retirar es marcar, no borrar. Un índice único parcial permite una activa por ficha y campo.
Los `CHECK` fijan qué campos admite cada tipo de ficha.

Campos y columnas:

| Ficha | Campo | Columnas | Vacío permitido |
|---|---|---|---|
| artista | `name` | `name` | no |
| artista | `country` | `country` (ISO 3166-1 de 2 letras) | sí |
| artista | `begin_area`, `end_area` | `begin_area_name`, `end_area_name` | sí |
| artista | `life_begin` | `life_begin` (`AAAA`, `AAAA-MM` o `AAAA-MM-DD`) | sí |
| artista | `life_end` | `life_end`, `life_ended` | sí |
| disco | `title` | `title` | no |
| disco | `type` | `category`, `primary_type`, `secondary_types` | no |
| disco | `date` | `first_release_date`, `first_release_year` (año o día) | sí |
| canción | `title` | `title` | no |
| canción | `duration` | `duration_sec` | sí |

"Vacío" sirve para quitar un dato que la fuente tiene mal y no se sabe cuál es el correcto. El tipo de disco se elige de
la misma lista que en los discos a mano y se traduce a las tres columnas con el mismo mapeo.

Las definiciones viven en un módulo puro (`src/lib/catalog-corrections.ts`) que usan validación, API e interfaz, y un
test comprueba que coincide con la migración.

### 4. Estados de revisión derivados, no guardados

| Estado | Condición |
|---|---|
| vigente | la fuente no se ha vuelto a leer o sigue diciendo `replaced_value` |
| la fuente coincide | `source_value` = `value` |
| la fuente cambió | `source_value` distinto de `value` y de `replaced_value` |

Los dos últimos se listan primero en `/curation`. **Mantener** toma `source_value` como nueva referencia
(`replaced_value`), así sale de la lista. **Quitar** restaura `source_value` y, si nunca se vio, `replaced_value`. Nada
cambia solo.

### 5. Qué se puede corregir

Solo fichas con identificador de MusicBrainz y discos de origen `musicbrainz`; nunca "Various Artists". El resto responde
`409 CATALOG_CORRECTION_UNAVAILABLE`. Un valor igual al actual es un error de validación. Cuando un disco manual se
vincula a MusicBrainz pasa a admitir correcciones.

### 6. API e interfaz

- `GET /api/curation/corrections?attention=&page=`; `GET /api/curation/corrections/targets/{type}/{id}`;
  `PUT /api/curation/corrections/targets/{type}/{id}/{field}` con `{ value, sourceUrl, note?, reportId? }`;
  `POST /api/curation/corrections/{id}/keep`; `DELETE /api/curation/corrections/{id}`. Todo con `catalog.curate`,
  `readJsonBody` y `withErrorHandling`. La carga inicial de las páginas es desde el servidor.
- Página `/curation/corrections/{type}/{id}`: cada campo con su valor actual, lo último visto en la fuente y el
  formulario. Se llega desde la ficha (enlace "Corregir datos" para quien cura) y desde un reporte con un campo
  corregible. Recuerda que primero conviene arreglarlo en MusicBrainz y ofrece actualizar desde allí.
- Aplicar con `reportId` cierra ese reporte como `corrected_here` en la misma transacción, como ocurre al publicar una
  foto. El reporte tiene que ser de esa ficha y de un campo compatible (`dates_place` cubre país, lugares y fechas).

El lugar traducido de Wikidata (`artist_localized_text.place_label`) tapa al lugar de MusicBrainz: con `begin_area` o
`country` corregidos la ficha arma el lugar con lo guardado.

### 7. Línea pública

Un componente de servidor `CorrectionNotice` en las cabeceras de artista, álbum y canción: "Corregido por el equipo:
título, fecha", cada dato enlazado a su fuente con el dominio visible y `rel="noopener noreferrer nofollow"`. No muestra
quién, ni la nota, ni el valor anterior. Sin correcciones no se hace ninguna consulta (la fila ya trae
`corrected_fields`).

### 8. Búsquedas y resúmenes

Las respuestas que arman resultados con texto de MusicBrainz para una ficha que ya está guardada deben usar el valor
guardado (hay que revisar al menos la búsqueda y las sugerencias de canciones). El resumen de la actualización forzada
calcula "cambió el título" comparando lo guardado antes y después.

## Risks / Trade-offs

- [Una sincronización futura usa `DELETE` + `INSERT` en vez de `UPDATE`] → hoy artistas, discos y grabaciones nunca se
  borran en las sincronizaciones; queda escrito en el ADR y las claves `RESTRICT` hacen fallar el borrado.
- [Lógica en triggers, invisible desde TypeScript] → una sola función genérica, comentada en el espejo del esquema, y un
  smoke test contra Postgres real en la lista del CI que ejercita los caminos de la tabla de contexto.
- [MusicBrainz fusiona la entidad en otra] → la corrección queda en la ficha vieja y no se traslada; la actualización ya
  avisa de la fusión.
- [`source_value` envejece si el dato no se vuelve a pedir] → se muestra con su fecha; "Actualizar desde la fuente" lo
  renueva.
- [`date` se escribe a veces solo por año] → lo visto en la fuente puede mezclar el año nuevo con el día corregido; se
  muestra como referencia y la actualización forzada escribe ambos.
- [El calendario de lanzamientos y la lista de ediciones muestran sus propios textos] → fuera de alcance y dicho en la
  guía.
- [Corrección equivocada de quien cura] → fuente obligatoria, línea pública, registro y quitar en un paso.

## Migration Plan

1. Migración aditiva (comprobar el número libre al implementar; hoy sería `0107`): columnas con valor por defecto, tabla,
   función, triggers y `CHECK` ampliados. Sin backfill.
2. Probar en un clon desechable; aplicar a las bases reales solo cuando la persona lo pida.
3. Vuelta atrás: retirar las correcciones activas (restaura la fuente) antes de revertir el código; la migración puede
   quedarse sin efecto, porque sin correcciones ningún trigger actúa.

## Open Questions

- Ninguna que bloquee. Número de ADR (hoy `0071`) y de migración se confirman al implementar, porque otras ramas pueden
  tomarlos antes.
