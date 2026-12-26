# ADR 0098 — «El que gana sigue» es un tercer formato del cuadro

## Estado

Aceptado (2026-12-26). Amplía los ADR 0083 (torneo como conjunto fijo de participantes) y 0084 (grupos + eliminación) sin cambiar sus reglas.
El comentario de la migración `0129` lo cita como «ADR 0097»: se renumeró al integrarse, y una migración aplicada no se edita.

## Contexto

En redes es común el juego «¿Olivia Rodrigo o Sabrina Carpenter?»: quien gana se queda y llega otro a retarlo, hasta que no queda nadie. No es
un cuadro (no hay rondas ni siembra que proteger) y su resultado depende mucho del orden: el último en entrar puede ganar con un solo duelo.

## Decisión

- **Un formato más, no tablas nuevas.** `tournament.format = 'winner_stays'` y `user_list.lamina_format = 'w4'…'w64'`. Con N participantes
  (cualquier número de 4 a 64) son N − 1 duelos, y cada uno es una ronda con un solo cruce en `bracket_pick` (`round` 1…63, `slot` 0). Así sirven
  «Arma la tuya», jugar sin cuenta, el código para compartir, la audiencia, la moderación y los triggers que ya existían.
- **El ganador no cambia de lado** y el rival nuevo entra por el otro.
- **Cambiar un duelo borra todos los que siguen**, y se avisa antes. En un cuadro sobreviven los que no dependían del cambio; aquí el rival sería
  otro, y contaría como voto un enfrentamiento que nadie vio.
- **El orden de entrada es del torneo** (`tournament.entry_order`): sorteado por el servidor, los mejor valorados al final o a mano. No se cambia
  en un cuadro ya creado (`PUT …/seeds` se rechaza): rompería la comparación entre partidas. La página no dice quién falta; es una sorpresa de la
  interfaz, no un secreto: el cliente recibe la lista completa para jugar sin esperar al servidor.
- **La racha cuenta solo lo elegido a mano.** «No conozco a…» deja a quien venía ganando, sin sumar ni cortar.
- **No hay «cuadro de la comunidad».** Simular una partida con los votos daría un campeón que depende del orden. Se cuenta con quién terminó cada
  partida y las rachas más largas, sin nombres de quienes jugaron.
- **No suma en «Los más coronados» ni en «Lo que dicen los cuadros»**, ni ocupa el lugar del cuadro destacado: sus títulos no se comparan con los
  de un cuadro. Sí aparece en el palmarés de la ficha, con el nombre del formato.

## Consecuencias

- La ronda final de un cuadro ya no sale de su tamaño como potencia de 2: en SQL está en un solo lugar (`src/services/laminas/final-round.ts`).
- Leer «es un cuadro» (`kind = 'bracket'`) no alcanza para saber si hay rondas o siembra que mostrar: hay que mirar `layout`.
- Quedan fuera: músicos por instrumento, torneos oficiales, en vivo y video para compartir.

## Alternativas consideradas

- **Tablas propias.** Repetiría torneo, participantes, audiencia, moderación y enlaces.
- **Juntar sus campeones con los de los cuadros.** Descartado: el último en entrar gana con un duelo.
