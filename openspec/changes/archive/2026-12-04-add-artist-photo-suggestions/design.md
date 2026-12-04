## Context

`services/catalog/artist-wikimedia.ts` toma la foto de la propiedad P18 de la entidad de Wikidata que declara
MusicBrainz, la valida con `decidePhoto` (licencia libre) y la guarda en las columnas `photo_*` de `artist` con su
crédito. La actualización corre cada 30 días y **reemplaza** lo guardado. `photo_blocked_at` implementa el retiro a
pedido (ADR 0021).

Los reportes de datos (ADR 0064) ya dan formulario, cola de curación (`catalog.curate`), estados, tope diario,
repetidos, aviso a quien reportó, auditoría y su paso por la descarga y el borrado de la cuenta.

## Goals / Non-Goals

**Goals:**
- Publicar en la ficha una foto libre de Commons que Wikidata no marca, revisada por una persona.
- Que ninguna sincronización la pise ni la deje publicada si deja de ser libre.
- Reutilizar la cola de reportes en vez de crear un circuito paralelo.

**Non-Goals:**
- Subidas de archivos, otras fuentes, carátulas, artistas fuera de MusicBrainz.
- Búsqueda automática de candidatas, galería, recorte, retiro desde la interfaz.

## Decisions

### La sugerencia es un reporte de datos

Tipo nuevo `photo_suggestion`, solo sobre un artista con identificador de MusicBrainz y distinto de "Various
Artists". Columnas nuevas en `catalog_report`: `proposed_photo_file` (nombre del archivo) y `proposed_photo` (JSONB con
miniatura, autor, licencia y enlaces tal como se leyeron al enviar, validado con Zod al leer). El nombre del archivo
entra en el índice único de reportes abiertos. La cola pinta la miniatura desde esa copia, sin consultar a Commons por
cada fila.

*Alternativa:* tabla propia de sugerencias. Duplicaría estados, avisos, topes, auditoría y exportación.

### Qué enlaces se aceptan

Función pura (`parseCommonsFileUrl`), con tests de propiedades:
- página de archivo: `https://commons.wikimedia.org/wiki/File:…` (también `commons.m.wikimedia.org`);
- archivo o miniatura: `https://upload.wikimedia.org/wikipedia/commons/…` (o `thumb.wikimedia.org`).

Se rechaza cualquier otro host y los archivos locales de una Wikipedia (`/wikipedia/en/…`), que suelen ser de uso
justo. El servidor **nunca visita la dirección**: extrae el nombre y consulta la API de Commons por el cliente único
(`wikimedia.getImageInfo`), así no hay superficie de SSRF.

### Verificación

La misma `decidePhoto` más dos reglas para lo que elige una persona: tipo `image/jpeg`, `image/png` o `image/webp`, y al
menos 250 px por lado en el original. `getImageInfo` pide además `mime` y `size`. Se verifica tres veces: en la vista
previa, al enviar (no se confía en la vista previa) y al publicar.

Las consultas son de primer plano (una persona espera): con la cola saturada o Commons caído fallan rápido con
`503 PHOTO_SOURCE_UNAVAILABLE` y no se escribe nada (ADR 0065). La vista previa tiene un tope de 30 por persona y hora
con el limitador compartido (ADR 0067), y exige lo mismo que reportar.

### Publicar y cerrar es una sola acción

`POST /api/curation/reports/{id}/photo`: verifica en Commons fuera de la transacción (ADR 0063) y, en una transacción
corta con el candado del artista, escribe las columnas `photo_*`, marca `photo_origin = 'curated'`, cierra el reporte
como `resolved` / `photo_applied`, registra la acción y emite el aviso. El cierre genérico no acepta `photo_applied`:
no puede quedar un reporte "publicado" sin foto. Las demás sugerencias abiertas del artista siguen pendientes.

### La foto elegida y la sincronización

Columna `artist.photo_origin` (`wikidata` por defecto, o `curated`, que exige archivo). Con `curated`, la
actualización no mira P18: vuelve a verificar **el archivo elegido**, también en artistas sin enlace a Wikidata.

| Resultado | Efecto |
|---|---|
| Sigue libre | se conserva y se actualiza el crédito |
| Borrado o ya no libre | se quita, el origen vuelve a `wikidata` y rige P18 como antes |
| Commons no responde | no cambia nada |

Bajo el candado se relee el artista: si cambió el origen, el archivo o el bloqueo mientras se consultaba, no se
escribe (mismo criterio que hoy).

### Volver a la foto automática y retiro

- "Volver a la foto automática" (solo `catalog.curate`, en la página del artista): vacía la foto, pone el origen en
  `wikidata` y actualiza desde Wikimedia; si falla, queda sin foto hasta la próxima actualización.
- El retiro a pedido (script) también pone el origen en `wikidata`. Con la foto bloqueada no se aceptan sugerencias ni
  se publican las pendientes (`409 ARTIST_PHOTO_BLOCKED`): el pedido de retiro se respeta.

### Entradas

- Artista sin foto: "Sugerir una foto" junto a la cabecera, para quien tiene sesión.
- Artista con foto: desde "Reportar un dato", campo foto, un acceso a "Sugerir otra foto".
- El diálogo explica dónde encontrar el enlace, que la licencia debe ser libre y que quien tiene una foto propia puede
  subirla a Commons. Pide confirmar que la foto muestra a ese artista.

### Esquema (`0106`)

`artist.photo_origin` con sus `CHECK`; en `catalog_report`, las dos columnas, el tipo nuevo, los `CHECK` de datos y de
resolución rehechos (con `IS NOT NULL` explícito en columnas nulables) y el índice único; en
`catalog_curation_action`, `apply_artist_photo` y `revert_artist_photo`.

### Documentación

ADR nuevo (se prevé 0069) que amplía la decisión 3 del ADR 0021; confirmar el número y el de la migración antes de
unir, porque hay otras sesiones trabajando en paralelo.

## Risks / Trade-offs

- **Persona equivocada u homónimo** → solo publica quien cura, viendo la miniatura junto a la foto actual y el enlace
  a la página del archivo.
- **Archivo mal licenciado en Commons** (subido sin derechos) → la licencia declarada no lo garantiza; se mantiene el
  retiro a pedido y la actualización quita lo que Commons borre.
- **El archivo cambia bajo el mismo nombre** → la actualización solo comprueba existencia y licencia; se corrige con
  "Volver a la foto automática" o el retiro.
- **Recorte poco favorable** en la cabecera → quien cura puede no publicarla; el punto focal queda fuera.
- **Cuánto ayuda** → no se sabe cuántos de los artistas sin foto tienen una libre en Commons; para el resto hace falta
  la Fase 3b.

## Migration Plan

Aplicar `0106` (aditiva salvo los `CHECK` y el índice que se rehacen; las filas existentes quedan con origen
`wikidata`). No hay backfill. Para volver atrás, las fotos elegidas se revierten desde la interfaz antes de retirar el
código.
