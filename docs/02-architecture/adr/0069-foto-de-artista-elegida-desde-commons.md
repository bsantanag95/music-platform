# ADR 0069: La foto de un artista puede elegirse a partir de una sugerencia, desde Commons

**Estado:** Aceptada (2026-12-04, `add-artist-photo-suggestions`). Amplía la decisión 3 del ADR 0021 y el ADR 0064 sin
reescribirlos.

## Contexto

La foto de un artista salía solo de la imagen principal (P18) de su entidad de Wikidata. En la base de desarrollo, 280 de
1003 artistas con la discografía visitada no tenían foto (2026-12-04). Parte puede tener una foto libre en Wikimedia
Commons que Wikidata no marca, y quien conoce al artista no podía proponerla.

## Decisión

1. **Se sugiere un enlace a un archivo de Commons, no se sube nada.** Quien sugiere no entrega contenido propio ni
   concede derechos, así que no hace falta una cláusula nueva en los Términos (lectura propia, no revisión legal).
2. **El servidor nunca visita el enlace.** Extrae el nombre del archivo (solo `commons.wikimedia.org` y
   `upload.wikimedia.org` o `thumb.wikimedia.org` bajo `/wikipedia/commons/`) y consulta la API de Commons por el cliente
   único.
3. **Mismas garantías de licencia**, más dos para lo que elige una persona: JPEG, PNG o WebP y al menos 250 px por lado.
4. **La sugerencia es un reporte de datos** (`photo_suggestion`): misma cola, topes, avisos, auditoría y exportación.
5. **Solo quien cura publica**, y publicar cierra la sugerencia en un mismo paso (`photo_applied`).
6. **La foto elegida manda** (`artist.photo_origin = 'curated'`): la actualización no mira P18, solo reverifica su
   archivo; si deja de ser libre o de existir la quita y vuelve a regir Wikidata. Quien cura puede volver a la
   automática, y el retiro a pedido la quita y bloquea nuevas sugerencias.

## Alternativas descartadas

- Subir archivos propios: exige licencia en los Términos, almacenamiento y moderación de imágenes. Queda para después.
- Publicar sin revisión: homónimos, fotos de otra persona y vandalismo.
- Tabla propia de sugerencias: duplicaría el circuito de reportes.
- Buscar candidatas en Commons por nombre: confunde homónimos, lo que el ADR 0021 evita.

## Consecuencias

- Una licencia mal declarada en Commons no se detecta; la cubren la revisión y el retiro a pedido.
- Si el archivo cambia bajo el mismo nombre, la actualización no lo nota.
- Los artistas sin ninguna foto libre en Commons siguen sin foto.
