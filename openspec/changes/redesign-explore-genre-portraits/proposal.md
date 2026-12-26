# Explorar por género con retratos

## Why

La sección «Explorar por género» de `/explore` solo enseña imagen en 6 de sus 19 entradas, y esas seis no ayudan: en la base de prueba, las
ocho carátulas de Rock y Metal son de Mötley Crüe. Los otros nueve sonidos y todas las escenas son texto, y las escenas nombran primero a quien
tiene más discos (J-Walk en K-pop). La auditoría y los tres bocetos están en `mockups/explore-genres-2026-12/`; se eligió el B, «Retratos».

## Goals

- Que cada sonido y cada escena con detalle se reconozca por sus artistas, sin pasar el mouse.
- Que se distinga a simple vista un sonido (una cara) de una escena (un grupo de artistas).
- Que los artistas mostrados sean representativos y no dependan de qué discografía se cargó más.

## Non-Goals

- La página de género y los listados `?familia=` y `?genero=`: se rediseñan después.
- Las familias, sus nombres, el mínimo de 5 artistas por escena y la regla de no mostrar cifras.
- Recuperar las carátulas del espejo cuyo archivo falta: va en un cambio aparte. Esta sección deja de depender de ellas.

## What Changes

- **Por sonido**: todas las familias de sonido con álbumes pasan a ser tarjetas con la foto de un artista, en filas de tamaño decreciente
  (4, 5 y 6). Desaparecen el mosaico de carátulas y el índice de texto de los demás sonidos.
- **Por escena**: las cuatro escenas con detalle muestran las fotos de hasta tres artistas sobre su nombre. Las demás siguen en un índice.
- **Artistas elegidos**: una lista corta en el código, varios candidatos por familia y en orden. Se usa el primero con foto; si ninguno la
  tiene, el orden automático.
- **Créditos**: un desplegable «Créditos de las fotos» al final de la sección, con autor y licencia de cada foto mostrada.
- **Script** `load-genre-portraits.ts`: trae a la base los artistas de la lista que falten y completa sus fotos.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `album-discovery`: la sección de géneros muestra fotos de artistas en lugar de mosaicos de carátulas y del índice de sonidos.

## Impact

- `src/components/discovery/GenreFamilies.tsx`, la portada de `/explore`, `src/services/discovery/` (`family-portraits.ts` nuevo;
  `scene-highlights.ts` cambia; `family-covers.ts` se retira) y `scripts/smoke-test-explore-collections.ts`, que hoy prueba las carátulas.
- `messages/{es,en}/catalog.json`, `docs/05-features/explore.md`, `docs/03-data/data-licensing.md` y el texto de Fuentes de datos sobre dónde
  aparece el crédito de las fotos.
- Sin migración, sin cambios de API y sin dependencias nuevas.
- Cargar los artistas en la base real es un paso aparte, con confirmación de la persona responsable.
