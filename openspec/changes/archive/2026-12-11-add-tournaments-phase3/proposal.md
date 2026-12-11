## Why

Las fases 1 y 2 de `docs/05-features/tournaments.md` dejaron duelos, cuadros personales y torneos compartidos con su cuadro de la
comunidad, pero solo se llega a ellos desde un cuadro compartido, la ficha de una entidad o un perfil. No hay un lugar donde
ver qué se está jugando, Inicio no los muestra y el bucle viral (§8) se corta: quien vota no tiene una pieza para contar su
postura. Es la fase 3 del plan (§12): hub "Jugar", presencia en Inicio, voto sin cuenta según T5, formatos verticales y "Mi voto".

## What Changes

- **Hub "Jugar"** `/<locale>/play` (resuelve T9): torneos con página (los más jugados), enfrentamientos (los más votados de la
  última semana y, si no alcanzan, los de siempre), tier lists y Tops públicos recientes, y accesos para crear cada cosa. Es
  público; los accesos de creación sin sesión llevan a entrar.
- **Enlace "Jugar" en la barra general** del header, junto a Listas y Comunidad.
- **Inicio sin sesión:** un **duelo destacado** que se toca para votar. Sin cuenta, el toque guarda la intención (T5, como en la
  página del duelo) y el voto se emite al volver con sesión. Sin duelos no hay sección.
- **Inicio con sesión:** sección "Para jugar" con duelos populares que la persona todavía no votó y los cuadros públicos
  recientes de la gente que sigue (para jugar el mismo torneo con "Arma la tuya"). Sin nada que mostrar no hay sección.
- **"Mi voto":** después de votar, el duelo ofrece compartir el voto. La imagen (Historia 1080×1920, Publicación 1080×1350 y
  Enlace) muestra el lado elegido destacado frente al otro, sin el nombre de quien vota ni porcentajes. Se direcciona como
  `duel` con referencia `<duelId>.<a|b>`: no hace falta un tipo nuevo en `share_event`.
- Los formatos verticales del duelo (Historia) y del cuadro y el torneo (Historia y Publicación) ya existen; no cambian.
- Docs: `tournaments.md` (fase 3, T9), `sharing.md`, `home.md`, Ayuda y Privacidad (es/en).

## Capabilities

### New Capabilities
- `play-hub`: la página "Jugar" y lo que reúne.
- `home-play`: el duelo destacado de Inicio sin sesión y "Para jugar" con sesión.

### Modified Capabilities
- `share-images`: imagen "Mi voto" de un duelo.
- `duel-page`: compartir el voto propio.
- `cross-view-navigation`: enlace "Jugar" en la barra general.

## Impact

- Servicios: `src/services/play/` (consultas del hub y de Inicio), `duels.ts` (duelos populares), share `targets/duel.ts`.
- UI: página `/play`, `Header`, `AnonymousHome`, `AuthenticatedHome`, `DuelCard`, `DuelFrame`.
- Sin migración ni rutas de API nuevas (las páginas leen en el servidor; votar usa la API de duelos existente).
- Mensajes es/en, páginas informativas (Ayuda, Privacidad).
