## Context

La fase 1 dejó dos piezas separadas: el **duelo** (`duel`, `duel_vote`, migración `0112`, ADR 0082), un objeto compartido
con un voto por cuenta, y el **cuadro personal** (`user_list` con `kind = 'bracket'`, `bracket_pick`, migración `0113`),
una Lámina de autor que nadie más puede jugar. Las reglas puras del cuadro viven en `src/lib/brackets/seed.ts` (siembra,
`applyPick`, `resolveByRatings`, `bracketRounds`, `bracketChampion`) y el servicio en `src/services/laminas/brackets.ts`.

La intención "Arma la tuya" ya existe para las Láminas (ADR 0052, `src/lib/laminas/intent.ts`): `?lamina=<id>` en el
registro lleva a `/me/cards?desde=<id>`, que hoy copia el formato de otra Lámina. `tournaments.md` §5.2 describe el
agregado: cada duelo jugado es una preferencia por pares, el cuadro comunitario se resuelve con votos directos, luego
Bradley-Terry y luego la nota de la casa.

## Goals / Non-Goals

**Goals:**

- Un torneo = un conjunto fijo de participantes al que pertenecen los cuadros; "Arma la tuya" suma un cuadro al mismo
  torneo.
- Un resultado de la comunidad determinista, explicable (votos por cruce) y barato de leer.
- Palmarés y duelos en artista, disco y canción; cuadros en el perfil.
- El motor de agregación separado del catálogo (`tournaments.md` §10): recibe ids de participantes y preferencias.

**Non-Goals:**

- Rondas con calendario o cierre, modo en vivo, grupos, ligas (fases 4–6).
- Hub "Jugar", Inicio, "Mi voto", notificaciones por jugadas (fase 3).
- Que un torneo cambie de participantes, o fusionar torneos con los mismos participantes creados por separado.

## Decisions

### D1. El torneo es una tabla propia; el cuadro la referencia

```
tournament (id, entity_type, size, origin_list_id → user_list ON DELETE SET NULL,
            created_at, change_version, computed_version, computed_at, plays, champion_seed, finalist_seed, result)
tournament_entry (tournament_id, seed, artist_id | release_group_id | recording_id)   -- num_nonnulls = 1, como user_list_item
user_list.tournament_id → tournament                    -- CHECK (kind = 'bracket') = (tournament_id IS NOT NULL)
UNIQUE (owner_id, tournament_id) WHERE tournament_id IS NOT NULL   -- un cuadro por cuenta y torneo
bracket_pick.automatic BOOLEAN NOT NULL
```

El resultado se guarda en la propia fila del torneo (`plays`, `champion_seed`, `finalist_seed`, `result` JSONB con cada cruce por
siembra) en lugar de una tabla `tournament_standing`: el palmarés solo necesita campeón y finalista, y la página lee el JSON entero.
Las marcas de viejo son `change_version` / `computed_version` (ver D4).

- **Por qué tabla propia y no "el cuadro original":** el original puede borrarse o volverse privado y el torneo debe
  seguir (los demás lo jugaron). `tournament_entry` guarda participantes y siembra de origen; `origin_list_id` solo da el
  título mientras ese cuadro sea público y visible.
- **Alternativa descartada:** identificar el torneo por el conjunto de participantes (hash). Dos personas que arman por
  separado "los discos de Radiohead" quedarían en el mismo torneo sin haberlo elegido, y cualquier cambio de catálogo
  (un disco nuevo) partiría el torneo. El torneo nace de un cuadro y se comparte por invitación.
- **Coherencia en la base:** que los ítems de un cuadro sean exactamente los participantes de su torneo es una regla
  entre filas; la valida el servicio al crear (copia desde `tournament_entry`) y no hay ruta que cambie participantes de un
  cuadro de torneo. `setBracketSeeds` sigue permitido (reordena los mismos ítems).
