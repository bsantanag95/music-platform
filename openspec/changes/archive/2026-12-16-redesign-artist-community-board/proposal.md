## Why

La sección «Comunidad» del artista no ayuda cuando faltan votos, que es casi siempre: dice tres veces que no hay nada,
esconde en un desplegable cuántos votos lleva cada disco y no ofrece cómo valorar. Con votos, los niveles vacíos ocupan
una fila cada uno y no se ve ninguna nota. Además el nivel se calcula con una fórmula distinta de la nota 1–100 visible
(Generation Swine: 74 en la insignia, 79 para el tier), así que cerca de un corte la letra y la nota pueden contradecirse.

Dirección elegida: mockup A · Tablero (`mockups/artist-community-2026-12/a-tablero.html`).

## What Changes

- **Dos columnas** en escritorio: el tier de la comunidad a la izquierda; a la derecha, tu tier list, las de otras
  personas y los duelos y torneos. En móvil, una columna en ese orden.
- **Discos sin nivel a la vista**, con su carátula y «2 de 5», los más cercanos al umbral primero, y el menú «…» de
  acciones para valorarlos sin salir. Reemplaza al aviso y al desplegable «Sin votos suficientes».
- **El nivel sale de la nota 1–100 de la comunidad** (la de la insignia) y cada disco con nivel muestra esa nota.
  **BREAKING** (solo visible): un disco cerca de un corte puede cambiar de letra.
- **Niveles vacíos del final en una sola línea** en vez de una fila cada uno.
- **Tu tier list según su estado:** sin sesión o sin ninguna, invita a armarla; con todo sin ubicar, «Ubicar los
  discos»; con discos ubicados, una vista previa y quién la ve.
- **Las de otras personas** como lista corta de 3, sin la propia. Sin ninguna, el bloque no aparece.
- **Torneos y duelos del artista** pasan a esta sección. En disco y canción no cambian.

Fuera de alcance: la comparación «la comunidad y tú» (mockup B), candidata a una fase posterior.

## Capabilities

### New Capabilities
Ninguna.

### Modified Capabilities
- `artist-community-section`: dos columnas, torneos dentro y cuándo se muestra.
- `artist-community-tier`: nivel desde la nota 1–100, nota visible, niveles vacíos y discos sin nivel.
- `artist-tier-lists`: lista corta de otras personas y bloque propio por estado.
- `entity-tournaments-section`: en el artista va dentro de Comunidad.

## Impact

- Componentes: `ArtistCommunitySection`, `ArtistDiscographyTier`, `ArtistTierListsShelf`, `ArtistTierCta`,
  `EntityTournamentsSection` y el layout de pestañas del artista.
- Servicios: `findOwnArtistTierList` devuelve también ubicados, audiencia y vista previa; el listado del artista admite
  excluir a un dueño.
- `src/lib/laminas/tiers.ts`: el nivel se calcula desde la nota; se retira `scoreForAverageStars` si queda sin uso.
- Textos es/en, `client-messages`, docs (`catalog-browsing.md`, `sharing.md`, `feature-map.md`) y un ADR corto que
  reemplaza el punto de ADR 0081 sobre la media interpolada.
- Sin migración, sin ruta de API nueva, sin dependencias, sin cookies.
