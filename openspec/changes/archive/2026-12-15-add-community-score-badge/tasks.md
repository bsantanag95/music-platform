## 1. Cálculo

- [x] 1.1 `communityScore` pura en `album-community-shared.ts` (centro de banda, umbral 5) con tests de propiedades básicos
- [x] 1.2 Álbum: ampliar la consulta por estrellas con `count(detailed_score)` y `sum(detailed_score)`; `AlbumRatingSummary.communityScore` reemplaza a `averageDetailedScore`
- [x] 1.3 Canción: misma consulta por estrellas; `SongCommunityStats.ratings.communityScore`

## 2. Interfaz

- [x] 2.1 `CommunityScoreBadge` (círculo, solo número, borde por nivel, `aria-label` y `title`)
- [x] 2.2 Insignia en `AlbumIdentity` y `SongIdentity` (prop `badge`) y conexión en las páginas
- [x] 2.3 Mensajes es/en, `client-messages.json`

## 3. Pruebas y documentación

- [x] 3.1 Tests de servicio (álbum y canción), del componente y de las cabeceras (con y sin nota)
- [x] 3.2 `docs/05-features/ratings-and-reviews.md`, ADR 0088, Ayuda si describe la media de la comunidad
- [x] 3.3 `openspec validate --strict`, `pnpm run verify`, revisión en el navegador
