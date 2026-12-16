# ADR 0089 — El nivel de la comunidad sale de la nota 1–100

## Estado

Aceptado (2026-12-15, `redesign-artist-community-board`). Reemplaza, en el ADR 0081, el punto que interpola la media de
estrellas para elegir el nivel del tier de la comunidad.

## Contexto

- El tier de la comunidad del artista elegía la letra (S–F) interpolando la media de estrellas entre los centros de las
  bandas (`scoreForAverageStars`, ADR 0081).
- Desde el ADR 0088 la comunidad tiene una nota 1–100 propia, que promedia cada valoración con su puntaje fino y es la que
  se ve en las insignias.
- Las dos cuentas difieren: Generation Swine, con media 3,2★, daba 79 para el tier y 74 en la insignia. Cerca de un corte,
  la letra y la nota visible podían contradecirse.

## Decisión

El nivel es el tramo de la escala que contiene la nota de la comunidad del ADR 0088 (`communityTierIndex(score)`), con el
mismo umbral de 5 valoraciones. `scoreForAverageStars` y `communityTierScore` se retiran: nadie más los usaba.

## Consecuencias

- La letra y la nota coinciden siempre, y el tier puede mostrar la nota sobre cada carátula.
- Algún disco cerca de un corte cambia de letra respecto de antes. No se guarda nada, así que no hay datos que migrar.
- Las tier lists de autor no cambian: parten de las notas de su dueño.
