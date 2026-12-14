## Context

`/me/lists` se rediseñó en tres fases en octubre de 2026 (`refine-me-lists-page-phase1`, `redesign-me-lists-toolbar`,
`redesign-me-lists-views`) y en noviembre recibió el aviso de listas sin tema (`add-list-themes-phase1`). La auditoría
del 2026-12-14 (`mockups/me-lists-2026-12/index.html`) encontró que ese aviso es el problema principal de la página; el
resto son ajustes de la estantería. Solo se listan las listas `kind = 'standard'`: Caminos, recorridos y láminas viven
en Progreso y en Mis juegos.

## Plan por fases

1. **Fase 1 — este cambio (`redesign-me-lists-phase1`)**: contador en lugar del panel, selector de tema por tarjeta y
   filtro por tema.
2. **Fase 2 — estantería (`redesign-me-lists-phase2`)**:
   - Página `max-w-4xl` → `max-w-6xl` y título más grande, como Mis valoraciones y Mis juegos. Cinco columnas desde `lg`.
   - Tarjeta: título y menú ⋯ en la misma fila, bajo la carátula, y una sola línea de datos («4 canciones» y un ícono de
     quién la ve, con nombre accesible).
   - Listas de artistas con fotos cuadradas en `/me/lists`; en el resto del sitio siguen redondas.
   - Sección «Por empezar» al final con las listas vacías en filas compactas. Necesita un orden nuevo y **opcional** en
     `GET /api/me/lists` (vacías al final): la página carga de a veinte, y el mismo listado alimenta los selectores de
     «Añadir a lista», donde una lista recién creada (vacía) no puede bajar al final.
   - Al crear una lista se abre su detalle: si no, la lista nueva quedaría al final de la página, fuera de la vista.
   - El botón «Añadir álbumes» del mockup pasa a ser «Buscar álbumes» (artistas, canciones) y lleva al buscador. El
     detalle de la lista no agrega elementos, se agregan desde el catálogo, y eso no cambia.

## Goals / Non-Goals

**Goals:**
- Que el espacio del aviso no dependa de cuántas listas haya sin tema.
- Reutilizar la API existente, sin cambios de contrato.

**Non-Goals:**
- Los ajustes de la Fase 2 y la selección múltiple.

## Decisions

### D1. Un contador que filtra, no un panel
Bajo la barra, sin filtros activos, se lee «{total} listas · {n} sin tema». El total es la suma de `counts` y `n` es
`unthemedCount`: ambos llegan ya en la respuesta. El botón fija `theme = "none"`. Con ese filtro la línea pasa a «Listas
sin tema · Ver todas». Con cualquier otro filtro la línea no aparece, porque la API no devuelve el total filtrado y la
barra ya ofrece «Limpiar». Sin listas sin tema queda solo el total.
- *Alternativa*: plegar el panel actual. Se descarta porque al abrirlo tendría el mismo tamaño.

### D2. El chip de la tarjeta es el control
`ListThemeMenu` es un botón con el aspecto de `ListThemeChip` (o punteado con «+ Tema») y `aria-haspopup="menu"`. Abre un
`role="menu"` con los diez temas como `menuitemradio`, en dos columnas, con el punto del color de cada uno. El chip visual
mide 26 px; el área de pulsación llega a 44 px con puntero grueso. `ListThemeChip` no cambia: lo usan superficies
públicas que no editan.

Sigue el teclado de `RowMenu`: foco en el tema actual o en el primero, flechas, Escape y clic fuera, y el foco vuelve al
chip. Desde `sm` se posiciona junto al chip y se abre hacia arriba o hacia la izquierda si no entra. Por debajo de `sm`
es una hoja inferior en un portal, con fondo oscurecido y opciones de 48 px.
- *Alternativa*: `Dialog size="bottom"`. En escritorio abriría un diálogo centrado con fondo para una elección de un clic,
  lejos de la tarjeta. Se descarta.
- *Alternativa*: un submenú dentro del ⋯. Oculta el dato que se quiere completar. Se descarta; «Editar datos…» sigue
  permitiendo cambiar tema y «sobre».

### D3. Guardar en el lugar, sin mover tarjetas
Al elegir, se envía `PATCH { theme }` y, al confirmar, se actualiza esa lista en las páginas ya cargadas y se ajusta
`unthemedCount`. Las consultas de listas propias se marcan vencidas **sin** volver a pedirlas: con el filtro «Sin tema»
activo, la tarjeta se queda con su tema nuevo hasta el próximo cambio de filtro o visita. Así no se corre la grilla bajo
el dedo y un toque equivocado se corrige en el mismo chip. Si falla, el chip no cambia y la tarjeta muestra el error
donde ya muestra los de fijar y eliminar. El resultado se anuncia en la región viva de la pestaña.

### D4. Sin «Deshacer»
El mockup lo muestra, pero la API rechaza volver a `theme = null` (`add-list-themes-phase1`: se puede cambiar, no quitar).
Abrir esa regla solo para deshacer permitiría también quitar el tema. Con D3 la corrección está a dos toques.

### D5. Filtro por tema solo en Mis listas
`ListFiltersState` suma `theme` (`""`, un tema o `"none"`), con `?theme=` en la URL, el mismo nombre que usa `/lists`. La
barra muestra el selector solo si recibe las opciones de tema, así que Guardadas y los perfiles ajenos no cambian. Se
ofrecen los diez temas: la API no devuelve cuántas listas hay por tema y no justifica una consulta nueva. «Sin tema (n)»
aparece si `n > 0` o si está activo. La página lee `theme` de la URL con `ListThemeSchema` o `"none"`; un valor inválido
se ignora.

Con el selector de tema, el buscador ocupa su fila en todos los anchos: en los `max-w-4xl` actuales los cuatro controles
no caben en una (quedaba de 133 px a 1440). En un teléfono, tema y orden comparten la segunda fila y los segmentos quedan
debajo. La Fase 2, que ensancha la página, puede volver a juntarlos.

### D6. Estado vacío del filtro «Sin tema»
Si no queda ninguna, dice «Todas tus listas tienen tema» con «Ver todas». El texto genérico de «sin resultados» se leería
como un error.

## Risks / Trade-offs

- [Clasificar doce listas cuesta doce veces dos toques] → es opcional y no bloquea nada. Si hace falta, la selección
  múltiple de la propuesta B se agrega encima sin rehacer esto.
- [«Con un toque» era requisito] → pasa a dos, decisión de la persona al elegir A; el spec lo refleja.
- [El menú queda tapado por otra tarjeta o recortado] → se prueba en la primera y la última columna y en la última fila,
  a 390, 820 y 1440 px.
- [La lista clasificada sigue visible con el filtro activo] → es intencional (D3) y el contador baja igual.

## Migration Plan

Sin migración ni cambios de API. Se revierte con el commit.

## Open Questions

Ninguna para esta fase. Las de la Fase 2 (destino de «Buscar álbumes» y abrir el detalle al crear) están resueltas arriba
con la recomendación y se confirman al planificarla.
