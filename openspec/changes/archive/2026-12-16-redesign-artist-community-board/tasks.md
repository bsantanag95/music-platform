## 1. Nivel y datos

- [x] 1.1 `tiers.ts`: nivel desde la nota 1–100 de la comunidad; actualizar tests y propiedades; retirar `communityTierScore` y `scoreForAverageStars` si quedan sin uso
- [x] 1.2 Función pura para repartir discos: niveles (nota descendente, luego año), niveles vacíos del final y discos sin nivel ordenados, con tests
- [x] 1.3 `findOwnArtistTierList` con audiencia, ubicados y vista previa; ajustar `artist-data.ts` y la página de tier lists
- [x] 1.4 Listado y conteo de tier lists del artista con opción de excluir al dueño que mira

## 2. Tier de la comunidad

- [x] 2.1 Niveles con carátula y nota visible, y los vacíos del final en una línea
- [x] 2.2 Discos sin nivel: carátula, «N de 5» con indicador decorativo, límite de 12 y desplegable con el resto
- [x] 2.3 Menú «…» en esos discos con marcas a pedido y refresco al cerrar si cambió la valoración; comprobar foco y grilla de la discografía

## 3. Columna derecha

- [x] 3.1 Bloque de la tier list propia con sus estados y el ancla `tier-lists`
- [x] 3.2 Lista de hasta 3 de otras personas y «Ver todas»
- [x] 3.3 `EntityTournamentsSection`: separar contenido y marco; usarlo en la columna del artista y quitarlo del layout

## 4. Sección

- [x] 4.1 Dos columnas desde `lg`, una debajo; un `Suspense` por bloque; caso sin discos pero con torneos
- [x] 4.2 Textos es/en y `pnpm run i18n:client-messages`

## 5. Pruebas y documentación

- [x] 5.1 Tests de componente de cada estado (visitante, sin tier list, sin ubicar, ubicada; con y sin votos) y de páginas
- [x] 5.2 `smoke-test-artist-tier-lists.ts` ampliado (exclusión del dueño, vista previa propia) contra la BD de scratch
- [x] 5.3 `catalog-browsing.md`, `sharing.md`, `feature-map.md` y ADR nuevo; comprobar si la Ayuda describe algo que cambie
- [x] 5.4 `openspec validate --strict`, `pnpm run verify`, build
- [x] 5.5 Recorrido en el navegador a 1440, 820 y 390 px, sin votos y con votos, sin sesión y, si hay una cuenta de prueba, con sesión
