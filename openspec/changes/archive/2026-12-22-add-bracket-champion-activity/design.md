## Contexto

Los eventos de lista (Tops, tier lists y cuadros) salen de `listEventFeedQuery` y los comparten el feed, la actividad de la comunidad
y la actividad propia (`LAMINA_HAS_CONTENT` filtra qué Láminas «tienen algo que mostrar»). Para un cuadro era `kind = 'bracket'` a secas.

## Decisiones

### D1. «Tiene campeón» se decide en SQL, con el formato
La final es la elección de la última ronda de eliminación en el lugar 0: ronda 2, 3, 4, 5 o 6 en `b4…b64`, y una menos en `g8…g64`
(el cuadro tras los grupos es la mitad). Los pases directos solo existen en la primera ronda, así que la final siempre es un cruce
real y siempre se guarda. Un `CASE` sobre `lamina_format` sale de `BRACKET_FORMATS`, `bracketSizeOf` y `roundCount`, no de números
copiados: si se agrega un formato, el `CASE` lo recoge solo. Se descarta una columna `completed_at` (migración y relleno de lo ya
jugado) porque el dato ya está en `bracket_pick` y `setBracketPicks` reescribe todas las elecciones juntas, así que nunca quedan
elecciones sueltas de una ronda posterior sin las anteriores.

### D2. El campeón viaja en la misma consulta
La consulta trae el título del campeón con una subconsulta escalar (`bracket_pick` → `user_list_item` → artista, disco o canción), sin
consultas por entrada. `listEventFeedEntry` sigue siendo síncrona y devuelve `event: "completed"` y `list.champion` cuando lo hay.
Nombre: el título del disco o la canción, o el nombre del artista; el mismo que ve el dueño en el cuadro.

### D3. Sin cambios de datos
Nada de migraciones. La fecha de la entrada es la del último cambio de la lista (`updated_at`), como en el resto de Láminas: cambiar un
resultado de un cuadro terminado la sube, y borrar las elecciones la retira.

### D4. El diario queda fuera
`listen_entry` guarda una escucha de un objetivo con contexto y reacción; modelar un cuadro como una escucha inventaría datos. Se
documenta en la ayuda y en la spec en vez de forzarlo.
