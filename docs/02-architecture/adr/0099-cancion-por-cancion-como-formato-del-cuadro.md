# ADR 0099 — «Canción por canción» es un cuarto formato del cuadro

## Estado

Aceptado (2026-12-27). Amplía los ADR 0083 (torneo como conjunto fijo de participantes), 0084 (grupos + eliminación) y 0098 («El que gana sigue»)
sin cambiar sus reglas.

## Contexto

Dos discos se comparan canción por canción: la primera de uno contra la primera del otro, y gana el que se lleva más cruces. No es un cuadro: los
cruces no dependen entre sí, no hay rondas ni final, y lo que compite de verdad son los discos, no las canciones. Los discos no tienen el mismo
número de canciones y algunas (intros, interludios) no tienen por qué competir.

## Decisión

- **Un formato más.** `tournament.format = 'versus'` y `user_list.lamina_format = 'v3'…'v20'`, con el número de **cruces**. Las canciones son los
  participantes, de a pares: las del lado A en las posiciones impares y las del B en las pares. El cruce *i* es `(ronda 1, slot i)`. Así sirven
  «Arma la tuya», jugar sin cuenta, la audiencia, la moderación y los triggers del recálculo.
- **Los dos lados son del torneo** (`tournament_side`: `a`/`b` y su disco). La tabla admite también un artista, para la fase siguiente. Un disco
  con un duelo no se puede borrar (`RESTRICT`), como sus canciones.
- **Un cruce no altera otro.** Cambiar uno conserva los demás, sin aviso.
- **Saltar un cruce** se guarda como la canción A con `automatic = true`: queda resuelto, no suma para nadie y no es un voto. Se reusa la columna
  que ya significa «no lo eligió la persona», en vez de un ganador nulo que rompería la clave foránea de la elección.
- **El empate lo decide quien jugó.** `user_list.tie_side` guarda con quién se queda y solo vale con todo resuelto y marcador igualado: si un cambio
  rompe el empate, se borra. Mostrar el 5 a 5 y quién lo decidió es más honesto que inventar un criterio.
- **La comunidad vota cruce por cruce** y gana el disco con más cruces; con empate, el que tiene más votos en total. Desde 3 jugadas, y oculto para
  quien no terminó su partida, que puede pedir verlo.
- **Los cruces los arma quien crea**, con una propuesta: las intros, los interludios y las pistas de menos de 90 segundos quedan fuera, diciendo por
  qué, y vuelven con un toque. Una canción que está en los dos discos no compite.
- **No suma** en «Los más coronados», «Lo que dicen los cuadros» ni «Lo coronaron», ni puede ser el cuadro destacado: su campeón es un disco y sus
  participantes son canciones.

## Consecuencias

- Quien ganó un cuadro ya no sale siempre de la elección de la final: `src/services/laminas/final-round.ts` cuenta aquí el marcador, con la misma
  regla que `versusState`.
- `tournament.size` es par y va de 6 a 40 en este formato.
- El color de cada campo sale de la carátula y se corrige para que el texto contraste (`versus-palette.ts`); sin color guardado, uno de reserva.
- Quedan fuera: artistas (por canciones o por discos enteros), en vivo, torneos oficiales y video para compartir.

## Alternativas consideradas

- **Tablas propias.** Repetiría torneo, participantes, audiencia, moderación, enlaces y juego sin cuenta.
- **Dos listas de canciones ordenadas por cada persona.** Es otro juego, más largo, y no se puede sumar cruce por cruce.
- **Recortar siempre al disco más corto.** Descartado: quien crea decide cuántos cruces hay y cuáles.
