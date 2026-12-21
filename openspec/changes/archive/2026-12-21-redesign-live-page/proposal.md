## Why

Un torneo en vivo ya empezado (`/live/<id>`) se vota en una lista de nombres: las fotos y portadas llegan a la página, pero solo se dibuja un punto de
color. Los cruces salen otra vez en el cuadro de abajo, no se sabe cuántos faltan por votar ni cuándo cierran las rondas siguientes, y el campeón es solo
un nombre. Auditoría y mockups: `mockups/live-2026-12/` (elegida la **B · Cartel**).

## What Changes

- **Los cruces de la ronda como un cartel**: todos a la vista, de dos en dos en escritorio, con la foto o la portada de cada lado. Se vota tocándola; después
  se ven el porcentaje en grande, la elección marcada y el otro lado apagado.
- **Barra de rondas** con el cierre de cada una, y el reloj de la ronda en curso junto al título.
- **Cuántos cruces faltan por votar**, fijo arriba al bajar, con un botón al siguiente sin votar. Al terminar, cuándo empieza la ronda que sigue y compartir.
- **Aviso al cambiar de ronda** con la página abierta: quiénes pasaron.
- **Cuadro a dos lados** con caras y resultados, el mismo componente de los cuadros personales; en pantallas angostas, por ronda y sin arrastrar.
- **Final con el campeón en grande**, a quién le ganó y con qué resultado, y en cuántos cruces votó igual que la mayoría quien mira.
- La regla de desempate pasa a un «?», y «Enlaces para escuchar» a un botón junto a «Compartir» que abre un diálogo.

Sin cambios: reglas, cierre de rondas, desempates, permisos, privacidad del reparto, API, imagen y video de compartir, migraciones.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `live-tournament-page`: cómo se votan los cruces, calendario de rondas, avance del voto, cambio de ronda, cuadro, campeón y créditos.

## Impact

- **UI:** `/live/[id]`, `src/components/live/*`; `BracketBoard` suma resultados opcionales por cruce; `BracketChampion` se separa de los datos del cuadro
  personal; la imagen de un lado sale de `DuelCard` para compartirla; `ListenLinksEditor` suma su forma en diálogo.
- **Servicio:** ninguno; `getLivePage` ya trae imágenes, créditos, votos propios y desempates.
- **Textos:** `messages/{es,en}/duels.json`; revisar la Ayuda.
- **Pruebas y docs:** `LiveMatchCard.test.tsx`, E2E F12, `feature-map.md`, `tournaments.md`, `data-licensing.md`.
- Sin dependencias nuevas.
