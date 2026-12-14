## Context

La página carga una de dos listas según `?tab=`. `CollectionShelf` (Tengo, también la colección ajena con `readOnly`) y
`WantedShelf` (Busco) tienen cada una su buscador, sus filtros en la URL, su aviso de deshacer y sus consultas.
`CollectionTabs` comparte las cifras por contexto. La API de cada lista ya acepta `q`; la de la colección devuelve `counts`
(aplica `q` y edición, ignora el formato) y `total`; la de la búsqueda devuelve `owned` por variante y `total`.

`q` usa `ILIKE` sobre título y artista principal, sin normalizar. El catálogo ya tiene `search_text` (ADR 0031), una columna
generada con `search_key`: minúsculas, sin tildes, con apóstrofos quitados y los demás signos como espacios.

## Goals / Non-Goals

**Goals:**
- Responder "¿ya lo tengo?" en una sola búsqueda, sin afirmar nunca algo falso.
- Ver juntos, y distinguir de un vistazo, lo que se tiene y lo que falta.
- Reducir los controles visibles sin quitar ninguno.

**Non-Goals:**
- Vista Lomos y Lista única (Fase 3); las tres vistas actuales siguen.
- Filtrar lo buscado por formato o edición, o seleccionarlo en lote.
- Una vista pública de la búsqueda: la colección ajena no la muestra ni la insinúa.
- Reordenar lo buscado por prioridad o agregar precio y tienda.

## Decisions

**D1 · Un orquestador, dos consultas.** `CollectionShelf` conserva el texto buscado, el orden y el modo, y en la página
propia monta debajo la sección de búsqueda pasándole `q`, orden y modo. La sección mantiene su consulta, sus mutaciones y su
paginación, pero pierde barra y escritura en la URL: solo el orquestador la escribe. Alternativa descartada: un endpoint que
devuelva ambas listas; mezclaría dos paginaciones y dos reglas de privacidad.

**D2 · La respuesta solo afirma lo que sabe.** Se calcula con los datos ya cargados: los formatos y cantidades salen de
`counts`, y lo buscado de su primera página ("más de 20" si hay otra). Reglas:
- No se muestra mientras alguna consulta está en curso para ese texto (los datos previos en pantalla no cuentan) ni si falló.
- Con un filtro de edición activo `counts` es parcial: sin resultados dice "Ninguna copia coincide con esos filtros" y
  ofrece quitarlos, nunca "No lo tienes". El filtro de formato no afecta a `counts`, así que no interfiere.
- "No lo tienes ni lo estás buscando" ofrece buscar el texto en el catálogo (`/search?type=album&q=…`).
- Es una región `aria-live="polite"` y aparece solo con texto en el buscador.

**D3 · Búsqueda normalizada sin migración.** El texto se normaliza con `search_key` en SQL y se parte en palabras; cada
palabra debe aparecer en `search_text` del álbum o del artista principal. Una condición compartida sirve a las dos listas,
que hoy la duplican. Si la normalización deja el texto vacío ("!!!"), se usa la comparación literal actual, escapando `%` y
`_`. Las listas están acotadas a un usuario, así que no hace falta índice nuevo. Cambia el comportamiento para bien en un caso
(más coincidencias) y en ninguno devuelve menos que hoy, salvo textos que dependían de un signo exacto.

**D4 · Silueta: mismo objeto, otro tratamiento.** `CollectionObject` gana una variante de silueta: mismas formas y
proporciones por formato, borde discontinuo, carátula atenuada y sin disco, pegatina ni color. "Cualquier formato" usa la
funda cuadrada neutra. Va sobre una línea discontinua, no sobre la repisa: lo que falta no ocupa la estantería. El estado
también se dice en texto ("Cualquier formato", "Ya tienes: CD").

