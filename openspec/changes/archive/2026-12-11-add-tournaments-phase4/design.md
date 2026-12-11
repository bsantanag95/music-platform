## Context

Fases 1–2: el cuadro es `user_list` (`kind = 'bracket'`, `lamina_format` `b4`…`b64`), las elecciones `bracket_pick (round 1–6, slot)`, y
el torneo agrega los cuadros (ADR 0083). Las reglas son funciones puras de `src/lib/brackets/` que comparten cliente y servidor.

## Goals / Non-Goals

**Goals:** formato grupos + eliminación con el mismo motor, el mismo voto y el mismo resultado de la comunidad.
**Non-Goals:** empates en grupos (en el modo personal se elige un ganador por duelo, como en la eliminación), grupos de otro tamaño
que 4, cantidad de clasificados distinta de 2, ligas (fase 5).

## Decisions

### D1. El formato vive en la Lámina y en el torneo

`lamina_format` suma `g8`, `g16`, `g32`, `g64` (el número es el total de participantes). `tournament.format` (`knockout` | `groups`) lo
copia; "Arma la tuya" crea el cuadro con el mismo. Mínimo 8: con 4 habría un solo grupo y una final entre sus dos primeros.

### D2. Grupos desde la siembra, por bombos

Con G = N/4 grupos, el bombo k tiene las siembras (k−1)·G+1 … k·G. El grupo g recibe del bombo 1 la siembra g, y de los siguientes en
serpentina (bombo 2 al revés, bombo 3 al derecho, bombo 4 al revés): la suma de siembras de cada grupo es la misma y los dos favoritos de
cada bombo nunca comparten grupo. Determinista: la siembra decide, sin sorteo (reordenar la siembra rearma los grupos y borra las
elecciones, como hoy).

### D3. Elecciones de grupo en `bracket_pick`, ronda 0

`round = 0`, `slot = grupo·6 + duelo` (hasta 96 con 16 grupos). Orden de los duelos de cada grupo por jornada: 1–4, 2–3 · 1–3, 4–2 ·
1–2, 3–4 (posición dentro del grupo). Reutilizar la tabla mantiene un único camino para guardar, validar, contar votos y marcar el
resultado viejo (triggers de 0114). La alternativa, una tabla `group_pick`, duplicaba todo eso sin ganar integridad (la regla "el ganador es
uno de los dos" ya es del servicio).

### D4. Tabla y desempate

Puntos = victorias. Entre empatados: si son dos, el duelo entre ellos; si son tres o más, las victorias entre ellos y luego la siembra.
Un grupo está decidido cuando sus 6 duelos tienen ganador.

### D5. Eliminación tras los grupos

Empieza cuando todos los grupos están decididos (antes, sus cruces están "por definir"). Sus participantes, en orden: primeros de cada
grupo (grupo A … ) y después los segundos en el mismo orden; con la siembra estándar el primero del grupo g se cruza con el segundo del
grupo G−1−g, nunca del suyo. Las rondas 1… y las reglas son las de la eliminación directa sobre esa lista. Cambiar un resultado de grupo
puede cambiar quién pasa: las elecciones de eliminación que ya no llegan a su cruce se borran (el editor avisa antes, como hoy).

### D6. La API de las reglas recibe el formato

`bracketRounds(items, picks, format)` devuelve la fase de grupos (ronda 0) seguida de las rondas de eliminación; `livePicks`, `applyPick`,
`resolveRound`, `bracketPreferences` y el campeón lo reciben igual, con `knockout` por defecto. Quien indexaba por `round − 1` busca la
ronda por su número.

### D7. Comunidad

Cada duelo de grupo se resuelve con el mismo criterio que un cruce (votos directos, Bradley-Terry, nota de la casa, siembra); las tablas
salen de esos ganadores con el desempate de D4; la eliminación de la comunidad usa sus clasificados. El resultado guardado suma los duelos
de grupo con `round = 0`.

### D8. Imágenes

La Lámina del cuadro y la del torneo muestran la eliminación (como hoy) con un antetítulo «Grupos + eliminación»: las tablas no caben
legibles en una imagen de 1080 px con 16 grupos. La página sí las muestra.

## Risks / Trade-offs

- Un cuadro de 64 en grupos son 96 duelos + 31: "Resolver por mis notas" por grupo evita el cansancio.
- La siembra decide los grupos sin sorteo: predecible y explicable, a cambio de que dos personas con la misma siembra tengan los mismos
  grupos (que es justo lo que el torneo necesita para comparar votos).
