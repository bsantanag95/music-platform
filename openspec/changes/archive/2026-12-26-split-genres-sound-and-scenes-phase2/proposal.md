# Explorar por género en dos bloques: sonido y escena

## Why

Desde la Fase 1 (ADR 0097) cada familia de géneros responde a una pregunta: cómo suena la música o de qué lugar viene. Pero `/explore` todavía
las muestra mezcladas: seis tarjetas y un índice «Más familias» donde Jazz, K-pop y Religiosa siguen pareciendo lo mismo. El boceto aprobado
(`mockups/genres-2026-12/`) separa las dos preguntas en la página.

## What Changes

- La sección «Explorar por género» pasa a tener dos bloques con su propio título: **Por sonido** y **Por escena**.
- **Por sonido**: las seis tarjetas de siempre y, debajo, el índice con los demás sonidos.
- **Por escena**: hasta cuatro escenas con su nombre en grande, tres artistas y sus géneros principales; si hay más, van en un índice debajo.
- Religiosa y Palabra y escena salen del índice a una línea final, «Otras formas».
- El índice «Más familias» desaparece, y las escenas ya no completan las tarjetas cuando faltan sonidos.

## Fuera de alcance

- La página de género («Suena a», «Escenas donde suena»), la huella de gusto y los demás selectores, incluido «Otras familias» en
  `?familia=`: **Fase 3**.
- Las claves, los nombres y la pertenencia de las familias, y el mínimo de 5 artistas por escena.
- Los nombres de artistas en otra escritura (麻倉未稀): se muestran como en el resto del sitio.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `album-discovery`: la sección de géneros de `/explore` se reparte en dos bloques y una línea final.

## Impact

- `src/components/discovery/GenreFamilies.tsx`, la portada de `/explore`, `src/services/discovery/discovery.ts` y un servicio nuevo,
  `scene-highlights.ts`.
- `messages/{es,en}/catalog.json` y `docs/05-features/explore.md`.
- Sin migración, sin cambios de API ni dependencias nuevas.