- **Backfill (migración):** por cada cuadro existente, un torneo con sus ítems como participantes y `position` como
  siembra, `origin_list_id` = ese cuadro. `bracket_pick.automatic` se agrega con `DEFAULT true` (las elecciones de la fase 1
  no cuentan, spec `tournaments`) y luego se quita el default: el servicio siempre lo escribe.

### D2. Qué cuenta y cómo se derivan las preferencias

- `setBracketPicks` recibe `automatic` por elección. La UI manda `false` al tocar un lado y `true` desde "Resolver por mis
  notas" y "No conozco a ninguno". Al reescribir una elección automática a mano pasa a `false`.
- Las preferencias no se guardan: se **derivan** de los cuadros (función pura `bracketPreferences(seeds, picks)` en
  `src/lib/brackets/`), reconstruyendo cada cruce con la siembra de *ese* cuadro: el ganador y el otro participante del
  cruce, solo de elecciones no automáticas. Así un cuadro borrado, oculto o de una cuenta desactivada deja de contar con
  solo filtrarlo al cargar, sin borrar nada aparte.
- Cuadros que cuentan: del torneo, dueño activo (no desactivado ni suspendido de lo social si así lo trata el resto de
  Láminas), no ocultos por moderación. La audiencia **no** filtra: el voto es anónimo (Privacidad lo dice).

### D3. Resolver el cuadro de la comunidad (puro, `src/lib/brackets/community.ts`)

Entrada: siembra de origen, preferencias `(winner, loser)[]`, nota media de la casa por participante (opcional).

1. Contadores directos `wins[a][b]`.
2. Bradley-Terry con el algoritmo MM (Hunter 2004): `p_i ← W_i / Σ_j n_ij / (p_i + p_j)`, normalizando por la media
   geométrica, con un **prior** de una victoria y una derrota virtuales contra un rival de fuerza 1 para cada
   participante con preferencias (evita fuerzas 0 o infinitas en invictos). Iteraciones fijas (máx. 200) con tolerancia
   1e-9: determinista.
3. Ronda por ronda con `bracketRounds` de la siembra de origen; cada cruce: directos → BT (solo si alguno tiene
   preferencias) → nota de la casa → mejor siembra. Devuelve por cruce `{ winner, directVotes, basis: 'direct' |
   'estimate' | 'rating' | 'seed' }`.
4. Tests de propiedades: determinismo, simetría (invertir todas las preferencias invierte los cruces directos), monotonía
   (sumar una victoria directa de A sobre B nunca hace perder a A ese cruce), siempre un campeón.

**Alternativa descartada:** Elo secuencial. Depende del orden de las jugadas, así que no es determinista ante el mismo
conjunto de preferencias y es difícil de explicar.

### D4. Recalcular sin perder actualizaciones

- En la misma transacción que cambia lo que cuenta (elecciones, borrado del cuadro, moderación, desactivación o borrado de
  cuenta) **triggers** suben `tournament.change_version`. Es SQL dentro de la transacción: no se pierde, y ningún camino del código
  (cascada al borrar una cuenta, moderación) tiene que acordarse. El recálculo guarda la versión que leyó en `computed_version`;
  una marca por tiempo (`result_stale_at`) perdía un cambio que confirmara durante un recálculo.
- El recálculo se programa con `scheduleBackground` (`@/lib/background`, ADR 0065) y puede descartarse bajo carga; por
  eso la página del torneo, si encuentra `change_version > computed_version`, **recalcula en línea** antes de leer (un
  torneo de 64 con miles de elecciones es milisegundos de CPU y una consulta). Las superficies de catálogo leen lo
  guardado aunque esté algo viejo.
- El recálculo toma un `pg_advisory_xact_lock` por torneo y escribe el resultado en `tournament` de una vez.

### D5. Páginas y API

