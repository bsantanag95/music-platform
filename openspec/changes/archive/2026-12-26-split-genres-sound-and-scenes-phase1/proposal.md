## Why

La sección Géneros mezcla tres preguntas en una sola lista de 20 familias: cómo suena la música (Rock, Jazz), de dónde viene (Latina,
Brasileña, Del mundo) y para qué es (Religiosa, Palabra y escena). El resultado confunde:

- **Del mundo** es la familia más grande (433 géneros) y funciona como cajón: junta afrobeats, enka, chachachá y beatboxing.
- **K-pop** está escondido como subgénero de Pop, mientras el trot, también coreano, está en Del mundo.
- **Reggae y Caribe** une un sonido que se hace en todo el mundo con la música de una región.

El 2026-12-26 se analizó y se dibujó otra organización (`mockups/genres-2026-12/`): dos caminos, **por sonido** y **por escena**, más
«Otras formas». Esta es la Fase 1 de tres: los datos. El plan completo está en `design.md`.

## What Changes

- Cada familia pasa a tener un **eje**: `sound` (cómo suena), `scene` (un lugar o una cultura con repertorio propio) u `other` (otras
  formas). El eje reemplaza al nivel `main` / `more`.
- **15 familias de sonido:** las 14 actuales más **Reggae, ska y dub**, que sale de «Reggae y Caribe».
- **13 escenas:** Latina, Brasileña y Caribe (ya existentes) más K-pop y Corea, J-pop y Japón, C-pop y mundo chino, África, Medio Oriente y
  norte de África, India y sur de Asia, Sudeste asiático, Flamenco, España y Portugal, Canción y folclore de Europa, y Pacífico y pueblos
  originarios.
- **2 de otras formas:** Religiosa y Palabra y escena.
- **BREAKING:** desaparece la familia **Del mundo** (`world`). Un género sin regla queda **sin familia**: se encuentra por búsqueda y tiene su
  página, pero no aparece en un cajón. `caribbean` cambia de significado: deja de incluir reggae, ska y dub.
- Un género puede tener sonido y escena a la vez. K-pop sigue en Pop y suma su escena; bossa nova suma Jazz; reguetón suma Hip hop.
- La curaduría gana una sección de escenas, y las familias se pueden recalcular **sin volver a bajar el dump** de MusicBrainz (~7 GB).
- En `/explore`, una escena aparece cuando tiene **5 artistas o más** con un género suyo entre sus 3 primeros. Su dirección funciona siempre.

### Goals

- Que cada familia responda a una sola pregunta y que ninguna sea un cajón.
- Que K-pop, J-pop y África tengan entrada propia.
- Que todas las pantallas que ya usan familias sigan funcionando al terminar esta fase.

### Non-Goals

- Los dos bloques «Por sonido» y «Por escena» en `/explore`: **Fase 2**. En esta fase las escenas salen en el índice actual.
- «Suena a», «Escena» y «Escenas donde suena» en la página de género, y separar sonido y escena en los demás selectores: **Fase 3**.
- Una familia «Indie y alternativo»: se consideró y se descartó.
- Corregir géneros dudosos de artistas que vienen de Wikidata (John Lee Hooker en Latina, N\*E\*R\*D en Brasileña).
- Cambiar los géneros mismos, sus slugs, sus nombres o los votos de la comunidad.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `genre-taxonomy`: las familias pasan a tres ejes, cambia la lista, desaparece Del mundo, un género puede quedar sin familia y las familias
  se recalculan sin el dump.
- `album-discovery`: orden de las familias en `/explore`, mínimo de artistas para mostrar una escena y clave `world` desconocida.

## Impact

- **Base de datos:** migración `0130` (eje, familias nuevas, posiciones; retira `world` y la columna `tier`) y `src/db/schema.ts`. Después
  hay que correr `scripts/load-genre-taxonomy.ts`.
- **Datos:** `data/genres/curation.ts` y `data/genres/taxonomy.json`.
- **Servicios:** `src/services/genres/{families,taxonomy-build}.ts`, `src/services/discovery/discovery.ts`,
  `src/services/discovery/collections/titles.ts` y `scripts/build-genre-taxonomy.ts`.
- **Interfaz:** `GenreFamilies` (reparto en grande e índice) y los nombres en `messages/{es,en}/catalog.json`.
- **Sin cambio de código, con resultado distinto:** huella de gusto, selector de `/caminos`, filtros de Torneos y de «Los más coronados»,
  chips de década, calendario de Inicio y la colección «Para entrar a…». Se revisan una por una (tareas 5.x).
- **Enlaces viejos:** `/explore?familia=world` muestra el estado vacío, como cualquier clave desconocida.
- **Documentación:** ADR nuevo (`0097`, amplía el 0023), `genres.md`, `explore.md`, `sql-model.md` y `domain-model.md`.
- **Dependencias:** ninguna nueva.
