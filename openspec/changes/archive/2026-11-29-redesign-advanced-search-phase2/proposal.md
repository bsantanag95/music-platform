## Why

La fase 1 (`redesign-advanced-search-phase1`, archivada el 28 nov 2026) llevó `/search/advanced` al marco de 88rem, con
pestañas y elecciones cortas en pastillas. El formulario sigue siendo una tarjeta de ~64rem que, al buscar, se recoge tras
una barra con «Editar búsqueda». Para cambiar un filtro hay que abrirlo, y en escritorio queda medio marco vacío a la
derecha.

En la auditoría se eligió **C · Facetas** (`mockups/advanced-search-2026-11/c-facetas.html`): los filtros en una columna a
la izquierda y los resultados primero. Esta fase lo hace en escritorio. La fase 3 hará la hoja de filtros del teléfono.

## What Changes

- **Dos columnas desde `lg`:** a la izquierda, una columna fija con los filtros; a la derecha, el campo Nombre o Título con
  Buscar, los criterios aplicados y los resultados (o, sin criterios, la introducción, los ejemplos y las recientes).
- **Un solo formulario GET** repartido en los dos sitios: el campo principal se asocia al formulario de la columna con el
  atributo `form`. Sin JavaScript se envía igual y los parámetros de la URL no cambian.
- **Secciones plegables** en la columna: cada grupo actual (Tipo de artista, Origen, Época, Artista, Lanzamiento, Del catálogo) es un
  `<details>` con la cifra de sus criterios activos. Se abren solos si tienen un valor y, sin búsqueda, los dos primeros.
- **Pie de la columna** con la cifra de criterios, «Quitar todo» y «Aplicar».
- **Criterios aplicados sobre la lista**, como pastillas que se quitan una a una, con «Quitar todo».
- **Desde `lg` el formulario ya no se recoge:** «Editar búsqueda» queda solo por debajo de `lg`. Las sugerencias de la
  búsqueda amplia abren la sección del campo y le dan el foco.
- **Por debajo de `lg`:** una sola columna. El campo principal va arriba, después la barra con «Editar búsqueda» y los
  filtros recogidos, y luego los resultados. La fase 3 reemplaza ese bloque por la hoja «Filtros · N».

## Goals

- Cambiar un filtro sin abrir nada y ver los resultados en el mismo vistazo.
- Aprovechar el ancho de escritorio.
- No cambiar la URL ni el comportamiento sin JavaScript.

## Non-Goals

- La hoja inferior del teléfono y los atajos de década (fase 3).
- Recuentos por faceta: MusicBrainz no los da.
- Cambiar parámetros, criterios, el servicio o el endpoint.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `advanced-search-filters`: «Barra de criterios con el formulario recogido», «Formulario agrupado», «Envío fijo en móvil
  con cantidad de criterios», «Ejemplos y búsquedas recientes sin campos» y «Búsqueda amplia sugiere campos».

## Impact

- `src/app/[locale]/(catalog)/search/advanced/page.tsx` y `loading.tsx`: distribución en dos columnas.
- `src/components/catalog/advanced-search/AdvancedSearchForm.tsx`: el campo principal sale de los grupos, los grupos pasan a
  secciones plegables y el pie de la columna. También `AdvancedSearchDisclosure.tsx` (abierto desde `lg`; abrir la sección
  de un campo), `CriteriaChips.tsx` («Quitar todo»), `AdvancedSearchLanding.tsx` (introducción en la columna principal) y
  sus tests.
- `messages/{es,en}/catalog.json`: Filtros, Aplicar, Quitar todo y el título de la introducción. Regenerar
  `src/i18n/client-messages.json`.
- `docs/05-features/catalog-browsing.md`.
- Sin cambios de URL, API, esquema ni dependencias. La Ayuda no describe la disposición del formulario.
