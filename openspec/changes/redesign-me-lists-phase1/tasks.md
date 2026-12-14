## 1. Filtro por tema

- [x] 1.1 `use-list-filters.ts`: agregar `theme` (`ListTheme | "none" | ""`) al estado, a los parámetros de API, a `isFiltered`, a `clear` y a la URL (`?theme=`); sin efecto para quien no lo usa (Guardadas, perfiles)
- [x] 1.2 `src/app/[locale]/me/lists/page.tsx`: leer `theme` de la URL (un tema o `none`, lo inválido se ignora) y pedir con él la página inicial, solo en Mis listas
- [x] 1.3 `ListsToolbar.tsx`: selector de tema opcional con «Todos los temas», los diez temas y «Sin tema (n)» si `n > 0` o está activo; buscador en su fila; en pantallas angostas, tema y orden juntos y segmentos debajo
- [x] 1.4 Tests: ida y vuelta con la URL, valor inválido, «Limpiar» lo quita, la barra sin opciones de tema no muestra el selector

## 2. Selector de tema en la tarjeta

- [x] 2.1 Crear `src/components/lists/ListThemeMenu.tsx`: chip pulsable o «+ Tema», `role="menu"` con diez `menuitemradio` en dos columnas, teclado y foco como `RowMenu`, nombre accesible con el título de la lista
- [x] 2.2 Posición desde `sm` junto al chip, con apertura hacia arriba o hacia la izquierda si no entra; por debajo de `sm`, hoja inferior en portal con fondo y opciones de 48 px
- [x] 2.3 Tests de `ListThemeMenu`: abre con el tema actual marcado y enfocado, flechas, Escape devuelve el foco, elegir avisa y cierra, elegir el mismo tema no guarda
- [x] 2.4 `ListCard.tsx` (estantería): lugar para el chip debajo de los datos, sin mover las tarjetas de Guardadas

## 3. Mis listas

- [x] 3.1 `MyListsTab.tsx`: línea «{total} listas · {n} sin tema» (D1), con su versión «Listas sin tema · Ver todas» y el estado vacío de D6
- [x] 3.2 Guardar el tema con `updateList(id, { theme })`, actualizar las páginas en caché y `unthemedCount`, y marcar vencidas las demás consultas sin volver a pedirlas (D3); error en la tarjeta y anuncio en la región viva
- [x] 3.3 Borrar `UnthemedListsNotice.tsx`, su test y los textos `unthemedTitle`, `unthemedDescription` y `unthemedSeeAll`; quitar la variante `chips` de `ListThemePicker` solo si ya nadie la usa
- [x] 3.4 Textos nuevos en `messages/{es,en}/lists.json` y `pnpm run i18n:client-messages`
- [x] 3.5 Tests de `MyListsTab`: sin panel, el contador filtra, la tarjeta clasificada no desaparece, el contador baja, un fallo deja el chip como estaba

## 4. Documentación

- [x] 4.1 `docs/05-features/lists-and-favorites.md`: clasificación desde la tarjeta, contador y filtro por tema en `/me/lists`
- [x] 4.2 `docs/04-api/contracts.md`: `unthemedCount` ya no se describe como «aviso de clasificación»

## 5. Verificación

- [x] 5.1 Recorrido con sesión a 390, 820 y 1440 px sobre una cuenta con doce listas sin tema: primera lista visible sin desplazar, menú en la primera y última columna y en la última fila, teclado y foco
- [x] 5.2 `pnpm run verify` sobre el árbol final y `pnpm run build`
