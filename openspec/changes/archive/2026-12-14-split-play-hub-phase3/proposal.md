## Why

Las tier lists salieron de Torneos en la fase 1 y quedaron en una pestaña de Listas: Inicio no las muestra, así que solo las ve quien las busca. A la
vez, la app ya sabe cuándo una persona valoró casi toda una discografía, que es justo lo que hace falta para armar una tier list en un toque, y no se
lo dice. Y un cuadro terminado no lleva a ningún lado más que a publicarlo. Es la última fase de la reorganización aprobada el 2026-12-12 (las
anteriores: `split-play-hub-phase1` y `split-play-hub-phase2`).

## What Changes

- **Tier lists en Inicio con sesión:** un estante nuevo con hasta 3 tier lists de quienes sigue; si no hay ninguna, las más recientes de la comunidad,
  con el título que corresponde. Enlaza a `/lists/tier-lists`.
- **Aviso «Ya casi la tienes»:** bajo ese estante, una fila con el artista del que la persona valoró casi todos los discos y todavía no ordenó
  ("Valoraste 11 de los 13 discos de The Cure"), con un botón que arma la tier list con sus notas. Como máximo uno.
- **En vivo en «Para jugar»:** la sección suma el torneo en vivo que se está votando ahora.
- **De un cuadro a una tier list:** al completar un cuadro propio de discos o de canciones, el cierre ofrece «Ordénalos en una tier list», con los
  mismos participantes. Los cuadros de artistas no lo ofrecen: no hay tier lists de artistas.

Fuera de esta fase: Inicio sin sesión (queda igual); de una tier list a un cuadro; tier lists de artistas; descartar el aviso a mano.

## Capabilities

### New Capabilities

- `home-tier-lists`: estante de tier lists en Inicio con sesión y aviso de discografía casi valorada.

### Modified Capabilities

- `home-play`: «Para jugar» suma el torneo en vivo en curso.
- `bracket-laminas`: al completar un cuadro de discos o canciones se ofrece ordenarlo en una tier list.

## Impact

- **Código:** `src/services/laminas/` (aviso y exclusión de las propias), `src/services/play/play.ts`, `AuthenticatedHome`, `HomePlay`, `BracketEditor`,
  componentes nuevos en `src/components/home/`, mensajes es/en.
- **Sin migración, API nueva ni dependencias:** crear la tier list usa `POST /api/me/cards`, que ya acepta la discografía y los elegidos.
- **Docs:** `home.md`, `sharing.md`, `tournaments.md`, `feature-map.md`, `smoke-tests.md`, Ayuda (es/en) y su fecha.
- **Rendimiento:** Inicio con sesión suma tres lecturas en paralelo; se mide antes de cerrar.
