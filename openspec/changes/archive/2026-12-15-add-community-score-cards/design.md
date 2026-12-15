## Decisions

**D1 · Datos.** `getAlbumsCommunity(ids)` agrupa por disco y estrellas con `count(detailed_score)` y `sum(detailed_score)` y
devuelve `{ average, score, count }` con el umbral de 5 (la lógica pura, `summarizeRatingsByAlbum`, es la de la
discografía, movida al módulo compartido). La búsqueda (`albumCommunity`) delega en él; Explorar e Inicio lo llaman para los
ids del riel «Mejor valorados», sin tocar `listTopRated` (que ordena por media de estrellas).

**D2 · Preferencia compartida entre instancias.** El formato pasa a un almacén externo (`useSyncExternalStore`) con
escucha de cambios, para que el selector del encabezado actualice a la vez todas las tarjetas de la página. El servidor y
la primera hidratación leen «estrellas» (snapshot de servidor); el valor guardado se aplica después.

**D3 · Dibujo.** En una tarjeta, la cifra sobre la carátula es `★ 4,3` o, en 1–100, la nota con un punto del color de su
nivel (sin «/100»). En las líneas de búsqueda, `★ 4,3 · 128 valoraciones` o `88 · 128 valoraciones` con el mismo punto. El
círculo del encabezado queda para la cabecera y las filas de listados, donde hay espacio.

**D4 · Selector.** Un `CommunityFormatToggle` en el encabezado del riel (`actions`) y en la cabecera de los resultados de
búsqueda de álbumes; solo se muestra si algún disco de la vista tiene nota.
