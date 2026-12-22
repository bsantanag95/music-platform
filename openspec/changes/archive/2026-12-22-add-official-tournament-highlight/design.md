## Context

`getHomePlay` (Inicio) devuelve torneo en vivo, duelos y cuadros de quienes sigues. `getFeaturedBracket` (portada) elige el cuadro más jugado de
la semana o uno de los más jugados de siempre por rotación diaria. Un torneo oficial es un cuadro cuyo origen es de la cuenta curadora
(`officialOrigin` en `tournaments.ts`); su publicación y retiro quedan en `editorial_action` con `publish`/`withdraw`.

## Decisions

### D1. Automático por fecha de publicación, no una marca nueva
Se destaca el oficial con `hasPage()` (publicado y visible) cuya última acción `publish` tiene menos de 30 días. Una marca «destacar» obligaría a
acordarse de quitarla y necesitaría migración; la publicación ya expresa la intención. El plazo evita que un oficial viejo ocupe el lugar
para siempre. La constante vive en `src/lib/brackets/featured.ts` junto a las otras ventanas de destaque.

### D2. «Por jugar» = sin cuadro propio en ese torneo
Igual que «cuadros de quienes sigues»: `notPlayedBy(viewerId)`. Si ya lo jugó, se pasa al siguiente oficial reciente; si no queda ninguno, no hay
bloque. En la portada, el destacado normal ocupa su lugar de siempre.

### D3. Dónde
- **Inicio con sesión:** primer bloque de «Para jugar», encima del torneo en vivo, con una tarjeta propia más ancha («Torneo oficial»). La sección
  deja de omitirse si hay un oficial aunque no haya nada más.
- **Portada de Torneos:** `getFeaturedSlot` → torneo en vivo > oficial por jugar > cuadro destacado habitual. El oficial se arma como
  `FeaturedBracket` (`recentPlays: null`, con su vista previa) para reutilizar la tarjeta existente, que ya muestra la insignia «Oficial».
- **Inicio sin sesión:** sin cambios (solo el duelo destacado): jugar exige sesión y no se promete un botón que lleve al login sin explicación.

### D4. La lista de Torneos no repite lo destacado
La regla existente («sin filtros, la lista no repite lo destacado») se aplica también al oficial destacado en la portada.

### D5. Qué no entra
Marca manual de destaque, varios oficiales a la vez, jugar sin sesión, notificar la publicación a quienes siguen la cuenta curadora.

## Risks

- Un oficial sin jugadas mínimas muestra sin campeón de la comunidad: la tarjeta ya lo resuelve (campeón solo desde `COMMUNITY_MIN_PLAYS`).
- La consulta añade una subconsulta a `editorial_action` (índice `idx_editorial_action_list`): acotada a oficiales publicados, que son pocos.
