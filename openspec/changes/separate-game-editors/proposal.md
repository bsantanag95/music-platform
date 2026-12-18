## Why

Cuadro, tier list y Top se arman en la misma página (`/me/cards?nueva=cuadro|tier|top`), con los otros dos formularios plegados debajo, y el
nombre de la dirección está en español. Torneo en vivo, liga y duelo ya tienen su propio editor (`/live/new`, `/leagues/new`,
`/duels/new`). Además, «Enfrentamientos» del menú Crear lleva a `/search`, que no crea nada: la persona tiene que adivinar que debe buscar
algo y usar «Enfrentar con…».

## What Changes

- Cada juego tiene su propio editor, con su propia dirección en inglés y sin los formularios de los demás: `/brackets/new` (cuadro),
  `/tier-lists/new` y `/tops/new`. Cada uno con su título, su descripción, su migas y su enlace de vuelta.
- «Arma la tuya» pasa a `?from=<id>` en el editor que corresponde (`/brackets/new?from=`, `/tier-lists/new?from=`, `/tops/new?from=`).
  `/me/cards?desde=<id>` sigue vivo como despachador de intenciones (el registro y Google vuelven allí sin saber qué tipo de Lámina es) y
  redirige al editor del tipo de la Lámina.
- `/me/cards?nueva=cuadro|tier|top` se conserva como redirección temporal a los editores nuevos, para los enlaces guardados.
- «Enfrentamientos» abre `/duels/new` sin lado fijado: elige el tipo (artista, disco o canción), busca el primer lado y sigue como siempre
  (`/duels/new?a=<tipo>:<id>`). Deja de llevar a `/search`.
- El menú Crear de Torneos, Mis juegos y la pestaña de tier lists enlazan a los editores nuevos.

Fuera de alcance: `/me/cards/<id>` (editor de una Lámina ya creada) y `/users/<usuario>/cards/<id>` no cambian de dirección, y los
parámetros de intención de registro (`lamina`, `discografia`, `anio`, `enfrentar`…) tampoco.

## Capabilities

### New Capabilities

- `game-editors`: un editor independiente por juego, con dirección en inglés, y las direcciones anteriores como redirecciones.

### Modified Capabilities

- `my-games`: dirección de las altas.
- `play-hub`: menú Crear de Torneos.
- `community-tier-lists`: invitación a armar.
- `duels`: crear un enfrentamiento sin lado fijado.
- `top-laminas`: escenario de controles comunes.

## Impact

- Páginas nuevas `src/app/[locale]/{brackets,tier-lists,tops}/new/page.tsx` y `src/components/duels/DuelStarter.tsx`; `me/cards/page.tsx`
  queda como despachador; `duels/new/page.tsx` acepta la página sin `a`.
- `me/games`, `TournamentsShell`, `lists/tier-lists` y `src/lib/laminas/intent.ts` apuntan a las direcciones nuevas; `user-menu-items`
  marca Mis juegos también en los editores.
- Textos `messages/{es,en}/{laminas,duels}.json` y `client-messages.json`.
- Tests y E2E (`e2e/brackets.e2e.ts`, `e2e/play.e2e.ts`), `docs/05-features/{feature-map,sharing,tournaments}.md`.
- Sin migración ni cambios de API.
