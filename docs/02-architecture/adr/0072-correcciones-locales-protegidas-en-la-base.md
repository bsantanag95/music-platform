# ADR 0072: Las correcciones locales del catálogo se protegen en la base de datos

**Estado:** Aceptada (2026-12-05, `add-protected-catalog-corrections`). Amplía los ADR 0064 y 0066 sin reescribirlos.

## Contexto

El catálogo se cachea desde MusicBrainz y sus datos se reescriben desde muchos caminos (búsquedas, créditos, fichas,
discografías, ingesta de ediciones, actualización forzada). El ADR 0064 dejó para después las correcciones hechas aquí
porque cualquiera de esos caminos las habría pisado.

## Decisión

1. **Solo datos de ficha, con fuente obligatoria:** nombre, país, lugares y fechas de un artista; título, tipo y fecha de
   un disco; título y duración de una canción. Solo en fichas que vienen de MusicBrainz.
2. **El valor corregido va en la columna de siempre.** Fichas, búsqueda, orden y listas lo usan sin cambios.
3. **La protección vive en Postgres** (migración 0108): `corrected_fields` marca la fila y, por cada campo, un
   `BEFORE UPDATE OF <columnas>` devuelve la columna a su valor y guarda en `catalog_correction` lo que se intentó
   escribir. Para cambiar un dato protegido hay que retirar antes la corrección, en la misma transacción.
4. **Nada cambia solo.** Si la fuente dice otra cosa o llega a coincidir, la corrección se queda y se lista primero en
   curación; quien cura la mantiene o la quita. Quitar restaura lo último visto en la fuente.
5. **Se dice en público** qué datos corrigió el equipo, con su fuente; no quién, ni la nota, ni el valor anterior.
6. **Nada se envía a MusicBrainz.** La pantalla recuerda que lo ideal es corregir allí.

## Alternativas descartadas

- Una capa que reemplace los valores al leer: habría que tocar cada consulta que lee nombres y títulos, y `search_text`
  seguiría indexando el dato erróneo.
- Que cada sincronización consulte las correcciones: depende de acordarse en cada camino actual y futuro.
- Quitar la corrección sola cuando la fuente coincide: una coincidencia puede ser pasajera y la decisión es editorial.
- Corregir listas de canciones y créditos: son filas que se reemplazan, no columnas; necesitan otro mecanismo.

## Consecuencias

- Hay lógica en triggers, invisible desde TypeScript. La cubren un test que compara la migración con
  `src/lib/catalog-corrections.ts` y `scripts/smoke-test-catalog-corrections.ts`, en el CI.
- La protección rige para `UPDATE` (también `ON CONFLICT DO UPDATE`). **Ninguna sincronización puede borrar y volver a
  insertar artistas, discos o grabaciones**; las claves `RESTRICT` de `catalog_correction` hacen fallar el borrado.
- Lo que arma texto a partir de respuestas de MusicBrainz para una ficha guardada tiene que usar lo guardado
  (`src/services/catalog/search/corrected.ts`).
- Con el lugar de inicio o el país corregidos, la ficha deja de usar el lugar traducido de Wikidata para ese artista.
- El calendario de lanzamientos y la lista de ediciones muestran sus propios textos y no reflejan las correcciones.
- Si MusicBrainz fusiona una entidad en otra, la corrección queda en la ficha vieja.
