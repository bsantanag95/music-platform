## Why

Jugar un cuadro propio (`/me/cards/<id>`) es hoy una pestaña junto a «Siembra» y «Cuadro»: los cruces son filas de texto, el panel de publicar y
«Eliminar» quedan debajo del primer cruce, y no hay un momento de «así quedará» ni de «así terminó». Además, el cuadro de 16 (868 px) se corta
dentro de la columna de 768 px en cualquier pantalla. Auditoría y mockups: `mockups/bracket-play-2026-12/` (elegida la **A · Escenario**).

## What Changes

- **Página del cuadro sin pestañas**, con tres momentos según lo jugado:
  - recién creado: «Así quedará el cuadro», «Empezar torneo» y «Cambiar la siembra» ahí mismo, intercambiando a dos participantes;
  - a medias: «Así va el cuadro», cuántos cruces van y «Continuar torneo»;
  - completo: el campeón en grande, a quién le ganó, compartir, quién lo ve, la tier list (discos y canciones) y «Así terminó el cuadro».
- **Jugar pasa a ser una pantalla propia**, sin la cabecera ni el pie del sitio: un duelo a la vez con foto o carátula, en todos los anchos. Al elegir,
  el ganador ocupa la pantalla y entra el cruce siguiente; entre rondas se ve quiénes pasan. Flechas del teclado, «Cruce anterior», salir y continuar.
- **El cuadro como vista secundaria del juego**: un interruptor «Duelo / Cuadro» permite resolver o cambiar cualquier cruce definido, y resolver la ronda
  por notas.
- **Cuadro en espejo** (con la final al centro y el camino del campeón marcado) hasta 16 participantes en escritorio; por rondas en pantallas angostas y
  desde 32. En grupos, las tablas van antes de la eliminación.
- La página pública de un cuadro usa el mismo cuadro nuevo y el mismo título según el momento.
- La API del cuadro suma la imagen de cada participante, con el crédito de la foto.
- Se elimina la quiniela de escritorio de la ronda entera y la lista de siembra con ↑ y ↓.

Sin cambios: reglas, elecciones automáticas, privacidad de origen, resultado de la comunidad, imagen y video de compartir, migraciones.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `bracket-laminas`: momentos de la página, juego en pantalla propia, vista secundaria del cuadro, siembra por intercambio, imágenes con crédito, cierre y
  página pública.
- `bracket-groups`: cómo se juegan y se ven los grupos en el flujo nuevo, y reordenar la siembra solo sin elecciones.

## Impact

- **UI:** `src/components/laminas/BracketEditor.tsx` (se reemplaza por varios componentes), `BracketRoundsView.tsx` (la siguen usando la página del torneo y
  la de torneos en vivo), `/me/cards/[id]` y `/users/[username]/cards/[id]`.
- **Servicio y API:** `src/services/laminas/brackets.ts` y `BracketDetailSchema` suman `face` por participante (aditivo); `docs/04-api/contracts.md`.
- **Textos:** `messages/{es,en}/laminas.json`; revisar la Ayuda.
- **Pruebas y docs:** `BracketEditor.test.tsx`, E2E F7, F8 y F10, `feature-map.md`, `tournaments.md`, `data-licensing.md`.
- Sin dependencias nuevas.
