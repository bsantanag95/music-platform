## 1. Nivel de la comunidad (lógica pura)

- [x] 1.1 `communityTierIndex(average)` en `src/lib/laminas/tiers.ts`: `bandForStars`, acotado a 1–100, índice de `SCORE_BANDS`, `null` sin media (design D1)
- [x] 1.2 Tests unitarios con los escenarios de la spec (4,6 → S; 4,5 → A; `null` → sin nivel; 0,5 → F) y un `*.property.test.ts`: el índice es monótono no creciente respecto de la media y siempre está en 0..6

## 2. Vista Tier en la discografía

- [x] 2.1 `src/components/artist/ArtistDiscographyTier.tsx`: 7 niveles con `tierBand`, letra y rango accesible, discos por puntaje y año, carátula o disco dibujado, enlace al disco, media y cantidad en tooltip y texto accesible, etiqueta «EP» en Principal
- [x] 2.2 Encabezado «Tier de la comunidad» con su aclaración, franja «Sin votos suficientes (N)» plegada (`<details>`) y estado vacío con «Arma la tuya» (recibe el CTA ya resuelto como prop)
- [x] 2.3 `ArtistDiscography.tsx`: `View` suma `"tier"`, opción en el selector «Vista», `readStoredView` acepta `tier`, la vista Tier no usa la agrupación por décadas, la búsqueda sigue mostrando tablas y el filtro personal atenúa en Tier
- [x] 2.4 Mensajes en `messages/{es,en}/catalog.json` (vista, encabezado, aclaración, franja, estado vacío, textos accesibles)
- [x] 2.5 Tests de componente: discos en sus niveles, niveles vacíos, franja, estado vacío, filtro atenuando, valor desconocido en `localStorage` cae a la vista por defecto

## 3. Tier lists de un artista (servicio)

- [x] 3.1 `publicListBaseConditions` en `src/services/lists/discovery.ts` recibe el `kind` (por defecto `'standard'`); los tests existentes siguen pasando sin cambios
- [x] 3.2 `src/services/laminas/artist-tier-lists.ts`: condición de pertenencia (`EXISTS` + `NOT EXISTS` sobre `credit` primario, solo ítems con `tier IS NOT NULL`, disco o canción según `entity_type`)
- [x] 3.3 `countArtistTierLists`, `listArtistTierLists` (orden por `updated_at` desc, paginado, vista previa de los 3 primeros niveles con hasta 4 carátulas por lote vía `cover-art.ts`) y `findOwnArtistTierList`
- [x] 3.4 Tests del servicio: armada desde la discografía, mezcla de artistas, solo bandeja, colaboración, canciones, perfil privado, bloqueo en ambas direcciones, moderación, audiencia seguidores, cuenta inactiva
- [x] 3.5 Medir con `countQueries` (sin consultas repetidas por tier list) y `EXPLAIN` en la BD de scratch con un artista con muchas tier lists; anotar el resultado en el design si cambia algo
  - Hecho 2026-12-09 (`fix/artist-tier-lists-query`): con 10 000 tier lists la condición original revisaba todas las del sitio (conteo ~550 ms,
    página ~310 ms para un artista con 100). Partir del artista lo bajó a ~17 y ~15 ms; un artista con más de 3 000 queda en ~400 ms.

## 4. Intención «tier» y Arma la tuya

- [x] 4.1 `src/lib/laminas/intent.ts`: `{ kind: "tier"; artistId }`, parámetro `tier`, destino `/artist/<id>#tier-lists`, prioridad entre `year` y `comment`, `normalizeBuildIntent` y `buildIntentQuery`; tests de parseo, prioridad y destino
- [x] 4.2 Revisar los lugares que leen la intención (registro, login, Google, `buildIntentParamsFrom`) para que la nueva viaje igual que las otras
- [x] 4.3 Componente `ArtistTierCta`: sin sesión, `LaminaCta` con la intención `tier`; con sesión y sin tier list propia, `TierFromDiscographyButton`; con una propia, «Ver la tuya» a `/me/cards/<id>`
- [x] 4.4 ADR 0079 «Intención de tier de artista al autenticarse», que extiende ADR 0052 y 0076

## 5. Estante y página

- [x] 5.1 `src/components/laminas/ArtistTierListCard.tsx`: dueño con avatar, título, discos o canciones, ítems ubicados, vista previa de niveles con color; enlace a `/users/<u>/cards/<id>`
- [x] 5.2 Estante «Tier lists de <artista>» (`id="tier-lists"`) en `(tabs)/page.tsx`, bajo la discografía, dentro de `<Suspense>`: hasta 6, cantidad total, «Ver todas» con más de 6, estado vacío con CTA
- [x] 5.3 Página `src/app/[locale]/(catalog)/artist/[id]/tier-lists/page.tsx`: 24 por página, `?page=`, vuelta a la discografía, 404 para un artista inexistente, metadatos como `lists/`
- [x] 5.4 Mensajes en `messages/{es,en}/laminas.json`; `pnpm run i18n:client-messages`
- [x] 5.5 Tests de las páginas: estante con 9 (6 + cantidad + enlace), sin tier lists, página 2 de 30, 404, CTA según sesión y tier list propia

## 6. Documentación

- [x] 6.1 `docs/05-features/catalog-browsing.md` §2: vista Tier de la comunidad, estante y página de tier lists del artista
- [x] 6.2 `docs/05-features/sharing.md` §4.3: tier de la comunidad frente a tier list de autor, pertenencia a un artista, intención `tier`
- [x] 6.3 Revisar `docs/05-features/feature-map.md`: si «Arma la tuya desde el artista» entra como flujo crítico, sumar el E2E en el mismo cambio
- [x] 6.4 Confirmar que las páginas de Ayuda no describen las vistas de la discografía; si las describen, actualizar ambos idiomas y la fecha en `src/lib/info-pages.ts`

## 7. Verificación

- [x] 7.1 `pnpm run typecheck && pnpm run lint && pnpm test`
- [x] 7.2 `pnpm run build` y `pnpm run verify` sobre el árbol final
- [ ] 7.3 Recorrido en el navegador (servidor del worktree, BD de scratch): vista Tier en Principal y En vivo a 1280 y 375, estante con y sin tier lists, página completa, «Arma la tuya» con y sin sesión hasta volver al estante
  - Hecho (2026-12-09, Pink Floyd en la BD de scratch, 1280 y 375): vista Tier vacía con su aviso y «Arma la tuya», franja «Sin votos
    suficientes», estante vacío y página `/tier-lists`. Pendiente: niveles con discos (la BD de scratch no tiene discos con 5 valoraciones), estante
    con tarjetas y tocar «Arma la tuya» (crea una tier list en la cuenta local).
