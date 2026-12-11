# ADR 0084 — Fase de grupos sobre el mismo motor del cuadro

## Estado

Aceptado (2026-12-11, `add-tournaments-phase4`).

## Contexto

- La fase 4 de `docs/05-features/tournaments.md` (§4, §12) suma el formato **grupos + eliminación**: grupos de 4, todos contra todos, y
  los dos primeros de cada grupo a un cuadro.
- El cuadro personal (ADR 0082) guarda sus elecciones en `bracket_pick (round 1–6, slot)`, y el torneo (ADR 0083) deriva de ellas las
  preferencias por pares, marca el resultado como viejo con triggers y lo recalcula. Las reglas son funciones puras de
  `src/lib/brackets/` que comparten cliente y servidor.
- Un duelo de grupo es, para el voto, lo mismo que un cruce: dos participantes y un ganador elegido a mano o por notas.

## Decisión

1. **El formato vive en la Lámina y en el torneo.** `lamina_format` suma `g8`, `g16`, `g32`, `g64` (total de participantes) y
   `tournament.format` (`knockout` | `groups`, default `knockout`) lo copia; "Arma la tuya" crea el cuadro con el mismo. Mínimo 8: con 4
   habría un solo grupo. Migración `0115`.
2. **Las elecciones de grupo van en `bracket_pick` con `round = 0`** y `slot = grupo·6 + duelo` (hasta 96 con 16 grupos;
   `chk_bracket_pick_slot` distingue la ronda 0 de las demás). Así guardar, validar con el cuadro bloqueado, contar votos (`automatic`) y
   marcar el resultado viejo (triggers de 0114) siguen siendo un único camino.
   - Descartado: una tabla `group_pick`. Duplicaba la FK del ganador, la columna `automatic`, el trigger del torneo y la lectura del
     recálculo sin ganar integridad: que el ganador sea uno de los dos del duelo ya es una regla del servicio, como en la eliminación.
3. **Grupos desde la siembra, sin sorteo**: bombos de G (G = grupos) en serpentina. Determinista: dos cuadros del mismo torneo tienen los
   mismos grupos, que es lo que hace comparables sus votos.
4. **Tabla y paso**: puntos = victorias; entre dos empatados decide su duelo, entre tres o más las victorias entre ellos y la siembra.
   Pasan los dos primeros. La eliminación empieza cuando todos los grupos están decididos, con los primeros (A…) y los segundos en el mismo
   orden como siembra: con la siembra estándar el primero de un grupo nunca se cruza con el segundo del suyo en la primera ronda.
5. **Las reglas reciben el formato** (`bracketRounds(items, picks, layout)` y compañía; `knockout` por defecto): la fase de grupos es la
   ronda 0 y va primero. Quien indexaba las rondas por `round − 1` busca por número (`roundMatches`, `findMatch`).
6. **Comunidad**: cada duelo de grupo se decide con el criterio de un cruce (votos directos, Bradley-Terry, nota de la casa, siembra); las
   tablas salen con el desempate del punto 4 y la eliminación con sus clasificados. El resultado guardado suma los duelos con `round = 0`.
7. **Imágenes**: la Lámina del cuadro y la del torneo muestran la eliminación con el formato en el antetítulo; las tablas de hasta 16
   grupos no se leerían en 1080 px. Las páginas sí las muestran.

## Consecuencias

- Los cuadros y torneos existentes siguen iguales (formato `knockout` por default, sin backfill).
- Un cuadro de 64 en grupos son 96 duelos de grupo y 31 de eliminación: "Resolver el grupo por mis notas" evita jugarlos uno a uno.
- Cambiar un resultado de grupo puede cambiar quién pasa: las elecciones de eliminación que dejan de llegar a su cruce se borran, con el
  mismo aviso que al cambiar un cruce temprano.
- La liga (fase 5) puede reutilizar la tabla de grupos (todos contra todos) con más participantes.
