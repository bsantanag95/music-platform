## 1. Escala unificada

- [x] 1.1 `src/lib/share/score-scale.ts`: construir `SCORE_BANDS` desde `SCORE_LEVELS` (siete tramos, colores y tono del número de cada nivel); conservar la interfaz pública; quitar `ScoreBand.stars` si nada fuera de los tests lo lee (si no, derivarlo); exportar `SCORE_SCALE_VERSION`
- [x] 1.2 `score-scale.test.ts`: siete tramos, cobertura 1–100 sin huecos, contraste ≥ 4,5:1, solo 91–100 dorado (el dorado de Muy alto), 35 y 15 en tramos distintos, mismo color que `levelForScore`
- [x] 1.3 `shareTargetVersion`: incluir `SCORE_SCALE_VERSION` en el hash; test de que cambiarla cambia la versión con los mismos datos
- [x] 1.4 Revisar los consumidores (`ScoreBadge`, `DiscographyCurve`, página de artista del perfil, marcos `Lamina`/`Top`/`Discography`/`Tier`/año): sin cambios de código salvo la leyenda; ajustar tests que fijen colores viejos

## 2. Leyenda de las imágenes

- [x] 2.1 `LaminaFrame` (y cualquier otro marco con leyenda): siete rangos con su color, sin nombres de nivel; comprobar que caben en `post`, `story` y `link` (dos filas en `link` si hace falta)

## 3. Tier list de siete niveles

- [x] 3.1 Migración `drizzle/0107_tier_list_seven_levels.sql`: quitar `chk_user_list_tier_labels`, `fn_tier_labels_valid` a siete, sumar «F» a las tier lists de seis, recrear el `CHECK`; `chk_user_list_item_tier` a 0–6
- [x] 3.2 Espejo en `src/db/schema.ts` (comentario de la función y `CHECK` del ítem)
- [x] 3.3 `src/lib/laminas/tiers.ts`: `TIER_COUNT = 7`, `DEFAULT_TIER_LABELS` S…F, comentario; `tiers.test.ts` (nivel de 35 → E, 15 → F, 1★ → F, color de cada nivel)
- [x] 3.4 `src/lib/api/schemas/laminas.ts`: `length(TIER_COUNT)` en etiquetas y niveles (respuesta, `PATCH`, `PUT …/tiers`)
- [x] 3.5 `src/services/laminas/tiers.ts`: mensajes «siete niveles»; tests de servicio (prellenado a siete, disposición de seis → `400`, etiquetas de seis → `400`)
- [x] 3.6 Editor y vista (`TierListEditor`, `TierListView`) y formulario «Arma la tuya»: siete filas, «Mover a…» con F, comparación de etiquetas por defecto; tests
- [x] 3.7 `TierFrame`: siete filas en `post`, `story` y `link` con `tierTileSize`; test
- [x] 3.8 Smoke test o script contra la BD de scratch: aplicar `0107`, comprobar que una tier list de seis pasa a siete con «F» y sin mover ítems; actualizar fixtures de seis etiquetas en los smoke tests que creen tier lists

## 4. Documentación

- [x] 4.1 `docs/05-features/sharing.md` §4.3 (siete niveles, F) y §5.3 (tabla de siete tramos con la paleta de niveles; rangos, no nombres)
- [x] 4.2 `docs/01-domain/business-rules.md` y `docs/01-domain/domain-model.md` (siete niveles, S a F)
- [x] 4.3 `docs/03-data/sql-model.md` (`0107`, función y `CHECK`) y `docs/04-api/contracts.md` (siete etiquetas y siete niveles)
- [x] 4.4 `DESIGN.md`: la escala de la casa es la paleta de niveles; quitar los tonos viejos
- [x] 4.5 Revisar la Ayuda (`messages/{es,en}/info.json`) por menciones de los niveles o colores; si las hay, ambos idiomas y fecha en `src/lib/info-pages.ts`
- [x] 4.6 Tras archivar: actualizar el `## Purpose` de `openspec/specs/tier-laminas/spec.md` (seis niveles, S a E) y de `openspec/specs/score-levels/spec.md` (hoy dice que solo la usa `/me/ratings`)

## 5. Verificación

- [x] 5.1 `pnpm run typecheck`, `pnpm run lint`, tests de `src/lib/share`, `src/lib/laminas`, `src/services/laminas`, `src/services/share`, `src/components/laminas`
- [x] 5.2 `pnpm run db:migrate` contra la BD de scratch y `pnpm run verify` sobre el árbol final (con el smoke test de tier lists si existe)
- [x] 5.3 Recorrido en el navegador (worktree con `next dev -p 3100`, BD de scratch, usuario de `scripts/seed-home.ts`): crear una tier list desde valoraciones, mover a F con el teclado, página pública a 1440 y 375 px, imágenes `post`/`story`/`link` de la tier list y de una lámina Top N; restaurar o borrar lo creado en la BD de scratch
