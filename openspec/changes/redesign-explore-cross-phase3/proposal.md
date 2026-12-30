## Why

Las fases 1 y 2 ordenaron la portada de `/explore`, pero dos caminos que salen de ella siguen cortos. Medido el 2026-12-30 en la base de prueba:

- **344 géneros tienen música y no hay dónde verlos juntos.** Se llega a ellos por una familia, que enseña doce, o por un disco o un artista que los tenga.
  Rock tiene 75 géneros con música; Electrónica, 64. Quien busca «krautrock» o «cumbia» no tiene una página donde mirar.
- **La vista de familia abre como un resultado de búsqueda:** un título y chips. La de década ya tiene cabecera propia, y a las dos se llega desde el mismo cruce.

Esta es la Fase 3, la última, de la propuesta **B · Cruce** (`mockups/explore-reorder-2026-12/b-cruce.html`).

## What Changes

- **Página nueva `/genres`, «Géneros de la A a la Z»:** todos los géneros con música en una sola página, agrupados por letra, con un índice de letras, un buscador
  y un filtro por familia. El buscador encuentra también los géneros que aún no tienen música y lo dice. Funciona sin JavaScript.
- **Entradas:** un enlace bajo los discos del cruce, y otro en cada vista de familia con más géneros que los doce de su fila, ya filtrado por esa familia.
- **Cabecera de familia:** el nombre en grande, hasta tres fotos de sus artistas con su nombre y, en los sonidos, el enlace a la página completa del género.
  Sin fotos utilizables, solo texto.

## Goals

- Que cualquier género con música quede a dos clics de la portada de Explorar.
- Que se entienda por qué un género buscado no está en la lista.
- Que la vista de familia se reconozca como la de un género, sin alejar los discos.

## Non-Goals

- Cambiar la página de un género, su pestaña Subgéneros o sus migas.
- Llevar los géneros al buscador global de la cabecera.
- Mostrar el árbol de géneros en la página nueva: ya está en la pestaña Subgéneros de cada uno.
- Dar descripción a las familias: son un vocabulario propio y no hay un texto con licencia que las describa.
- Cambiar el listado de familia y década, que conserva la cabecera de la década.

## Capabilities

### New Capabilities

- `genre-index`: la página de géneros de la A a la Z: qué géneros lista, cómo los agrupa, busca y filtra, y cómo se llega.

### Modified Capabilities

- `album-discovery`: la vista de familia gana cabecera con fotos y el enlace a todos sus géneros.
- `explore-cross`: enlace a la página de géneros bajo los discos.

## Impact

- **Código:** ruta nueva `src/app/[locale]/(catalog)/genres/page.tsx`; lectura nueva en `src/services/genres/` sobre la taxonomía que `tree.ts` ya guarda en memoria;
  `family-portraits.ts` (hasta tres fotos por familia); `FilteredAlbumList`, `ExploreCross` y `explore/page.tsx`.
- **Textos:** `messages/{es,en}/catalog.json` y `client-messages.json`.
- **Documentos:** `docs/05-features/{genres,explore,feature-map}.md` y `docs/01-domain/business-rules.md`.
- **Sin** migraciones, rutas de API, dependencias, cookies ni datos personales. Las páginas informativas no cambian: ninguna describe estas vistas.
