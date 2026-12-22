## Why

La sección «Torneos» del perfil es una lista de nombres de cuadros, sin imágenes. Solo muestra los cuadros personales: los torneos en vivo, las ligas y los
duelos que creó la persona no aparecen. Cada tarjeta tiene dos enlaces que no se distinguen. Se cuentan todos los juegos pero se ven 6, sin forma de llegar al
resto, y para la dueña la sección desaparece si está vacía. Auditoría y mockups: `mockups/profile-tournaments-2026-12/` (elegida la **A · Vitrina**).

## What Changes

- **Todo lo creado en una sola sección**: cuadros, torneos en vivo, ligas y duelos, lo más reciente primero. Lo que la persona solo votó no aparece. Las tier
  lists y los Tops quedan fuera (otro cambio).
- **Tarjetas con imagen**, tres por fila en escritorio y una tira que se desliza en el teléfono. La imagen es la foto o portada del campeón, cuatro
  participantes si sigue en juego, o los dos lados de un duelo. Encima va el estado: el campeón, «Se vota ahora» o cuántos cruces faltan.
- **Un solo enlace por tarjeta**, a la página de cada juego.
- **«Ver todo»** lleva a una página pública nueva, `/users/<nombre>/games`, con todos los juegos visibles, pestañas por tipo y paginación.
- **Para la dueña**: «Crear» junto al título, la audiencia de cada cuadro, lo oculto por moderación marcado, y un aviso con «Crear» cuando está vacía.
- **Créditos de las fotos** plegados bajo la sección y la página.
- **Privacidad:** quien puede ver el perfil ve los torneos en vivo, ligas y duelos que la persona creó. Hoy la autoría de un duelo no se muestra en ningún
  lado, y la de un torneo en vivo o una liga solo llega a los seguidores por su actividad. La página de Privacidad se actualiza.

Sin cambios: reglas de los juegos, audiencias de los cuadros, API, migraciones.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `profile-tournaments`: qué juegos entran en la sección, cómo se ven, qué ve la dueña, y la página con todos los juegos de una persona.

## Impact

- `src/services/play/my-games.ts`: las fuentes y el detalle de cada tipo se comparten con el perfil, con un filtro de visibilidad y las caras de los
  participantes. `listProfileBrackets` (`services/tournaments/tournaments.ts`) deja de usarse en el perfil.
- `src/app/[locale]/users/[username]/sections.tsx` (`TournamentsRail`), nueva ruta `src/app/[locale]/users/[username]/games/page.tsx`, nueva tarjeta
  `src/components/profiles/ProfileGameCard.tsx`.
- Textos es/en (`users`, `laminas`), `client-messages.json` si algo cliente lo usa, Privacidad es/en y su fecha.
- Docs: `docs/05-features/tournaments.md`, `docs/03-data/data-licensing.md` (créditos), `docs/05-features/feature-map.md` si se toca un flujo con E2E.
