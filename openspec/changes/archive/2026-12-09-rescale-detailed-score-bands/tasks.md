## 1. Base de datos

- [x] 1.1 `drizzle/0111_nonlinear_score_bands.sql`: `fn_score_band(stars)`, borrar el `CHECK` viejo de `detailed_score` buscándolo por definición, desactivar `trg_rating_touch`, reescalar (D3), reactivar el trigger y agregar `chk_rating_detailed_score_band`
- [x] 1.2 Comentario del `CHECK` en `src/db/schema.ts` y `docs/03-data/sql-model.md`

## 2. Núcleo de la escala

- [x] 2.1 `src/lib/rating-range.ts`: `SCORE_BANDS_BY_STARS`, `scoreRange`, `starsFromScore`, `scoreForStars` y `scoreForAverageStars`
- [x] 2.2 `src/lib/ratings/score-levels.ts`: rangos de Medio bajo (51–60) y Bajo (21–50)
- [x] 2.3 `src/lib/share/score-scale.ts`: `bandForStars` con `scoreForStars`, `SCORE_SCALE_VERSION` a 4
- [x] 2.4 `src/lib/laminas/tiers.ts`: `communityTierScore` con `scoreForAverageStars`
- [x] 2.5 Reemplazar `stars * 20` por `scoreForStars` en `lib/laminas/discography.ts`, `services/laminas/year.ts`, `services/share/frame/DiscographyFrame.tsx` y `users/[username]/artist/[id]/page.tsx`
- [x] 2.6 `scripts/seed-home.ts`: puntajes de semilla dentro de las bandas nuevas

## 3. Interfaz

- [x] 3.1 Bandeja «Por afinar» y selector del muro: grilla de 5 o 10 columnas según el ancho de la banda
- [x] 3.2 Mini regla: una marca por cifra de la banda
- [x] 3.3 Revisar diálogo del puntaje y panel Valorar (rango, tabla de tramos, Re Pág/Av Pág) con bandas de 5 y 20

## 4. Documentación

- [x] 4.1 `docs/01-domain/business-rules.md`, `docs/05-features/ratings-and-reviews.md`, `docs/04-api/contracts.md`
- [x] 4.2 ADR 0081: escala no lineal del puntaje detallado
- [x] 4.3 Ayuda (`messages/{es,en}/info.json`) y fecha en `src/lib/info-pages.ts` si el texto describe las bandas

## 5. Pruebas y verificación

- [x] 5.1 Tests de `rating-range`, `score-levels`, `score-scale`, `tiers` y sus property tests con las bandas nuevas
- [x] 5.2 Test que compara `fn_score_band` del `.sql` con `SCORE_BANDS_BY_STARS`
- [x] 5.3 Actualizar los tests de componentes y servicios que usaban combinaciones viejas
- [x] 5.4 Aplicar la migración en la BD de scratch y comprobar coherencia de todas las filas, `updated_at` intacto y los ejemplos de D3
- [x] 5.5 `pnpm run typecheck`, `lint`, `test`, `api:contracts`/`i18n:client-messages` si corresponde y `pnpm run verify`
