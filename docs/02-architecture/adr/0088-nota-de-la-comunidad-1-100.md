# ADR 0088 — Nota de la comunidad en 1–100

## Estado

Aceptado (2026-12-15, `add-community-score-badge`).

## Contexto

- Las tier lists y los torneos hacen del puntaje 1–100 una pieza central, pero la comunidad solo tenía media en
  estrellas. El agregado `averageDetailedScore` existía en el read-model y no se mostraba: promediaba únicamente las
  valoraciones afinadas, así que con 40 valoraciones y 3 afinadas decía lo que opinaban 3.
- `scoreForAverageStars` (convertir la media de estrellas) ignora los puntajes finos: un 4★ de 86 y uno de 90 pesan igual.

## Decisión

1. **La nota de la comunidad es el promedio de todas las valoraciones**; cada una aporta su `detailed_score` o, si solo
   tiene estrellas, el **centro de su banda** (`(min+max)/2`, ADR 0081). Entero de 1–100, y solo con al menos
   `COMMUNITY_MIN_COUNT` (5) valoraciones, el mismo umbral que la media en estrellas.
2. Se calcula en TypeScript (`communityScore`, pura) a partir de una consulta agrupada por estrellas con
   `count(detailed_score)` y `sum(detailed_score)`: la tabla de bandas no se duplica en SQL. En la canción esa consulta
   sustituye a la del conteo y la media (una sola).
3. Se muestra como **insignia circular** (solo el número, borde del color del nivel) en la identidad del álbum y de la
   canción; no sustituye la media en estrellas ni añade una celda `/100` a la franja.

## Consecuencias

- Mezcla valoraciones reales con estimadas: con pocas afinadas la nota se parece a la de las estrellas. Es coherente con
  cómo ya se ordena una valoración sin afinar (`scoreForStars`).
- `AlbumRatingSummary.averageDetailedScore` desaparece (nadie lo leía).
- Sin migración ni ruta nueva.
