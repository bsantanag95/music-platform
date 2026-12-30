# ADR 0106 — La búsqueda de artistas y álbumes usa el índice local; MusicBrainz es el respaldo

## Estado

Aceptado (2026-12-30), fase 2 de 3. Continúa el ADR 0105, que dejó el índice cargado sin usarlo. Mediciones en `docs/03-data/musicbrainz-local-index.md`.

## Contexto

Buscar un artista o un disco esperaba turno en la cola de MusicBrainz (ADR 0067), con un tope de 4 s (ADR 0096). El índice responde en milisegundos, pero
no conoce lo añadido desde su última carga, puede faltar o fallar, y su orden se pierde si la búsqueda lo recalcula con las reglas de siempre: los discos
bajaban de 28 a 15 aciertos de 29.

## Decisión

- **Un módulo elige la fuente** (`src/services/catalog/search/remote-source.ts`). Con texto y, como mucho, los filtros rápidos (Solista o Grupo, tipo de
  disco, década), responde el índice. El resto de criterios y «Artista - Título» van a MusicBrainz.
- **MusicBrainz también responde** si el índice no está configurado, falla, supera 1 s o no tiene ningún nombre igual o que contenga el texto. Tras tres
  fallos seguidos, el índice se salta 30 s.
- **Cuando responde el índice, su nivel y su notoriedad mandan**, y lo local se clasifica con la misma función. La actividad en la plataforma sigue delante de
  la notoriedad. «Artista explorado» deja de contar: suplía la falta de una notoriedad fiable. Con MusicBrainz, el orden es el de siempre.
- **Una lista no cambia de fuente a mitad:** «Cargar más» sigue donde empezó o falla.
- **«Buscar también en MusicBrainz»** al final de lo que da el índice cubre lo recién añadido, y gasta un turno solo si alguien lo pide.
- **Lo notorio primero:** la consulta recorre antes los discos con dos ediciones o más y sus artistas, con índices parciales, y el resto solo si faltan
  resultados. Lo que no se recorre se anuncia como «más de N».

## Alternativas descartadas

- **Preguntar siempre a MusicBrainz en segundo plano:** gasta el mismo turno que antes.
- **Reordenar con las reglas de siempre:** pierde los aciertos medidos.
- **Cancelar desde Node lo que tarda (`query.cancel()`):** postgres.js abre otra conexión cuyo error no se puede capturar y tumbó el proceso. El corte lo pone
  la base.

## Consecuencias

- La misma consulta puede ordenarse distinto si el índice falla: sin él no hay notoriedad con la que ordenar igual.
- Ya no se recorren miles de homónimos desde la lista: para eso está el enlace.
- El índice envejece hasta que se recarga a mano. **No conviene activarlo en producción antes de la fase 3** (recarga semanal y aviso de antigüedad).
- Canciones sigue gastando un turno para reconocer al artista.
