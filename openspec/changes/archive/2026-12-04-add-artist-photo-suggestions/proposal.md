## Why

La foto de un artista sale hoy solo de la imagen principal de su entidad de Wikidata. De 1003 artistas con la
discografía visitada en la base de desarrollo, 280 no tienen foto (2026-12-04): 172 tienen entidad de Wikidata sin
foto libre aceptada, 73 no tienen enlace a Wikidata y 35 aún no se consultaron. Parte de ellos puede tener una foto
libre en Wikimedia Commons que Wikidata no marca (no se midió cuántos), y quien conoce al artista no tiene forma de
proponerla.

Esta es la Fase 3a de los reportes de datos: sugerir una foto **por enlace a Commons**. Subir fotos propias queda
fuera, porque exige una cláusula de licencia en los Términos con revisión legal.

## What Changes

- Una persona con sesión y email verificado puede **sugerir una foto** pegando el enlace de un archivo de Wikimedia
  Commons. Antes de enviar ve la miniatura, el autor y la licencia que la app leyó en Commons.
- La app **solo acepta licencias libres** (la misma lista que ya se aplica), imágenes de un formato y tamaño mínimos, y
  nunca visita la dirección pegada: extrae el nombre del archivo y pregunta a la API de Commons.
- La sugerencia es un **reporte de datos** más (tipo nuevo): misma cola de curación, mismo tope diario, mismos estados
  y avisos.
- Quien cura **publica la foto** o rechaza la sugerencia. Al publicarla se vuelve a verificar la licencia.
- La foto elegida **manda sobre la automática** y sobrevive a la actualización de cada 30 días, que sigue comprobando
  que el archivo exista y siga siendo libre.
- Quien cura puede **volver a la foto automática**. El retiro a pedido sigue funcionando y también quita la elegida.
- Textos públicos (Ayuda y Fuentes de datos) y documentación actualizados; ADR nuevo, porque hoy la regla es usar
  solo la imagen principal de Wikidata.

### Goals

- Que una foto libre ya publicada en Commons pueda llegar a la ficha, con su crédito, revisada por una persona.
- Mantener las garantías actuales de licencia, crédito y retiro.

### Non-Goals

- Subir archivos propios (Fase 3b) y cualquier cesión o licencia de derechos por parte de quien sugiere.
- Fotos de otras fuentes, carátulas de discos y fotos para artistas que no están en MusicBrainz.
- Buscar candidatas en Commons automáticamente, galerías de varias fotos, recorte o punto focal.
- Retirar fotos desde la interfaz (sigue el script operativo).

## Capabilities

### New Capabilities
- `artist-photo-suggestions`: sugerir una foto por enlace a Commons, su vista previa y verificación, su revisión y
  publicación por quien cura y la vuelta a la foto automática.

### Modified Capabilities
- `artist-wikimedia-enrichment`: la foto puede ser la elegida por quien cura; la actualización la conserva mientras el
  archivo siga libre y el retiro a pedido también la quita.
- `catalog-data-reports`: tipo de reporte nuevo `photo_suggestion`.
- `catalog-report-review`: código de cierre `photo_applied`, que solo se alcanza publicando la foto.

## Impact

- **Base de datos:** migración `0106` (origen de la foto en `artist`; datos de la sugerencia y reglas en
  `catalog_report`; acciones nuevas en `catalog_curation_action`).
- **Código:** `services/wikimedia` (formato y tamaño del archivo), `services/catalog/artist-wikimedia.ts`,
  `services/catalog-reports`, rutas de `/api/catalog-reports` y `/api/curation`, consola de curación y cabecera del
  artista.
- **API:** rutas y códigos de error nuevos (`docs/04-api/contracts.md`, `errors.md`).
- **Servicios externos:** consultas a la API de Commons por el cliente único, en primer plano y con tope por persona.
  Sin dependencias nuevas.
- **Textos públicos:** `/help` y `/about/data-sources`. No se agrega cláusula a los Términos porque quien sugiere no
  entrega contenido propio ni concede derechos; es una lectura propia, no una revisión legal.
