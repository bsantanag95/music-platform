# ADR 0081 — Bandas no lineales entre estrellas y puntaje detallado

## Estado

Aceptado (2026-12-09, `rescale-detailed-score-bands`).

## Contexto

- El puntaje detallado (1–100) es un refinamiento opcional de las estrellas y debe caer en la banda de ellas, con un
  `CHECK` en la base (`docs/01-domain/business-rules.md`). Hasta ahora cada medio punto ocupaba 10 puntos
  (½★ = 1–10 … 5★ = 91–100).
- Con bandas iguales, una nota "aceptable" de 3★ quedaba en 51–60, un número que en una escala de 100 se lee como
  reprobado. Además se gastaba la misma precisión abajo, donde nadie distingue un 14 de un 17, que arriba, donde cada
  punto separa discos que la persona quiere ordenar.

## Decisión

1. **Bandas más angostas cuanto más alta es la nota**, con cortes redondos:

   | Estrellas | ½ | 1 | 1,5 | 2 | 2,5 | 3 | 3,5 | 4 | 4,5 | 5 |
   |---|---|---|---|---|---|---|---|---|---|---|
   | Puntaje | 1–20 | 21–35 | 36–50 | 51–60 | 61–70 | 71–80 | 81–85 | 86–90 | 91–95 | 96–100 |

   Se descartó una fórmula logarítmica: da cortes que no se pueden explicar en la Ayuda.
2. **La base sigue siendo la fuente de verdad**: `fn_score_band(stars)` (inmutable) y el `CHECK`
   `chk_rating_detailed_score_band` (migración 0111). `SCORE_BANDS_BY_STARS` (`src/lib/rating-range.ts`) es el espejo
   para la interfaz, y un test compara ambos.
3. **Los puntajes guardados se reescalan conservando las estrellas** y la posición relativa en la banda:
   `nuevo = mínimoNuevo + round((viejo − mínimoViejo) · (anchoNuevo − 1) / 9)` (4★ con 78 → 89). Re-derivar estrellas
   desde el número cambiaría notas públicas sin que la persona lo decida. El reescalado no toca `updated_at`, que ordena
   el feed.
4. **Los siete niveles de color se realinean** para que cada banda caiga entera en un nivel: Medio bajo 51–60 y
   Bajo 21–50 (antes 41–60 y 21–40). Los colores no cambian; `SCORE_SCALE_VERSION` sube para invalidar imágenes.
5. **Estrellas a la escala 1–100 sin `× 20`**: una valoración sin puntaje se ubica en el máximo de su banda
   (`scoreForStars`); una media de estrellas de la comunidad se interpola entre los puntos medios de las bandas
   (`scoreForAverageStars`), para que el corte entre niveles caiga entre dos valores de estrellas.

## Consecuencias

- Las personas ven números distintos a los que eligieron, en la misma posición dentro de su banda. En las bandas de
  5 puntos, dos puntajes viejos pueden quedar iguales.
- La interfaz deja de suponer diez cifras por banda (selector, bandeja «Por afinar», mini regla).
- Las tier lists guardadas no se reubican: su nivel lo eligió la persona.
- Entre la migración y el despliegue del código, el servidor viejo rechaza con `INVALID_RATING` las combinaciones
  nuevas: falla segura y sin datos incoherentes.
