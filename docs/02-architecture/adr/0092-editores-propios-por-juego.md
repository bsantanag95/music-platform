# ADR 0092 — Un editor propio por juego, con direcciones en inglés

- **Estado:** aceptado (2026-12-18). Cambio OpenSpec `separate-game-editors`.
- **Contexto:** cuadro, tier list y Top se armaban en una sola página, `/me/cards?nueva=cuadro|tier|top`, con los otros dos formularios
  plegados debajo; el nombre del parámetro estaba en español. Torneo en vivo, liga y duelo ya tenían página propia (`/live/new`,
  `/leagues/new`, `/duels/new`). «Enfrentamientos» del menú Crear llevaba a `/search`, que no crea nada.
- **Decisión:**
  1. Una página de alta por juego, plana y en inglés, igual que las demás: `/brackets/new`, `/tier-lists/new`, `/tops/new`. Cada una muestra solo
     su formulario, con su título, su descripción y sus migas hacia Mis juegos. Descartado colgarlas de `/lists/tier-lists` (pestaña de la
     comunidad) o de `/tournaments` (`tournaments/[id]` ocupa ese segmento).
  2. «Arma la tuya» pasa a `?from=<id>` en cada editor, que solo resuelve lo de su tipo. `/me/cards?desde=<id>` se conserva porque la
     intención de registro y de Google guarda solo el id y no sabe de qué tipo de Lámina es: ahora despacha (redirección temporal) al editor
     que corresponde. Sin Lámina visible va al Top sin parámetros, sin revelar nada de ella. El contrato de las intenciones (ADR 0052, 0054, 0055)
     no cambia.
  3. `/me/cards?nueva=` sigue vivo como redirección temporal a los editores nuevos. `/me/cards/<id>` (editor de una Lámina ya creada) no cambia.
  4. `/duels/new` sin `a` es el primer paso de «Enfrentamientos»: tipo y buscador del primer lado, y de ahí a `/duels/new?a=<tipo>:<id>`. Un
     `a` presente pero inválido sigue siendo 404 (ADR 0082).
- **Consecuencias:** los enlaces a las altas (Mis juegos, Torneos, la pestaña de tier lists) usan las direcciones nuevas; el menú de usuario
  marca Juegos también en los editores. Pendiente: pasar a inglés `/me/cards/<id>` y los demás parámetros de intención (`lamina`, `discografia`,
  `anio`, `enfrentar`…), que no entran en este cambio.
