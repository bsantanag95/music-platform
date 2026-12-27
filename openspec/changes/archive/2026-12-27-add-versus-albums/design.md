## Context

Mockups en `mockups/versus-2026-12/`. Elegidas (2026-12-27): **C, «Terreno»**, para jugar, y **B, «Dos listas»**, para el en vivo y el resultado.

Un cuadro personal es una lista `kind = 'bracket'` con elecciones en `bracket_pick (round, slot, winner)`, dentro de un `tournament` de
participantes fijos (ADR 0083). «El que gana sigue» entró como tercer formato sin tablas nuevas (ADR 0098).

## Goals / Non-Goals

**Goals:** jugar dos discos canción por canción de principio a fin, con y sin cuenta; resultado de la comunidad; dejar el modelo listo para artistas.

**Non-Goals:** artistas, en vivo, torneos oficiales del formato y video.

## Decisions

### D1. Cuarto formato del cuadro, más una tabla para los lados

`BracketLayout` suma `versus`. Los participantes son las canciones que se cruzan: el cruce _r_ (desde 0) es `(round = 1, slot = r)` entre las
siembras `2r + 1` (lado A) y `2r + 2` (lado B). Ningún cruce depende de otro, así que cambiar uno no borra nada.

Lo que falta es quién es cada lado: `tournament_side (tournament_id, side, release_group_id, artist_id)`, con dos filas por torneo. `artist_id`
queda listo para la fase 2, pero en este cambio un `CHECK` exige disco.

_Alternativa:_ tablas propias para todo. Descartada: repetiría audiencia, moderación, juego sin cuenta, «Arma la tuya», enlaces y recálculo.
_Alternativa:_ doce duelos directos agrupados. Descartada: hay un solo duelo por par (`uq_duel_pair`), y sus votos vendrían de fuera del juego.

### D2. Esquema (número de migración a confirmar al implementar)

- `tournament_side`: PK `(tournament_id, side)`, `side IN ('a', 'b')`, índice por disco para la ficha.
- `chk_tournament_format` suma `versus`; `chk_tournament_size`, un número par de 6 a 40 en este formato. Sin `instrument` ni `entry_order`.
- `chk_user_list_lamina_format` suma `v3`…`v20` para `kind = 'bracket'`; el número es el de cruces.
- `user_list.tie_side TEXT`: `a`, `b` o nulo; solo con un `lamina_format` de este tipo.
- `bracket_pick` no cambia: la ronda 1 ya admite 32 cruces.

### D3. «No conozco alguna» se guarda como elección automática

`winner_item_id` es obligatorio. Se guarda la canción del lado A con `automatic = true`, que en este formato significa «sin voto»: no suma al marcador
ni a la comunidad. Una sola función pura, `versusScore`, lee el marcador; ningún otro código interpreta ese ganador, y la interfaz no lo marca.

_Alternativa:_ permitir un ganador nulo. Descartada: obligaría a todos los lectores de elecciones, también los de otros formatos, a tratar el nulo.

### D4. Fin de la partida y empate

Termina con todos los cruces resueltos y marcador distinto, o con empate y `tie_side` puesto. Si después se cambia un cruce y deja de haber empate,
`tie_side` se borra en la misma transacción. El marcador se muestra como empate y dice con qué lado se quedó la persona. `tie_side` no es un voto
de la comunidad. Se juegan todos los cruces aunque uno ya haya ganado; la pantalla lo avisa.

### D5. Qué canciones se ofrecen

- Las pistas de la edición representativa, en su orden y sin repetir. Si el disco no tiene pistas guardadas, se piden al elegirlo, como al abrirlo.
- Se proponen fuera las de título con «interlude», «interludio», «intro», «outro» o «skit» como palabra, y las de menos de 90 segundos. Sin duración
  conocida, solo cuenta el título. No se intenta detectar instrumentales: no hay un dato fiable. Es una regla pura y siempre reversible.
- Una canción que está en los dos discos queda fuera de ambos, y se dice.
- Hacen falta 3 canciones por lado. El máximo de cruces es el lado más corto, hasta 20, y ese es el valor inicial.

