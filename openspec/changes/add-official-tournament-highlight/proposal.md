## Why

Los torneos oficiales (fases 1 y 2) ya se arman y se publican, pero solo se encuentran si alguien entra a Torneos y los busca en la lista.
La razón de existir de un torneo oficial es que la gente lo juegue: hay que ponerlo donde ya se mira. «Para jugar» de Inicio y la zona
destacada de la portada de Torneos son ese lugar, y hoy solo muestran duelos, cuadros de quienes sigues y el cuadro más jugado.

## What Changes

- **Inicio con sesión, «Para jugar»:** abre con el **torneo oficial destacado**, antes de los duelos y los cuadros de quienes sigues: el
  oficial publicado más recientemente que quien mira todavía no ha jugado. Lleva la insignia «Oficial», su título, su tamaño y un botón
  «Jugar» que lleva a la página del torneo (donde se juega con «Arma la tuya»). Sin ninguno, no hay bloque.
- **Portada de Torneos:** si hay un torneo oficial por jugar para quien mira, ocupa el lugar del «cuadro destacado» (el torneo en vivo en curso
  conserva su prioridad). Sin sesión se destaca el oficial publicado más recientemente.
- **Cuánto dura:** un oficial se destaca durante **30 días** desde que se publicó (la última acción `publish` de su registro editorial).
  Pasado ese plazo vuelve a la rotación normal y sigue en la lista de Torneos. Retirarlo (o volverlo a privado) lo quita de inmediato.
- **Sin controles nuevos:** no hay marca «destacar» que el admin tenga que acordarse de poner ni de quitar: publicar ya es la decisión.
  Si hay varios, se destaca el más reciente.
- Sin migración. Reutiliza `editorial_action` (ya registra `publish` y `withdraw`) y `hasPage()` (ya oculta los retirados).

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `home-play`: «Para jugar» abre con el torneo oficial destacado.
- `play-hub`: el cuadro destacado de la portada da prioridad a un torneo oficial reciente por jugar.

## Impact

- `src/services/play/play.ts` (nueva consulta del oficial destacado; `getHomePlay` y `getFeaturedSlot`), `src/components/play/HomePlay.tsx` y
  `PlayTiles.tsx` (tarjeta), textos `duels.play.*` en es/en, `docs/05-features/home.md` y `tournaments.md`, Ayuda es/en.
- Sin cambios de API pública ni de esquema.
