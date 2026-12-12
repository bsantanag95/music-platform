## Why

La fase 6 de `docs/05-features/tournaments.md` (§5.3, §8, §12): **modo en vivo** y **video corto**. El torneo en vivo es la tercera capa de
voto: todos votan el mismo cruce en la misma ventana y quien gana avanza. El video es la pieza que falta para TikTok, donde una imagen fija
rinde poco. La fase estaba atada a tener masa crítica; el dueño del producto decidió construirla ya, así que las rondas largas (1 y 3 días)
existen para que un torneo con poca gente también junte votos.

## What Changes

- **Torneo en vivo**: eliminación directa de 4 a 64 artistas, discos o canciones, con título y rondas de **1 hora, 1 día o 3 días** (una
  duración para todo el torneo). Empieza al crearlo o en una fecha de los próximos 14 días.
- **Quién lo crea (decisión T8)**: el equipo editorial, sin tope, y las cuentas con al menos 30 días, con un torneo en vivo en curso a la vez.
- **Cada cruce es un duelo propio** (`duel.kind = 'live'`) con la ventana de su ronda. Al cerrar la ronda avanza el más votado; un empate lo
  decide el enfrentamiento directo del par, después la nota media de la casa y al final la siembra. La página dice con qué criterio.
- **Página** `/live/<id>`: votar los cruces de la ronda sin salir, cuenta regresiva, refresco solo, cuadro completo y campeón. Alta en
  `/live/new`; estante «En vivo» en Jugar. Imagen del cuadro solo con texto (tipo `live`).
- **Señal de voto inflado** (§9), solo para quien modera: cruces donde la mayoría de los votos de un lado viene de cuentas nuevas. Informa, no
  cambia el resultado. Quien modera puede ocultar y restaurar un torneo en vivo.
- **Video corto** 9:16 de unos 10 segundos del cuadro avanzando ronda a ronda, para cuadros personales y torneos en vivo terminados. Se arma en
  el navegador de quien lo pide; ningún servidor lo guarda y no suma dependencias.
- Migración `0117`, ADR 0086.

## Capabilities

### New Capabilities

- `live-tournaments`: reglas, calendario, cierre de ronda, desempate, permisos, límites, señal de voto inflado y moderación.
- `live-tournament-page`: página, alta, estante en Jugar e imagen.
- `share-video`: video corto del cuadro en la hoja de compartir.

### Modified Capabilities

- `duel-page`: duelos de un torneo en vivo.

## Impact

- `drizzle/0117_*.sql`, `src/db/schema.ts`, `src/lib/live/`, `src/services/live/`, `src/services/duels/duels.ts`, moderación, compartir.
- API: `POST /api/live`; errores `LIVE_NOT_FOUND`, `LIVE_LIMIT_REACHED`, `LIVE_NOT_ELIGIBLE`.
- Hoja de compartir: `video` opcional en los datos; `share_event` admite el formato `video`.
- Mensajes es/en, Ayuda y Privacidad, ADR 0086, `tournaments.md` (T8 decidida).
- Fuera de alcance: avisos de ronda, grupos en vivo, cancelar o editar un torneo, palmarés en vivo en la ficha del catálogo, audio en el video.
