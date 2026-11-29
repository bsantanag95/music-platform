## Why

La auditoría de `/activity` sin sesión (2026-11-28, `/es/activity` a 1440, 1024 y 390 px; mockups en `mockups/activity-2026-11/`)
encontró que la página Comunidad se quedó atrás de Inicio y Explorar. Su marco mide 1152 px (`max-w-6xl`) contra los 1408 px de la
cabecera y del resto del sitio. Para una sola sección hay dos títulos («Comunidad» de 30 px y «Recientes» de 20 px). Además, la única
invitación a crear cuenta vive en el riel: en el teléfono el riel va después de la lista, a 946 px, fuera de la primera pantalla. Se
eligió la dirección «B · Pulso» (la línea de tiempo actual, ordenada) con la tarjeta de reseña de «A · Tablón», en dos columnas (feed
+ riel). Esta es la Fase 1 de tres: marco, cabecera e invitación, y jerarquía.

## What Changes

- **Marco:** `/activity` pasa al mismo contenedor ancho que Inicio y Explorar (`max-w-[88rem]`, márgenes `px-4 sm:px-8 xl:px-12`). El
  feed conserva su ancho de lectura y el riel pasa de 280 a 300 px.
- **Cabecera de página:** miga de pan, título a la escala de página de Explorar y una frase de entrada que dice que el orden es el de
  llegada. Sin sesión, la cabecera suma «Crear cuenta» e «Iniciar sesión», visibles en la primera pantalla también a 390 px.
- **Jerarquía:** sin sesión desaparece el encabezado visible «Recientes», que repetía el título de la página. La sección conserva su
  nombre accesible. Con sesión, las pestañas no cambian.
- **Chips en el teléfono:** por debajo de `lg` la fila de chips de tipo queda fija bajo la cabecera global mientras se recorre la lista.
  Si desborda, su borde derecho se desvanece, como ya hace la barra de pestañas. `/me/feed` no cambia.

### Goals

- Que quien llega sin cuenta entienda la página y vea la invitación sin bajar.
- Mismo marco y escala de título que Inicio y Explorar.
- Que el filtro siga a mano al recorrer una lista larga en el teléfono.

### Non-Goals

- La anatomía de las filas (estante de carátulas para las valoraciones agrupadas, tarjeta de reseña de la propuesta A, comentarios en
  serif): **Fase 2**.
- El contexto (tira «Con más conversación» dentro del feed en el teléfono, invitación dentro del feed, tarjeta del riel con beneficios):
  **Fase 3**.
- La columna izquierda de filtros e índice de fechas del mockup B: descartada (decisión 2026-11-28, dos columnas).
- `/me/feed` e Inicio, que comparten `FeedActivityList` y `FeedKindChips`.
- Tipografías, colores, datos y API.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `community-activity`: requisito nuevo de cabecera de página (título, frase de entrada e invitación sin sesión, sin un segundo título
  «Recientes»); los chips de tipo quedan fijos y con desvanecido en el teléfono.

## Impact

`src/app/[locale]/activity/page.tsx` (marco, cabecera, invitación, columnas); `src/components/activity/CommunityActivitySection.tsx`
(encabezado accesible en lugar del visible, contenedor fijo de los chips); `src/components/feed/FeedKindChips.tsx` (desvanecido opcional,
sin cambiar `/me/feed`); posiblemente un hook de desborde compartido con `ActivityTabs`; mensajes `messages/{es,en}/feed.json` (frase de
entrada, textos de la invitación); `src/i18n/client-messages.json`; tests de la página, la sección y los chips;
`docs/05-features/activity-feed.md`. Sin API, esquema ni dependencias nuevas. Las páginas informativas y legales no cambian: no se tocan
datos personales, cookies ni proveedores.
