## Why

Las fases 1 y 2 (`redesign-advanced-search-phase1` y `phase2`, publicadas el 28 y 29 nov 2026) dejaron `/search/advanced` con
pastillas y con los filtros en una columna desde `lg`. Por debajo de `lg` los filtros siguen en el flujo de la página:

- **Sin búsqueda**, llenan la pantalla del teléfono antes de la introducción y los ejemplos.
- **Con búsqueda**, se recogen tras «Editar búsqueda» y, al abrirlos, empujan los resultados hacia abajo.

Para escribir una década hay que llenar dos campos, desde y hasta.

El diseño elegido (`mockups/advanced-search-2026-11/c-facetas.html`) lleva los filtros del teléfono a una hoja inferior que
se abre con «Filtros · N», y suma atajos de década bajo los rangos de año. Es la última fase.

## What Changes

- **«Filtros · N» por debajo de `lg`:** un botón bajo el campo principal, con la cifra de criterios de la búsqueda en
  curso. Reemplaza a «Editar búsqueda». A su lado van las pastillas de los criterios y «Quitar todo».
- **Hoja inferior:** los mismos filtros (el mismo `<form>` y las mismas secciones) se muestran como un diálogo modal desde
  abajo, con título, botón de cerrar y el pie con «Aplicar» fijo. Atrapa el foco, se cierra con Escape, con el fondo o con
  cerrar, no desplaza la página de fondo y devuelve el foco al botón.
- **Sin JavaScript** la hoja también se abre: el botón es un enlace a `#advanced-search-filters` y CSS la muestra con
  `:target`.
- **Sugerencias de la búsqueda amplia:** abren la hoja en el campo, igual que hoy abren la columna.
- **Atajos de década** (60s · 70s · 80s · 90s · 2000s · 2010s · 2020s) bajo «Año de nacimiento / formación» (Artistas) y
  «Año de lanzamiento» (Álbumes). Llenan desde y hasta (1980–1989), se marcan si el rango coincide y, pulsados de nuevo,
  vacían el rango.
- Desde `lg` no cambia nada: columna fija, sin botón y sin hoja.

## Goals

- Que en el teléfono se vean primero el campo principal y los resultados o la introducción.
- Cambiar filtros en el teléfono sin perder de vista dónde estaba la persona.
- Elegir una década con un toque.

## Non-Goals

- Atajos de década en «Activo entre» o en la duración.
- Cambios en escritorio, en la URL, en los criterios o en el servicio.
- Reemplazar el `Dialog` común: la hoja reutiliza su mecánica, no el componente (design D1).

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `advanced-search-filters`: «Barra de criterios con el formulario recogido» (Filtros · N y hoja en lugar de Editar
  búsqueda) y «Envío fijo en móvil con cantidad de criterios» (pie fijo en la hoja). Se agregan «Hoja de filtros en el
  teléfono» y «Atajos de década».

## Impact

- `src/components/catalog/advanced-search/AdvancedSearchDisclosure.tsx`: hoja, foco, Escape, fondo y bloqueo del
  desplazamiento; cierre al pasar a `lg`.
- `src/app/[locale]/(catalog)/search/advanced/page.tsx`: barra con «Filtros · N».
- `AdvancedSearchForm.tsx`: cabecera de la hoja y atajos de década.
- `messages/{es,en}/catalog.json`, `src/i18n/client-messages.json`, tests y `docs/05-features/catalog-browsing.md`.
- Sin cambios de URL, API, esquema ni dependencias.
