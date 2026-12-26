# ADR 0097 — Las familias de géneros tienen un eje: sonido, escena u otras formas

## Estado

Aceptado (2026-12-26). Reemplaza la decisión 4 del ADR 0023 (veinte familias, España en Folk, «Del mundo» por defecto); el resto de ese
ADR sigue igual. Cambio `split-genres-sound-and-scenes-phase1`, primera de tres fases.

## Contexto

- La lista de 20 familias mezclaba tres preguntas: cómo suena la música (Rock), de dónde viene (Latina, Brasileña) y para qué es
  (Religiosa).
- «Del mundo» recibía lo que ninguna regla asignaba y era la familia más grande: 433 géneros, de afrobeats a enka y beatboxing.
- El k-pop no tenía entrada: era un subgénero de Pop, y el trot, también coreano, estaba en «Del mundo».
- «Reggae y Caribe» unía un sonido que se hace en todo el mundo con la música de una región.

## Decisión

1. **Cada familia tiene un solo eje.** `genre_family.axis` ∈ `sound` (15) | `scene` (13) | `other` (2) y reemplaza a `tier`.
2. **Regla para decidir.** Si se hace en todo el mundo y sigue siendo lo mismo, es un sonido (reggae). Si nombra la música de un lugar o
   una cultura, es una escena (samba). Un género puede ser las dos cosas (k-pop).
3. **No hay cajón.** Un género que ninguna regla alcanza queda sin familia: conserva su página y se encuentra por búsqueda. El build los
   lista y un test fija cuáles son, para que ninguno quede así sin que alguien lo vea.
4. **Las escenas se curan aparte y se suman después del sonido.** `scenes` en `data/genres/curation.ts` nombra el género más alto de
   cada rama; los subgéneros lo heredan. La lista completa aprobada (`src/services/genres/approved-scenes.json`) se compara en un test, así
   que la herencia no puede sumar géneros en silencio.
5. **Las familias se recalculan sin el dump** (`build-genre-taxonomy.ts --families-only`), desde las relaciones que ya guarda
   `taxonomy.json`.
6. **`/explore` ofrece una escena desde 5 artistas** que la tengan entre sus 3 primeros géneros. Su dirección funciona siempre.

## Alternativas descartadas

- **Una tabla aparte para las escenas.** La relación género–familia ya es N:M y la leen ocho servicios: habría que duplicar cada consulta.
- **Una familia «Otros».** Es «Del mundo» con otro nombre.
- **Deducir la escena del país del artista.** Un artista coreano de jazz no es K-pop.
- **Llamar `k-pop` a la clave.** La escena incluye trot y pansori; la clave es `korean` y el nombre visible empieza por K-pop.
- **Una familia «Indie y alternativo».** Se consideró y se descartó: sus géneros ya están en Rock y Pop.

## Consecuencias

- Un álbum de k-pop cuenta en Pop y en K-pop y Corea en la huella de gusto y en los filtros de Torneos, como ya pasaba con el trap latino.
  Separar los ejes en esas pantallas es de la fase 3.
- Las escenas con poco catálogo no se ven en la portada hasta crecer; hoy Brasileña está entre ellas.
- `?familia=world` da el estado vacío. Las colecciones archivadas «Para entrar a Del mundo» conservan su título.
- El reparto es una decisión editorial hecha a mano: corregirlo es una línea de curaduría, la lista aprobada y un recálculo.
