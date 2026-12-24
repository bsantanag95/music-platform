## Context

`tournament.stats` guarda por torneo y siembra `{champion, finals, won, played}` sobre los cuadros que cuentan (cualquier audiencia, solo
elecciones a mano, sin moderación ni cuentas desactivadas). `getEntityTournaments` ya suma esas cifras por entidad en los torneos con página
(`hasPage()`) y al menos `COMMUNITY_MIN_PLAYS` jugadas. La vista Cuadros es `TournamentsView view="brackets"`.

## Goals / Non-Goals

**Goals:** un ranking por tipo de participante, entre todos los torneos, con las mismas cifras que la ficha.

**Non-Goals:** ranking por persona, por género o por período; torneos de músicos aparte; ligas y torneos en vivo; gráficos.

## Decisions

- **D1. Una consulta agregada.** `tournament_entry` ⋈ `tournament` ⋈ `jsonb_array_elements(stats->'entries')` por siembra, con `hasPage()` y
  `plays >= 3`, agrupada por `(entity_type, ref)`: `sum(champion)`, `sum(finals)`, `sum(won)`, `sum(played)`, `count(DISTINCT tournament)`;
  `HAVING count(DISTINCT tournament) >= 2 AND sum(champion) > 0`. Mismo universo que la ficha, para que sus cifras coincidan.
- **D2. Orden** veces campeón ↓, finales ↓, `won/played` ↓, nombre ↑ (estable). Puesto compartido con el mismo valor de campeón y finales
  («1.», «1.», «3.»).
- **D3. Tipos.** `artist` incluye los torneos de músicos (el participante es un artista); `release-group` y `recording` aparte. Las filas se
  resuelven con `resolveSides` (nombre, cara, enlace a la ficha) en una consulta por tipo.
- **D4. Bloque y página.** El bloque va en la vista Cuadros sin filtros ni búsqueda activos y en la primera página; el tipo se elige con el
  parámetro `crowned` (enlaces, sin JavaScript), por defecto el primero con datos. Sin nadie que pase el umbral en ningún tipo, no se
  muestra. La página completa toma `type` y muestra 50 filas.
- **D5. Coste.** La consulta recorre los torneos con página; con el contador de consultas se comprueba que es una por tipo. Si se vuelve
  lenta, se guarda materializada (otro cambio): hoy no hace falta.

## Risks / Trade-offs

- Las cifras pueden ir atrasadas en un torneo que cambió y nadie abrió desde entonces, igual que la ficha.
- Un participante que solo está en un torneo nunca entra, aunque lo ganen siempre: es la decisión de umbral.
