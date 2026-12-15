## Decisions

**D1 · Mismo cálculo.** La nota 1–100 de un disco o una pista usa `communityScore` (ADR 0088): promedio con el centro
de banda para las valoraciones sin puntaje, mínimo 5. La discografía agrupa por disco y estrellas con `count(detailed_score)`
y `sum(detailed_score)` y arma ambas cifras (media y nota) en TypeScript; las pistas, igual por grabación.

**D2 · Una sola consulta para las pistas.** `getTrackCommunityRatings(recordingIds)` devuelve solo las pistas con al menos 5
valoraciones, `{ averageStars, score, count }`; el servidor entrega ambas cifras y el cliente elige cuál dibujar, así
cambiar de formato no pide nada.

**D3 · Preferencia.** `useCommunityFormat` (`stars` | `score`) en `localStorage`, con el patrón de hidratación de la
discografía: el primer render usa estrellas (igual en servidor y cliente) y después se lee lo guardado. La compartición
entre listados es por la misma clave. El interruptor «Nota de la comunidad» del listado de canciones tiene su propia
clave y por defecto está apagado; el control no aparece si ninguna pista llega al umbral.

**D4 · Dibujo.** En estrellas, `★ 4,3` (como hoy). En 1–100, la insignia circular pequeña de `community-score-badge`, sin
texto ni «/100». En la tabla de discografía se mantiene el conteo «(128)».

**D5 · Orden.** Con el formato 1–100, ordenar por «Media» usa la nota; con estrellas, la media (los empates por estrellas
ya no distinguen, la nota sí).