- `POST /api/tournaments/[id]/play` con `{ title, fromBracketId? }`: crea el cuadro del visitante en el torneo (si puede ver
  `fromBracketId` y es de ese torneo, o si el torneo tiene página) o devuelve el suyo con `200` y `existing: true`. Ruta propia en
  vez de un origen más en `POST /api/me/cards`: sirve igual desde un cuadro y desde la página del torneo. La intención
  `?lamina=<bracketId>` → `/me/cards?desde=<bracketId>` muestra la invitación con el botón listo cuando la Lámina es un cuadro.
- `/<locale>/tournaments/[id]` es server-rendered (sin API de lectura nueva): servicio `getTournamentPage(id, viewerId)`.
  404 si ningún cuadro es público y visible.
- Sección de catálogo: `getEntityTournaments(entityType, id, viewerId)` con dos consultas por lote (palmarés vía
  `tournament` (campeón y finalista) + `tournament_entry`; duelos vía `duel.a_ref/b_ref` con el voto de quien mira). Se renderiza en
  la pestaña principal de artista, disco y canción, al final, sin pedir nada a MusicBrainz.
- Perfil: `listProfileBrackets(ownerId, viewerId)` con el filtro de audiencia que ya usan las Láminas.
- Compartir: target `tournament` con su cargador; reutiliza el marco del cuadro (`card.bracket`) con el campeón de la comunidad y
  las jugadas como firma, así que no hace falta un marco nuevo. `share_event.target_kind` suma `tournament`.

### D6. ADR

ADR 0083 "Torneo como agregado de cuadros personales": tabla propia vs. identidad por participantes, qué cuenta como
voto (manual, anónimo, filtrado al cargar), resolución directos → Bradley-Terry → nota → siembra, recálculo con marca
en la transacción. Cierra T10 en `tournaments.md` ("solo historial cara a cara" en la ficha).

## Risks / Trade-offs

- **Torneos populares con muchas jugadas** → el recálculo carga todas las elecciones del torneo. Mitigación: es una
  consulta por torneo, en segundo plano o en la página del torneo; si superara ~50k elecciones se pasaría a contadores
  `wins` materializados (anotado en el ADR, no ahora).
- **Bradley-Terry sin conexión entre grupos de participantes** (nadie enfrentó a un bloque con otro) → el prior acota las
  fuerzas y la etiqueta "estimado" lo hace visible; la nota de la casa sigue como desempate.
- **Brigadas que copian un cuadro para inclinar el resultado** → un cuadro por cuenta y torneo (índice único), límites de
  creación de Láminas existentes y el límite de entrada compartido (ADR 0067). La detección de votos inflados es de la
  capa en vivo (fase 6).
- **Las elecciones de la fase 1 no cuentan** → torneos antiguos arrancan en 0 jugadas aunque estén completos. Aceptado:
  no se puede saber qué fue automático, y contar de más es peor que empezar de cero (ver memoria del proyecto sobre no
  inventar valores de backfill).
- **El palmarés se ve aunque el torneo dependa del título de alguien** → solo torneos con página (un cuadro público y
  visible); al ocultarse todos, el palmarés lo pierde en la siguiente lectura.

## Migration Plan

1. `0114_tournaments.sql`: tablas, columnas, CHECK e índices; backfill de un torneo por cuadro; `automatic` con default
   `true` y luego sin default; `share_event` con `tournament`. Idempotente dentro de la transacción del runner.
2. Espejo en `schema.ts`, `sql-model.md`. Aplicar en scratch, correr el smoke test, y en la BD real solo cuando se pida.
3. Rollback: el cambio es aditivo; volver atrás el código deja columnas y tablas sin uso (no se borran datos de Láminas).

## Open Questions

- ~~¿Cuentan los cuadros de cuentas con suspensión social activa?~~ Resuelto: **sí cuentan**. La suspensión vence sola y no
  dispara un recálculo, y crear o jugar un cuadro privado no exige permiso social (ADR 0083).
