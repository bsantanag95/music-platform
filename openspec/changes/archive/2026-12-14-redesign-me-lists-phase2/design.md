## Context

Segunda y última fase de la propuesta A (`mockups/me-lists-2026-12/a-estanteria.html`), prevista en el diseño de
`redesign-me-lists-phase1`. El listado pide de a veinte y el mismo endpoint alimenta los selectores de «Añadir a lista».

## Goals / Non-Goals

**Goals:**
- Ver más listas de una vez y reconocerlas sin leer tres líneas por tarjeta.
- Que una lista vacía diga cómo llenarla.

**Non-Goals:**
- Agregar elementos desde el detalle de la lista: se agregan desde el catálogo y eso no cambia.
- Selección múltiple, cambios en `/lists`, en los perfiles o en las tarjetas de Guardadas fuera de la grilla y las fotos.

## Decisions

### D1. Orden «vacías al final» opcional en la API
`emptyLast=true` en `GET /api/me/lists` (y `emptyLast` en `listMyLists`). El orden queda: fijadas como hasta ahora, luego
las no fijadas con elementos y al final las vacías, cada grupo según `sort`. Se ordena en SQL con un `exists` sobre
`user_list_item` (usa el índice único por `list_id, position`), así la paginación es correcta. Otro valor que no sea
`true` o `false` responde `400`, como los demás parámetros. Lo piden la página y «Mis listas»; los selectores no, porque
ahí una lista recién creada (vacía) no puede bajar al final.
- *Alternativa*: reordenar en el cliente. Con más de veinte listas las vacías aparecerían repartidas y saltarían al pulsar
  «Cargar más». Se descarta.

### D2. «Por empezar»
Sección al final de Mis listas con las listas no fijadas de `itemCount = 0`, en filas de dos columnas desde `lg` y una
debajo. Cada fila: título (enlace al detalle), chip de tema, «Buscar álbumes|artistas|canciones» y menú ⋯. El error o
«Guardando…» de la fila va bajo su título. Una vacía **fijada** sigue en «Fijadas» con el recuadro punteado, igual que las
vacías de Guardadas. Cuando hay sección «Por empezar» y ninguna fijada, la grilla no lleva encabezado; con fijadas,
conserva «Todas». Con búsqueda o filtros se separa igual.

El enlace va a `/search?type=album|artist|song`, que abre el buscador con el tipo elegido.

### D3. Tarjeta propia
`ListCard` con `layout="shelf"` recibe una opción para poner la acción junto al título en vez de sobre la carátula; solo
la usa Mis listas. La línea de datos es la cantidad con su sustantivo (mensajes plurales por tipo) y un ícono de
audiencia (candado, personas, globo) con `aria-label` y `title` «Privado», «Seguidores», «Público». La palabra del tipo
desaparece: la dice el sustantivo. Debajo, el chip de tema, y debajo los avisos.

### D4. Fotos cuadradas solo en `/me/lists`
`ListCoverMosaic` suma una prop para no redondear las fotos de artistas; `ListCard` la pasa en Mis listas y Guardadas. El
valor por defecto no cambia, así que las superficies públicas quedan igual.

### D5. Ancho, columnas y barra
`max-w-6xl`, título `text-3xl sm:text-4xl` como Mis juegos. `ListsGrid` suma una variante propia (2 columnas, 3 desde
`sm`, 5 desde `lg`) en vez de tocar `shelf`, que usa `/lists`. El buscador deja de forzar su fila desde `xl`, donde los
controles caben en una (medido: 389 px a 1280; a 1024 y 820 ocupa su fila).

### D6. Crear abre el detalle
El diálogo de `ListsSection` navega a `/me/lists/{id}` al crear (también con `?new=1` y desde Guardadas) e invalida el
listado. `?new=1` se consume con `router.replace`: con `history.replaceState`, volver atrás desde la lista creada reabría
el diálogo. Los otros usos de `ListForm` («Añadir a lista» en el catálogo) no cambian. El detalle vacío del dueño suma el
mismo enlace al buscador que D2, para que llegar a él no sea un callejón sin salida.
- *Alternativa*: quedarse en la página y resaltar la lista nueva. Con D1 queda al final, fuera de la vista. Se descarta.

## Risks / Trade-offs

- [Con más de veinte listas con contenido, «Por empezar» solo aparece al cargar más] → es el final de la lista, y una
  lista nueva se abre al crearla.
- [Se pierde la palabra «Pública» a la vista] → queda como nombre accesible y `title` del ícono, y en «Editar datos…».
- [Al volver del catálogo, una lista deja «Por empezar» y cambia de lugar] → es lo esperado.
- [Cinco columnas con pocas listas dejan huecos a la derecha] → igual que hoy con cuatro.

## Migration Plan

Sin migración. El parámetro es aditivo. Se revierte con el commit.

## Open Questions

Ninguna. Se toman las dos recomendaciones de la fase 1 (buscador como destino y abrir el detalle al crear).
