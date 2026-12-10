## Context

La relación estrellas↔puntaje detallado vive hoy en tres lugares que deben coincidir:

- el `CHECK` sin nombre de `rating` en `drizzle/0000_initial.sql`, que calcula la banda con
  `(round(stars·2) − 1)·10 + 1 … round(stars·2)·10`;
- `src/lib/rating-range.ts` (`scoreRange`, `isScoreCoherent`, `starsFromScore = ⌈puntaje/10⌉/2`), espejo del `CHECK`
  que usan el servidor (`services/social.ts`) y toda la interfaz de afinado;
- `src/lib/ratings/score-levels.ts`, cuyos siete niveles están cortados para que cada banda de 10 caiga en uno solo,
  y de donde salen la escala de la casa (`share/score-scale.ts`) y la tier list.

Además hay cinco atajos que convierten estrellas a 1–100 con `× 20` (igual al máximo de la banda vieja):
`lib/laminas/discography.ts`, `services/laminas/year.ts`, `services/share/frame/DiscographyFrame.tsx`, la página
`users/[username]/artist/[id]` y `communityTierScore` en `lib/laminas/tiers.ts` (media de comunidad). `bandForStars`
en `score-scale.ts` hace lo mismo con `round(stars × 20)`.

`rating.updated_at` lo mantiene `trg_rating_touch` y ordena el feed y la actividad de la comunidad.

## Goals / Non-Goals

**Goals:**
- Una sola tabla de bandas en el código y su espejo en SQL, con la misma regla en base, servidor e interfaz.
- Migrar los puntajes existentes sin cambiar estrellas ni generar actividad.
- Que la interfaz no suponga diez cifras por banda.

**Non-Goals:**
- Cambiar colores de niveles, el paso de las estrellas o la opcionalidad del puntaje.
- Reubicar ítems de tier lists guardadas.

## Decisions

### D1. Tabla de bandas explícita, no fórmula

`rating-range.ts` exporta `SCORE_BANDS_BY_STARS`: diez entradas `{ stars, min, max }` de ½★ a 5★. `scoreRange`
busca en ella; `starsFromScore` busca la banda que contiene el puntaje. Las bandas no siguen una fórmula simple
(anchos 20, 15, 15, 10, 10, 10, 5, 5, 5, 5), así que una tabla es lo más legible y lo único que hay que espejar.
Se descarta una fórmula logarítmica: daría cortes no redondos y sería imposible de leer en la Ayuda.

### D2. Espejo en SQL con una función inmutable

La migración crea `fn_score_band(stars NUMERIC) RETURNS int4range` (`IMMUTABLE STRICT`, un `CASE` con los diez
valores) y el `CHECK` nombrado `chk_rating_detailed_score_band`:
`detailed_score IS NULL OR (detailed_score BETWEEN 1 AND 100 AND fn_score_band(stars) @> detailed_score::int)`.
El `CHECK` viejo no tiene nombre: la migración lo busca en `pg_constraint` por su definición (la que menciona
`detailed_score`) y lo borra, fallando si no encuentra exactamente uno. Un test compara `fn_score_band` con
`SCORE_BANDS_BY_STARS` leyendo el `.sql` (mismo patrón que otros espejos SQL↔TS).

### D3. Reescalado dentro de la banda, conservando estrellas

Para cada `rating` con puntaje: posición `p = puntaje − mínimoViejo` (0…9) y
`nuevo = mínimoNuevo + round(p · (anchoNuevo − 1) / 9)`. Lleva el borde inferior al borde inferior y el superior al
superior, es monótona y nunca empata dos puntajes que antes eran distintos dentro de una banda de ancho ≥ 10
(en bandas de 5 se juntan de a dos, inevitable). Ejemplos: 4★/78 → 89, 4★/80 → 90, 3★/55 → 75, ½★/10 → 20.
Alternativas descartadas: re-derivar estrellas desde el número (cambiaría notas públicas sin que la persona lo
decida) y borrar los puntajes (pierde información).

