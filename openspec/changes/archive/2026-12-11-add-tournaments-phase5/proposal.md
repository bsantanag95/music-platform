## Why

La fase 5 de `docs/05-features/tournaments.md` (§3, §4, §5.2, §12): **ligas con jornadas, temporadas, y ascenso y descenso**. Los cuadros
(fases 1–4) son personales; la liga es el formato comunitario por calendario: cada jornada abre duelos que vota todo el mundo, la tabla se
llena sola y subir de división es una noticia para compartir.

## What Changes

- **Liga** creada por cualquier cuenta (hasta 3 con temporada en curso): título, tipo (artistas, discos o canciones), cadencia de las
  jornadas (diaria o semanal), de 1 a 4 divisiones de 4 a 20 participantes y plazas de ascenso y descenso (1 a 3).
- **Temporada**: todos contra todos dentro de cada división (método del círculo; con un número impar, un libre por jornada). Cada jornada
  abre sus duelos durante un día o una semana; la siguiente empieza cuando cierra la anterior.
- **Cada partido es un duelo propio** (`duel.kind = 'league'`): página, comentarios, compartir y "Mi voto" como cualquier duelo, pero solo se
  vota mientras su jornada está abierta (regla del servicio y trigger en SQL) y el reparto se ve tras votar o al cerrar. No cuenta como el
  enfrentamiento directo del par.
- **Puntos (decisión T7)**: con 55 % o más, el ganador suma 3 y el perdedor 0; con 51 a 54 %, 2 y 1; con 50–50 (también sin votos), 1 y 1. El
  resultado se congela al cerrar la jornada.
- **Tabla** por división: puntos, diferencia (suma de los márgenes en puntos porcentuales), victorias y el orden de alta. Zonas de ascenso y
  descenso marcadas.
- **Fin de temporada** cuando cierran todas sus jornadas. Quien creó la liga empieza la siguiente: los primeros de cada división suben y los
  últimos de la de arriba bajan, con los mismos participantes.
- **Página de la liga** `/leagues/<id>`: tablas, jornada en curso con sus duelos, calendario, temporadas anteriores. Alta en `/leagues/new`;
  estante "Ligas" en Jugar. Imagen de la tabla solo con texto (tipo `league` en compartir).
- **Moderación**: quien modera puede ocultar y restaurar una liga (como una lista). Una liga oculta da 404.
- Migración `0116`, ADR 0085.

## Capabilities

### New Capabilities

- `leagues`: liga, temporadas, divisiones, calendario de jornadas, puntos, tabla, ascenso y descenso, límites y moderación.
- `league-page`: página de la liga, alta, estante en Jugar e imagen de la tabla.

### Modified Capabilities

- `duel-page`: los duelos de liga, con su ventana de voto y la miga de la liga.

## Impact

- `drizzle/0116_*.sql`, `src/db/schema.ts`, `docs/03-data/sql-model.md`, ADR 0085.
- `src/lib/leagues/` (reglas puras: calendario, puntos, tabla, ascenso), `src/services/leagues/`, `src/services/duels/duels.ts` (tipo de duelo,
  ventana, listados solo con directos), moderación, compartir.
- API: `POST /api/leagues`, `POST /api/leagues/<id>/seasons`; `DUEL_CLOSED`, `LEAGUE_NOT_FOUND`, `LEAGUE_LIMIT_REACHED`
  (`docs/04-api/contracts.md`, `errors.md`).
- Páginas `/leagues/<id>`, `/leagues/new`; Jugar; página del duelo. Mensajes es/en; Ayuda y Privacidad.
- Fuera de alcance (siguen en `tournaments.md`): avisos de jornada, "Tus duelos de hoy" en Inicio y la división actual en la ficha del catálogo.