### D6. Cómo se arman

El cliente arma los cruces con funciones puras y envía los pares ya hechos; el servidor comprueba que cada canción sea de su disco y no se repita.

- **Por orden** (inicial): la primera que compite contra la primera.
- **Por fuerza:** nota propia de mayor a menor; después, nota media de la casa; después, orden del disco.
- **Al azar.** Se puede volver a sortear.
- **A mano:** tocar dos canciones del mismo lado las intercambia, también con una que quedó sin cruce. Con teclado, igual: son botones.

Los cruces se fijan al crear y son los mismos para todos. Se pueden editar mientras no haya elecciones ni otra partida en el torneo, como hoy.

### D7. Pantalla «Terreno»

Componente propio, `VersusPlay`, con `useBracketGame` y las piezas de `play-parts.tsx`.

- El ancho de cada campo (el alto, en el teléfono) va de 31 % a 69 % según la diferencia. Es refuerzo: el marcador siempre está en números.
- Con movimiento reducido, el campo cambia sin animación. Cada voto anuncia el marcador a lectores de pantalla.
- «Escuchar» ofrece las dos canciones del cruce y nunca vota.

### D8. Los colores

Salen de `release_group.cover_color`, que ya se calcula para la colección. Una función pura `versusPalette(a, b)`:

- ajusta la luminosidad hasta que el texto tenga contraste de 4,5:1;
- si los dos se parecen demasiado, usa para el lado B un color de reserva fijo;
- sin color guardado, usa el de reserva y pide el cálculo en segundo plano.

Nunca se distingue un lado solo por color: cada uno lleva nombre y carátula.

### D9. Resultado de la comunidad

- Desde 3 jugadas. Cada cruce lo gana la canción con más votos; igualados, nadie. Gana el disco con más cruces; con empate, el que suma más
  votos en total; si también empatan, es empate.
- Todos votan los mismos pares, así que no hace falta Bradley-Terry ni nota de la casa. `tournament.result` guarda los votos por cruce y el lado
  ganador; `champion_seed` y `finalist_seed` quedan nulos, porque gana un lado y no una canción.
- El resultado aparece al terminar la partida propia o con «Ver el resultado sin jugar».
- Los votos por canción sí entran en las estadísticas de participante del torneo.

### D10. Qué no mezcla

Queda fuera de «Los más coronados», «Lo que dicen los cuadros», «Lo coronaron» y del cuadro destacado. En la ficha del disco aparece en su sección
Torneos con el marcador de la comunidad. En la ficha de la canción no aparece: ganar un cruce no es ganar un torneo.

### D11. El mismo par, varias veces

Puede haber varios torneos del mismo par, porque los cruces cambian. Para no repartir los votos sin motivo, el alta muestra el más jugado con
página, si existe, con un enlace para jugarlo. No impide crear otro.

### D12. Nombre, direcciones e imagen

«Canción por canción» / «Track by track». Alta en `/versus/new`, vista en `/tournaments/versus`; la partida sigue en `/me/cards/<id>` y el torneo en
`/tournaments/<id>`. La imagen es tipográfica: los dos campos, el marcador y hasta 3 canciones ganadoras, sin carátulas. Reutiliza el tipo `bracket`.

## Risks / Trade-offs

- **Muchos lectores suponen que un cuadro tiene un campeón** → el tipo nuevo obliga a tratarlo donde `tsc` lo marque; test que recorre los cuatro formatos en feed, Mis juegos, perfil, listado y compartir.
- **La elección automática guarda un ganador que no lo es** → un solo lector (D3) y un test que lo comprueba en marcador, comunidad y actividad.
- **El armado decide el resultado** → los cruces se ven antes de jugar y son iguales para todos.
- **El filtro deja fuera una canción querida** → es una propuesta visible, con su motivo, y se revierte con un toque.
- **Otra rama toma el mismo número de migración o de ADR** → se confirma contra `main` antes de aplicar y antes de integrar.

## Migration Plan

Aditiva, va antes del despliegue. Volver atrás exige borrar primero las partidas del formato.

## Open Questions

Ninguna que bloquee.