**D5 · La silueta abre su ficha.** Igual que una copia: qué se busca, edición, "Ya tienes", nota, fecha y audiencia, con "Lo
conseguí", "Editar" y "Ver álbum". "Lo conseguí" también va visible bajo la silueta. Si la variante no tiene formato, ese
botón abre la ficha con la pregunta "¿En qué formato?", porque los cuatro botones no caben en la celda. Para una variante con
formato sigue bastando un toque, con Deshacer.

**D6 · Un solo aviso de deshacer.** Las dos listas en pantalla podrían mostrar dos avisos en el mismo lugar. El estado sube
al orquestador y uno nuevo reemplaza al anterior (el anterior queda confirmado, como al vencer su plazo).

**D7 · "Busco N" es un acceso, no un filtro.** La fila de formatos sigue siendo un grupo de opciones de una sola elección;
"Busco 6" va al final, separado, como enlace a `#en-tu-busqueda`. Su cifra es el total sin filtros. En un teléfono se desplazan los formatos y
"Busco" queda fijo a la derecha; si la sección está oculta (sin coincidencias), es solo texto. Con las pestañas fuera,
el formato elegido puede usar el ámbar.

**D8 · Orden y filtros compartidos hasta donde aplican.** Lo buscado sigue la búsqueda y el orden alfabético; con los demás
órdenes queda por recencia. Los filtros de formato y edición y la agrupación afectan solo a la vitrina. En modo selección la
sección se oculta: solo se seleccionan copias.

**D9 · Estados vacíos.** Sin copias pero con búsquedas: el vacío de la colección se reduce a una línea sobre "En tu búsqueda".
Sin búsquedas: la sección queda en una línea que explica para qué sirve, sin recuadro. Sin ninguna de las dos: un solo estado
vacío. Con búsqueda activa, una sección sin coincidencias se oculta: lo dice la respuesta.

**D10 · Enlaces viejos.** `?tab=wanted` (historial y marcadores) carga la página, baja a la sección y quita el parámetro de
la URL. Los demás parámetros no cambian de nombre.

**D12 · La URL se escribe con el estado de Next sincronizado.** `writeFiltersToUrl` pasa `null` a `replaceState`: con
`history.state` Next toma la llamada como propia, no actualiza su URL y la repone en la siguiente actualización (se vio volver
`?tab=wanted` tras "Lo conseguí"). La escritura va después del montaje, cuando Next ya instaló su versión.

Tras integrar `main`, la escritura usa `replaceSearchParams` y `afterRouterMount` (`src/lib/router-url.ts`), y los filtros
arrancan de la URL (`useUrlFilters`) con la misma función en la página y en el listado (`readCollectionUrlFilters`).

**D11 · "Filtros" recogidos siempre.** Edición, Agrupar y Orden pasan a estar detrás de "Filtros" en todos los anchos, con la
cuenta de activos y "Limpiar filtros" a la vista. Es el mecanismo que ya usa el móvil. La colección ajena usa la misma barra,
con el texto de buscador actual y sin "Busco".

## Risks / Trade-offs

- [Con una colección grande, la búsqueda queda muy abajo] → "Busco N" siempre visible arriba; "Cargar más" está antes de la
  sección y no se carga solo.
- [Dos consultas por cada texto] → ya existe la espera de 300 ms; cada una lee 20 filas de un usuario. Comprobar que no
  aparezca un aviso de N+1.
- [Orden y agrupación a un clic más en escritorio] → se gana una barra legible; los activos se cuentan en el botón.
- [La respuesta cuenta copias, no álbumes, y una búsqueda por artista da un número alto] → dice "Tienes 5 copias", sin
  afirmar que sean del mismo disco.
- [Carátula atenuada de terceros] → se aplica solo opacidad por CSS, como en la miniatura de una fila desactivada; si la
  revisión de licencias lo objeta, la silueta funciona sin carátula.

## Migration Plan

Sin migración de datos. Se despliega de una vez y se revierte con el commit; los enlaces `?tab=wanted` siguen siendo válidos
en ambos sentidos.

## Open Questions

Ninguna bloqueante.
