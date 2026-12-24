## Why

La página de cada torneo ya tiene su tabla de estadísticas (`add-tournament-stats`), pero en la ficha de un artista, disco o canción
solo se ve el palmarés del cuadro de la comunidad. Falta lo que más interesa compartir: cuántas veces lo coronaron quienes jugaron, en
todos sus torneos, y quiénes fueron.

## What Changes

- La sección «Torneos» de artista (bloque de Comunidad), disco y canción suma **«Lo que dicen los cuadros»**: en los torneos con página y
  al menos 3 jugadas, cuántas veces fue campeón, cuántas llegó a la final y qué porcentaje de sus cruces ganó, sobre los cuadros terminados.
- **Las cifras cuentan todos los cuadros, sin nombres**, sea cual sea su audiencia (decisión del 2026-12-24): las mismas exclusiones que el
  cuadro de la comunidad (moderación, cuentas desactivadas, elecciones automáticas). Salen de `tournament.stats`, que ya se guarda por torneo.
- **«Lo coronaron», mixto** (decisión del 2026-12-24): lista con nombre solo de los cuadros que quien mira ya puede ver (públicos de perfiles
  visibles; de seguidores si sigue a la persona; los propios), con «ves N de M». Nunca un cuadro privado de otra persona.
- Privacidad y Ayuda (es/en) dicen que los cuadros que alguien puede ver aparecen también en la ficha de su campeón.

## Capabilities

### New Capabilities

### Modified Capabilities

- `entity-tournaments-section`: estadísticas de los jugadores en todos los torneos y lista «Lo coronaron».

## Impact

- `src/services/tournaments/tournaments.ts` (`getEntityTournaments` suma `players` y `crownedBy`); `EntityTournamentsSection.tsx`;
  `messages/{es,en}/laminas.json`; `messages/{es,en}/{info,legal}.json` y fechas en `src/lib/info-pages.ts`.
- Sin migración: suma `tournament.stats` (JSONB por siembra) unido a `tournament_entry`, y lee las elecciones de la final para la lista.
- `docs/05-features/tournaments.md`; smoke `tournaments`; tests del componente y del servicio.
