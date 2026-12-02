## 1. Hoja

- [x] 1.1 `AdvancedFiltersPanel`: clases de hoja por debajo de `lg` (cerrada `max-lg:hidden`; abierta o `:target`, fija
      abajo con hasta `85dvh`, bordes superiores redondeados y `z-50`), y `role="dialog"`, `aria-modal` y
      `aria-labelledby` solo mientras está abierta por debajo de `lg`. Fondo hermano que cierra al pulsarlo (design D1 y
      D2).
- [x] 1.2 Proveedor: Tab atrapado (lista `FOCUSABLE` de `Dialog`), Escape, `overflow: hidden` en `body` y foco de vuelta al
      botón al cerrar; cierre al pasar a `lg` con `matchMedia` (design D5).
- [x] 1.3 `searchKey` nuevo cierra la hoja; las sugerencias (`openAdvancedSearchForm(field)`) la abren con el foco en el
      campo.

## 2. Barra y cabecera

- [x] 2.1 `FiltersButton` (reemplaza `EditSearchButton`): `<a href="#advanced-search-filters">` con
      `aria-haspopup="dialog"` y `aria-expanded`, ícono, «Filtros» o «Filtros · N» (N de la URL sin el campo principal) y
      `lg:hidden`; con JavaScript, `preventDefault` y estado.
- [x] 2.2 `page.tsx`: la barra se muestra también sin búsqueda (solo «Filtros» por debajo de `lg`; nada desde `lg`).
- [x] 2.3 Cabecera de la hoja dentro del `<form>`: título «Filtros» con `id` y cerrar (`<a href="#">` con `preventDefault`),
      `lg:hidden`. Contenedor de secciones con desplazamiento propio también por debajo de `lg`; pie al final, no `sticky`
      (design D4).

## 3. Atajos de década

- [x] 3.1 `range()` recibe `decades` para `begin` y `year`: fila de pastillas de 32 px con `aria-pressed` y etiqueta
      «Década de 1980», solo tras hidratar.
- [x] 3.2 Pulsar llena desde y hasta y dispara `input`; pulsar la marcada los vacía; la marca sigue al rango escrito
      (design D6).

## 4. Textos, tests y documentación

- [x] 4.1 `messages/{es,en}/catalog.json`: `filtersButton` (con cifra), `filtersTitle`, `closeFilters`, `decade`; quitar
      `editSearch` y `hideForm` si ya no se usan. Correr `pnpm run i18n:client-messages`.
- [x] 4.2 Tests:
      - Disclosure: abrir, Escape, fondo, foco atrapado, foco de vuelta y `hash` sin cambios con JavaScript.
      - Formulario: atajos (llenar, marca desde la URL, vaciar, rango que no es década, recuento).
      - Página o barra: «Filtros · N» sin el campo principal.
- [x] 4.3 `docs/05-features/catalog-browsing.md`: hoja, «Filtros · N», atajos; el rediseño queda completo.
- [x] 4.4 `pnpm run verify` y `pnpm run build`.
- [x] 4.5 Navegador:
      - A 390 y 820 px: abrir, aplicar, Escape, fondo, sugerencia de la búsqueda amplia y teclado.
      - Sin JavaScript a 390 px: abrir la hoja con `:target` y aplicar.
      - A 1440 px: sin cambios.
      - Paso de 820 a 1280 px con la hoja abierta.