La migración desactiva `trg_rating_touch` durante el `UPDATE` y lo reactiva al final, todo dentro de la
transacción de la migración: el reescalado no es una acción de la persona y no debe subir al feed.

### D4. Niveles realineados

Muy alto 91–100 (4,5★–5★), Alto 81–90 (3,5★–4★), Medio alto 71–80 (3★), Medio 61–70 (2,5★), Medio bajo 51–60 (2★),
Bajo 21–50 (1★–1,5★), Muy bajo 1–20 (½★). Cambian solo los cortes de Medio bajo (41–60 → 51–60) y Bajo (21–40 →
21–50); colores iguales. Cada banda cae entera en un nivel (lo exige el test de propiedades). `SCORE_SCALE_VERSION`
sube a 4 para invalidar imágenes cacheadas con la leyenda vieja.

### D5. Estrellas a 1–100 sin `× 20`

- Valoración solo con estrellas (orden, curva de discografía, Lámina del año): `scoreForStars(stars) =
  scoreRange(stars).max`, el mismo criterio que hoy (`× 20` era el máximo de la banda vieja) y que usa
  `levelForRating`. `bandForStars` pasa a usarlo.
- Media de estrellas de la comunidad (tier de comunidad del artista): `scoreForAverageStars(media)` interpola
  linealmente entre los puntos (estrellas, punto medio de su banda) — (½, 10,5), (1, 28) … (5, 98) — y se redondea y
  acota a 1–100. Con los puntos medios, el corte entre dos niveles cae entre dos valores de estrellas (S empieza en
  4,25, no apenas pasado 4), y una media exacta de 4,0 queda en el mismo nivel que una valoración de 4★. Se descarta
  interpolar entre máximos de banda: una media de 4,1 ya sería S. Media 4,6 → 94 (S); 4,2 → 90 (A); 3,7 → 85 (A).

### D6. Interfaz con bandas de ancho variable

`bandScores(stars)` ya devuelve las cifras de la banda; lo que suponía diez es la presentación:
- bandeja «Por afinar» y selector del muro: grilla de 5 columnas si el ancho es 5 o 15, de 10 si es 10 o 20;
- mini regla: una marca por cifra (5 a 20), con el mismo ancho total máximo;
- tabla de tramos del diálogo: se genera de `SCORE_BANDS_BY_STARS`, sin cambios de forma.

## Risks / Trade-offs

- [Las personas ven números distintos a los que eligieron] → Es el objetivo del cambio; se anota en la Ayuda que la
  escala se recalibró. El orden relativo dentro de cada banda se conserva.
- [Bandas de 5: dos puntajes viejos se vuelven el mismo] → Inevitable al pasar de 10 cifras a 5; afecta solo el
  orden entre valoraciones de la misma persona con las mismas estrellas.
- [El `CHECK` viejo sin nombre] → Se busca por definición y la migración aborta si no encuentra exactamente uno.
- [Tier lists guardadas quedan en niveles "viejos"] → Su ubicación es decisión de la persona (igual que en 0107).
- [Despliegue: código viejo contra base nueva o al revés] → La migración corre antes del código nuevo; entre ambos
  pasos, el servidor viejo rechazaría combinaciones nuevas con `INVALID_RATING` (falla segura, sin escribir datos
  incoherentes). Ventana corta.

## Migration Plan

1. `0111_nonlinear_score_bands.sql`: crear `fn_score_band`; borrar el `CHECK` viejo; desactivar `trg_rating_touch`;
   reescalar; reactivar el trigger; agregar `chk_rating_detailed_score_band`.
2. Aplicar en la BD de scratch, verificar con un smoke (coherencia de todas las filas, `updated_at` intacto, ejemplos
   de D3) y luego en la real.
3. Rollback: una migración inversa con la fórmula inversa (`p = round((puntaje − mínimoNuevo) · 9 / (ancho − 1))`)
   y el `CHECK` viejo; en bandas de 5 no recupera el número exacto, sí la banda.

## Open Questions

(ninguna)
