# ADR 0066: El catálogo admite discos cargados a mano

**Estado:** Aceptada (2026-12-03, `add-manual-releases`). Amplía los ADR 0064 y 0012 sin reescribirlos.

## Contexto

Hay discos que no están en MusicBrainz y que no se pueden o no se quieren subir allí. El ADR 0064 resolvía los reportes
solo desde la fuente, así que esos quedaban en espera sin salida.

## Decisión

1. **Solo quien cura escribe.** Las personas siguen reportando. Evita spam, disputas de edición y moderar el catálogo.
2. **El origen vive en `release_group`** (`origin`, `source_url`). Un disco manual no tiene `mbid` y exige fuente.
3. **Siempre con lista de canciones**, en una edición representativa propia: las páginas y lo social no necesitan casos
   especiales y nunca se consulta la fuente por él.
4. **Sin carátula.** La política solo admite las de Cover Art Archive.
5. **La base decide qué tiene contenido** (`RESTRICT`, 0100): sin contenido se borra; con contenido se oculta.
6. **Vincular conserva la ficha manual**, con confirmación humana y mismo artista. La otra ficha desaparece solo si está
   vacía. La vista previa ejecuta la vinculación en una transacción que se deshace, así muestra exactamente lo que pasará.

## Alternativas descartadas

- Propuestas de la comunidad con confirmación (como los conciertos): desproporcionadas sin conocer el volumen.
- Vincular automáticamente por título: un sencillo y un álbum homónimos se confundirían.
- Mover el contenido a la ficha nueva: 39 referencias entre disco y grabaciones.

## Consecuencias

- Si MusicBrainz trae el disco y las dos fichas acumulan contenido antes de vincular, no se pueden unir.
- Un disco manual no se actualiza solo hasta vincularlo.
- El catálogo deja de ser de solo lectura para quien cura; los textos de Ayuda y Fuentes de datos lo dicen.
