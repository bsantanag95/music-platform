## Why

`/me/collection` es la única página de "Tu música" que habla de objetos físicos, pero los presenta igual que Favoritos o
Pendientes: una cuadrícula de carátulas cuadradas. Un vinilo y un CD son el mismo cuadrado; los distingue una tercera
línea de 11 px, donde además va (cortada) la edición, que es lo que hace especial a una copia. No hay dónde ver una copia
completa: tocar la carátula abre el álbum, y la nota no aparece en la Estantería.

La persona pidió que la sección tenga identidad propia según su contexto y eligió, el 2026-12-14, el mockup **B · La
vitrina** con los lomos de A como segunda vista (`mockups/me-collection-2026-12/b-vitrina.html`).

Este cambio es la **Fase 1 de 3**: los objetos. El plan completo está en `design.md`.

## What Changes

- **La Estantería pasa a ser la Vitrina.** Cada copia se dibuja como el objeto que es, apoyada en una repisa: funda con el
  disco asomado (vinilo), caja con lomo (CD), caja vertical (casete) o funda sola (otro). El vinilo es más grande que el
  CD. La preferencia guardada no cambia de valor.
- **La edición es una pegatina** de papel sobre el objeto, con el primer atributo y "+N"; el formato queda escrito al pie.
- **Ficha de la copia** (nueva): tocar el objeto abre una hoja lateral con el objeto en grande, formato, edición completa,
  nota, fecha de alta y audiencia, más "Editar copia" y "Ver álbum". El título sigue enlazando al álbum.
- **"Revisar edición"**: una copia propia con un atributo que no corresponde a su formato (un CD con "Vinilo de color") lo
  dice al pie y en la ficha.
- **Ancho**: la página propia pasa de `max-w-4xl` a `max-w-6xl`, como Valoraciones, y la colección ajena de `max-w-3xl` a
  `max-w-6xl`.
- **La colección ajena** (`/users/[username]/collection`) hereda la Vitrina y la ficha en modo lectura.
- **Sin cambios** de API, datos ni dependencias. Las pestañas, los filtros, la selección y las otras dos vistas siguen igual.

## Capabilities

### New Capabilities
(ninguna)

### Modified Capabilities
- `physical-collection`: la Estantería se presenta como Vitrina de objetos; ficha de la copia; aviso de edición
  incoherente; ancho de la página; modo lectura con ficha.

## Impact

- **Código** (`src/components/collection/`): nuevos `CollectionObject.tsx` y `CollectionCopySheet.tsx`; `ShelfGrid.tsx`
  (repisa y celdas), `entry-parts.tsx`, `CollectionShelf.tsx` (estado de la ficha), `CollectionModeSwitcher.tsx` (nombre),
  `CollectionPlaceholder.tsx`; las páginas `me/collection` y `users/[username]/collection` (ancho).
- **Estilos**: colores del objeto como tokens en `src/app/globals.css`.
- **Textos**: `messages/{es,en}/collection.json` y `src/i18n/client-messages.json`.
- **Docs**: `docs/05-features/physical-collection.md` y `DESIGN.md` (excepción acotada para los objetos).
