## Context

`recomputeTournament` (ADR 0083) ya lee, por cada cuadro que cuenta, sus ítems y sus elecciones, y guarda en `tournament` el cuadro de la comunidad
(`result`), el campeón, el finalista y `plays`. La página lee lo guardado y, si está viejo, recalcula en línea (`ensureTournamentFresh`).
`bracketPreferences` convierte las elecciones hechas a mano de un cuadro en pares ganador/perdedor; `bracketRounds` (`seed.ts`) da las rondas
según formato.

## Goals / Non-Goals

**Goals:** las cuatro cifras por participante, con las mismas reglas de qué cuenta que el cuadro de la comunidad, guardadas y sin costo al leer.

**Non-Goals:** estadísticas entre torneos (ranking global); por persona («tus elecciones»); gráficos; ligas y torneos en vivo; exportar.

## Decisions

### D1. Qué es cada cifra
Por cuadro que cuenta, con sus ítems traducidos a participantes del torneo:
- **Cruces ganados / jugados**: los pares de `bracketPreferences` (solo elecciones a mano; en grupos incluye los duelos de grupo).
- **Terminado**: el cuadro tiene la elección de la final y es a mano. Lo automático no cuenta, como en el cuadro de la comunidad.
- **Veces campeón / en la final**: en los cuadros terminados, el ganador de la final / los dos de la final.
- **Ronda alcanzada** (solo cuadros terminados): la ronda en la que quedó eliminado, «campeón» si ganó la final; en grupos, «fase de grupos» si no
  pasó. Se reconstruye recorriendo las elecciones del cuadro (a mano o automáticas: describen el cuadro tal como quedó).
- **Ronda típica**: la mediana de la ronda alcanzada; con un número par, la menor de las dos centrales (no promete más de lo que pasó). Sin cuadros
  terminados, no hay.
- Porcentajes sobre los cuadros terminados (campeón, final) y sobre los cruces jugados (ganados). Se redondean al mostrarse, no al guardarse.

### D2. Función pura
`src/lib/brackets/stats.ts` recibe, por cuadro, los ítems (con su participante), las elecciones y el formato, y devuelve las cifras por
participante. Sin base: se prueba con tests y propiedades (`fast-check`): la suma de veces campeón es el número de cuadros terminados; la de veces
en la final, el doble; ganados ≤ jugados; la suma de ganados es la de jugados / 2… (cada cruce tiene un ganador y un perdedor).

### D3. Guardado
Nueva columna `tournament.stats jsonb` (no en `result`: es un arreglo de cruces que lee más de una superficie; mezclar formas obligaría a migrar
lo guardado). Forma: `{ finished: number, finalRound: number, entries: [{ seed, champion, finals, won, played, typicalRound }] }` con `typicalRound` como entero
(0 grupos, 1.. rondas de eliminación, `rounds + 1` campeón) o `null`. Por siembra, como `result`. La migración suma 1 a `change_version` de todos
los torneos: `ensureTournamentFresh` los recalcula al abrir su página; mientras, `stats` es `null` y la sección no se muestra.

### D4. Umbral
Se muestra con `plays >= minPlays` (3), igual que el cuadro de la comunidad, y con el mismo aviso de cuántas faltan. Con 1 o 2 jugadas las cifras
mostrarían las elecciones de cuadros concretos, que pueden ser privados.

### D5. Tabla
Sección «Estadísticas» después del cuadro de la comunidad: participante (nombre con su enlace y, en un torneo de músicos, sus bandas; sin
imagen, para que la tabla sea compacta), «Campeón» (`12 · 40 %`),
«Final», «Cruces» (`18/25 · 72 %`), «Llega a». Ordenada según la propuesta. En el teléfono, la tabla se desplaza en horizontal con la primera
columna fija. Una nota bajo la tabla explica sobre cuántos cuadros terminados se calcula y que lo automático no cuenta.

## Risks / Trade-offs

- [El recálculo hace más trabajo] → es lineal en elecciones, sobre datos que ya lee; sin consultas nuevas.
- [Hasta que se abre su página, un torneo viejo no tiene estadísticas] → aceptado: se calculan al primer acceso; el palmarés no las usa.
- [Ronda típica en grupos con pases directos] → se reconstruye con `bracketRounds` del formato real; cubierto por tests de grupos y byes.
