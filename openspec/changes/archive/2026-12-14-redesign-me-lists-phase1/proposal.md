## Why

En `/me/lists` el aviso «n de tus listas no tienen tema» repite los diez temas por cada lista. Con 12 listas sin tema
mide 894 px en escritorio y 1.686 px en un teléfono (1.881 y 3.765 px con «Ver todas»), y empuja la primera lista fuera
de la pantalla. La página pide clasificar, pero no deja filtrar por tema. La persona eligió la propuesta A · Estantería
(`mockups/me-lists-2026-12/a-estanteria.html`, 2026-12-14) y pidió que esta parte sea más simple.

Este cambio es la **Fase 1 de 2** (el plan completo está en `design.md`): todo lo relativo al tema.

## What Changes

- **Se quita el panel de listas sin tema.** En su lugar hay una línea bajo la barra: «15 listas · 12 sin tema». «12 sin
  tema» es un botón que filtra la página por esas listas.
- **El tema se pone desde la tarjeta.** Cada tarjeta propia muestra su tema como un chip que se puede pulsar o, si no
  tiene, «+ Tema». Al pulsarlo se abre un único selector con los diez temas: junto al chip en escritorio y como hoja
  inferior en pantallas angostas. Elegir uno lo guarda y cierra el selector.
- **Filtro por tema en la barra de Mis listas**, con «Sin tema (n)» mientras haya alguna, reflejado en la URL (`?theme=`).
- **El chip va debajo de los datos** y no encima del título, para que los títulos de una misma fila queden alineados.
- **Removido**: `UnthemedListsNotice` y sus textos.

## Goals

- Que la primera lista se vea sin desplazar, haya cuantas listas sin tema haya.
- Que poner o cambiar un tema cueste dos toques, sin abrir el formulario de edición ni ser obligatorio.
- Que el tema sirva para encontrar listas propias.

## Non-Goals

- Ancho de la página, cantidad de columnas, menú fuera de la carátula, fotos cuadradas y sección «Por empezar» (Fase 2).
- Poner un mismo tema a varias listas a la vez (selección múltiple de la propuesta B).
- Sugerir un tema a partir del título.
- Filtro por tema en Guardadas.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `list-themes`: «Clasificar listas propias sin tema» pasa de un panel con los temas por lista a un contador que filtra y
  un selector por tarjeta.
- `lists`: el listado propio de `/me/lists` suma el filtro por tema, también en la URL.

## Impact

- **Código**: `src/components/lists/{MyListsTab,ListsToolbar,ListCard,use-list-filters}`, un componente nuevo
  (`ListThemeMenu`), `src/app/[locale]/me/lists/page.tsx`, `messages/{es,en}/lists.json`.
- **API y base de datos**: sin cambios. `GET /api/me/lists` ya acepta `theme` (incluido `none`) y devuelve
  `unthemedCount`; el tema se guarda con el `PATCH` existente.
- **Documentación**: `docs/05-features/lists-and-favorites.md`. Las páginas informativas no mencionan el aviso.
