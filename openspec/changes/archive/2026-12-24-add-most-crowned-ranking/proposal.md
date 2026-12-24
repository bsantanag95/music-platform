## Why

Cada torneo y cada ficha ya dicen cuántas veces coronaron a un participante (`add-tournament-stats`, `add-entity-tournament-stats`), pero
no hay un lugar que compare entre todos: quién suma más títulos en los cuadros de la comunidad. Es el dato más compartible de los torneos
y una razón para volver a jugar.

## What Changes

- La pestaña **Cuadros** de Torneos (`/tournaments/brackets`) suma arriba el bloque **«Los más coronados»**, con selector Artistas / Discos
  / Canciones y los 5 primeros, y «Ver todo» a una página propia (`/tournaments/brackets/crowned`) con los 50 primeros del tipo elegido.
- **Orden** (decisión del 2026-12-24): veces campeón en cuadros terminados; desempatan las finales, luego el porcentaje de cruces ganados.
- **Umbral** (decisión del 2026-12-24): solo entra quien aparece en **al menos 2 torneos con página y 3 jugadas o más**, y fue campeón al
  menos una vez. Un solo torneo muy jugado no basta.
- **Qué cuenta:** lo mismo que la ficha: las estadísticas guardadas por torneo (`tournament.stats`), todos los cuadros, sin nombres. El
  ranking no muestra quién coronó a nadie; cada fila enlaza a la ficha, donde está «Lo coronaron».
- Ayuda (es/en) lo describe.

## Capabilities

### New Capabilities

### Modified Capabilities

- `play-hub`: bloque «Los más coronados» en la vista Cuadros y su página completa.

## Impact

- Servicio nuevo `src/services/tournaments/crowned.ts`; componente `MostCrownedBlock`; página `src/app/[locale]/tournaments/brackets/crowned/page.tsx`;
  `TournamentsView` (solo en la vista `brackets`); textos en `messages/{es,en}/duels.json`; Ayuda en `messages/{es,en}/info.json` y su fecha.
- Sin migración. `docs/05-features/tournaments.md`; smoke `tournaments`; tests del servicio (orden y umbral) y del componente;
  `pnpm run i18n:client-messages` por la página nueva.
