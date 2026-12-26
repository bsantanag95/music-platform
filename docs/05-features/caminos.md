# Camino

> **Nombres visibles (`clarify-user-menu-names`, 2026-10-19).** El concepto de dominio, el código,
> la API, las tablas y las claves de mensajes siguen llamándose *Camino* y *Recorrido*, pero la
> interfaz ya no usa esas palabras. Correspondencia:
>
> | Dominio / clave interna | Se muestra (es) | Se muestra (en) |
> |---|---|---|
> | Recorrido de artista (`artist_journey`, `artistJourney.*`) | Discografía · «Completar discografía» · «Tu progreso» | Discography · "Complete discography" · "Your progress" |
> | Camino (`custom_journey`, `camino.*`) | «lista para completar» · «Nueva lista para completar» | "list to complete" · "New list to complete" |
> | Camino propio (pestaña) | Listas para completar (desde `redesign-progress-toolbar`; antes «Mis listas») | Lists to complete |
> | Lista ajena con seguimiento (`tracked`) | Listas que sigo | Lists I follow |
> | Descubrimiento `/caminos` y estante del perfil | Listas para completar | Lists to complete |
> | `/activity` (pública) | Comunidad | Community |
> | `/me/feed` | Actividad (título: «Actividad de quienes sigues») | Activity |
>
> **Un solo destino.** `/me/progress` reúne, como pestañas en `?tab=`, `discographies` (recorridos),
> `lists` (Caminos propios) y `following` (listas ajenas con seguimiento). `/me/artist-journeys` y
> `/me/caminos` redirigen a la pestaña equivalente (`mine` → `lists`, `tracked` → `following`); las
> rutas de detalle no cambian. El descubrimiento público `/caminos` ya no está en la barra general:
> se alcanza desde el módulo «Para completar» del riel de `/lists` (hasta 4, con «Ver todas»; cambio `redesign-lists-page`). El texto de abajo conserva los nombres de
> dominio originales.

**Fase:** 5 (roadmap). **Estado:** ✅ Implementado (cambio `add-camino`). Este documento es la
especificación de producto cerrada; el detalle de implementación vive en el change de OpenSpec y
en `04-api/contracts.md`.

## Motivación

"Recorrido" (`/artist-journeys`) resolvió un solo caso: el progreso de un usuario sobre la
discografía de un artista. El nombre y la ruta quedaron anclados a ese caso — no admiten, sin
ambigüedad, un conjunto de álbumes armado a mano sin relación con un artista único, ni el
progreso de un usuario sobre una lista curada por otra persona. Camino generaliza el mecanismo
de progreso derivado de Recorrido para esos dos casos nuevos, sin tocar Recorrido ni Listas.

## Camino dinámico

- Subtipo de lista (`kind = 'custom_journey'` sobre `user_list`), un solo tipo de entidad fijo:
  `release-group`. A diferencia de Recorrido, un Camino **no** se asocia a ningún artista ni se
  pre-puebla desde una discografía — nace vacío y su contenido es exactamente lo que el
  propietario agregue con el tiempo.
- Campos: título obligatorio (≤100 caracteres), descripción opcional (≤500), audiencia propia
  (`private`/`followers`/`public`) — mismo criterio que Listas.
- Álbumes: agregar y quitar en cualquier momento, de forma idempotente, con orden manual. El alta
  reusa la acción contextual "Añadir a..." ya existente en las páginas de catálogo (extendida con
  una sección de Caminos para objetivos de álbum) — sin buscador de catálogo embebido en el
  detalle (mismo criterio ya cerrado en `rework-list-detail`).
- Progreso: derivado en lectura contra el diario del propietario, nunca persistido — mismo
  mecanismo que Recorrido (`src/services/journeys/progress.ts`), generalizado para no depender de
  un artista. Estados: **completo** (al menos un álbum, todos escuchados) o **en curso**
  (cualquier otro caso, incluida selección vacía). Archivar/desarchivar conserva contenido y
  progreso; el borrado es físico e irreversible.

## Vista de detalle: mismo diseño que Recorrido, propia y trackeada diferenciadas

La gestión propia (`/me/caminos/[id]`) y la lectura trackeada (`/users/[username]/caminos/[id]`)
comparten encabezado y lista de álbumes con la página de gestión de Recorrido — ambos tratan
álbumes: carátula (o disco de reemplazo), badge de estado, barra de progreso con fracción, orden
(fecha de lanzamiento/alfabético) y modo de visualización (Lista/Gráfico). Dos diferencias, ambas
por el mismo motivo — un Camino puede mezclar álbumes de artistas distintos, a diferencia de un
recorrido, siempre del mismo:

- Cada fila muestra el artista acreditado del álbum, no solo el título.
- No hay editor de selección embebido: el alta de álbumes sigue siendo la acción contextual
  "Añadir a..." de cada álbum (ver más arriba); "Quitar" pega directo al servidor en vez de
  acumularse en un borrador.

Registrar y quitar una escucha por álbum, sin salir de la página, funciona en ambos contextos
pero contra diarios distintos: en la gestión propia, contra el diario del propietario (igual que
Recorrido); en la lectura trackeada, contra el diario de **quien trackea**, y solo mientras el
tracking está activo — sin él, la lista es de solo exploración, sin ningún ✓ ni acción de
escucha. Dos personas trackeando el mismo Camino ven marcas de escuchado independientes entre sí,
mismo criterio que el progreso agregado.

## Tracking de progreso sobre una lista ajena

- Cualquier usuario que guardó una lista ajena **de álbumes** (`entityType = 'release-group'`,
  `kind` `standard` o `custom_journey`) puede activar su propio seguimiento de progreso sobre
  ella — eje independiente de "Seguir" (`list_save.tracking`, junto a `following`).
- La decisión es exclusiva de quien trackea: el dueño de la lista original no la autoriza, no
  puede impedirla y no se entera. Activar tracking sobre una lista todavía no guardada crea el
  guardado y el tracking en una sola operación.
- El progreso se deriva igual que en un Camino propio, pero contra el diario de quien trackea, no
  del dueño de la lista — dos personas distintas trackeando la misma lista ven progresos
  distintos.
- Intentar trackear una lista de artistas o de canciones responde `400 VALIDATION_ERROR`.

## Descubribilidad: estante de perfil + Header

Un Camino visible solo por su URL directa era, en la práctica, invisible: `/caminos` (descubrimiento)
exige al menos un trackeo activo para listar una entrada, y un Camino recién creado sin ningún
seguidor todavía no aparece ahí ni en ninguna superficie del perfil (excluido de "Listas" a
propósito). Dos accesos cierran ese hueco:

- **Estante "Caminos" en el perfil** (`/users/[username]`, Nivel 2): mismo tratamiento que el
  estante "Listas" — riel horizontal acotado, tarjeta-puerta "+N" a la página dedicada
  `/users/[username]/caminos` cuando hay más de los que caben, colapsado para un visitante sin
  Caminos visibles y vacío-invitando-a-crear para el propio dueño. Cada tarjeta ofrece la acción
  de tracking, salvo en el propio perfil del dueño (no se puede trackear el propio Camino).
- **Acceso general del Header**: `/caminos` (descubrimiento) se agregó a la barra general de
  navegación, junto a "Listas" — visible con y sin sesión, distinto del acceso a `/me/caminos`
  (gestión propia) que ya vivía en el menú de usuario.

## Superficie `/me/caminos`

Requiere sesión. Dos pestañas — mismo patrón que "Mis listas · Guardadas · Descubrir" en
`/me/lists` (decisión tomada comparando 4 mockups de diseño: mezclar Caminos propios y listas
trackeadas en una sola lista ordenable generaba dos significados distintos de "Estado" y de
acción por fila para el mismo campo):

- **Mis Caminos**: buscador, orden (recientes / alfabético / por estado), filtro por estado y los
  mismos tres modos de visualización que Recorrido (Detallada / Índice / Gráfico, preferencia
  persistida en el navegador) — esta pestaña es homogénea (todo propio, misma acción por entrada),
  así que admite el mecanismo completo de Recorrido sin las asimetrías de una lista mezclada.
- **Trackeados**: buscador (por título o dueño) + orden (recientes / más progreso), sin filtro de
  estado (no hay "archivado" para una lista ajena) ni modo de vista — deliberadamente más liviana,
  mismo criterio que "Guardadas" frente a "Mis listas".

Acceso desde el menú de usuario del Header y el panel de gestión del perfil propio, junto al
acceso ya existente a Recorrido.

### Fase 1 del rediseño de `/me/progress` (`refine-progress-page-phase1`)

Hoy esta superficie es `/me/progress`, con las pestañas Discografías, Mis listas y Listas que sigo.

- **Cabecera y ancho:** título a la izquierda en `max-w-4xl`, como Pendientes, Favoritos, Colección y Listas. Las tres
  pestañas caben en una fila a 375 px.
- **Una sola barra en las tres pestañas:** búsqueda flexible, los selects y el conmutador de modo al final.
- **Filtros en la URL:** la búsqueda, el orden y el estado se guardan en `q`, `sort` y `state`. Se escriben con
  `replaceState`, solo cuando difieren del defecto, y conservan `tab`. Sobreviven a la recarga y a volver desde un
  detalle. Cambiar de pestaña o entrar desde el menú vuelve a los valores por defecto. Listas que sigo no tiene `state`.
- **Sin salto de modo:** hasta leer el modo guardado se ven filas neutras.
- **Eliminar** una discografía o una lista abre un diálogo. Nombra el artista o la lista y dice qué se pierde (la
  selección o los álbumes). También avisa que las escuchas siguen en el diario. Ya no hay confirmación en la fila.
- **Dejar de seguir** dice qué lista deja de seguir y ofrece Deshacer durante 6 s. Deshacer vuelve a activar el
  seguimiento: el guardado nunca se quitó.
- **⋮ de 32 px**, 44 con puntero grueso.
- **La barra de progreso se anuncia por tramos, sin números:** sin empezar, recién empezado, a la mitad, casi terminado
  y completo (§6.4.1).
- **Estados vacíos con un camino para empezar:** Discografías enlaza a la búsqueda de artistas y Listas que sigo al
  descubrimiento de listas para completar.

### Fase 2 del rediseño (`redesign-progress-toolbar`)

- **Cabecera con la acción de la pestaña.** Discografías tiene «+ Completar discografía» y Listas para completar tiene
  «+ Nueva lista para completar». Las dos abren el diálogo de acciones rápidas del Header ya en esa acción, con el mismo
  flujo que «+ Añadir»: la discografía se activa con los discos de estudio y el aviso enlaza a la gestión. En Listas que
  sigo, el lugar del botón lo ocupa «Descubrir listas para completar →».
- **Al cerrar el diálogo tras crear algo,** la página se refresca y el listado toma los datos nuevos sin perder los
  filtros.
- **Se quitaron de Listas para completar** el formulario en línea y la línea «N listas». Los estados vacíos ofrecen la
  misma acción que la cabecera.
- **Pestañas con su total:** Discografías · Listas para completar · Listas que sigo. Lo decidió el usuario el 2026-10-27
  para no repetir «Mis listas» de `/me/lists`.
  - `countProgressTabs` cuenta los tres totales en el servidor, aunque solo se cargue la pestaña activa.
  - La pestaña activa actualiza su total al borrar o al dejar de seguir.
  - Bajo `sm`, la segunda pestaña se abrevia «Para completar».
- **Segmentos de estado con cifras** (Todas · En curso · Completas · Archivadas) en lugar del select «Todo». Un estado
  sin entradas queda deshabilitado. Son cifras de la superficie privada del dueño: no son fracciones ni se muestran a
  otros (§6.4.1).
- **Orden con la etiqueta dentro** y una opción nueva en las tres pestañas, «Más avanzadas» (`sort=progress`): primero
  la mayor parte escuchada de la selección, sin mostrar la proporción.

### Fase 3 del rediseño (`redesign-progress-views`)

- **«Siguiente» en cada fila en curso.** Muestra «Siguiente: Hysteria (1987)», con enlace al álbum: el primer disco sin
  escuchar de la selección.
  - En una discografía es el más antiguo por fecha de publicación. En una lista sigue el orden de su dueño.
  - No dice cuántos faltan (§6.4.1).
- **«Última escucha hace 3 días»** reemplaza a «Actualizado», que no cambiaba al escuchar. Sin escuchas dice «Sin
  escuchas todavía».
  - Los dos datos salen de `progressDetailsByListId`, en dos consultas por pestaña.
  - Viajan como `nextUp` y `lastListenedAt` en los tres listados y en `GET /api/me/caminos`.
- **Secciones por estado** con el segmento «Todas»: En curso, Completas y Archivadas, esta última plegada.
  - El orden «Por estado» se quitó, porque las secciones lo reemplazan.
  - La etiqueta de estado solo aparece en completas y archivadas.
- **Gráfico** muestra la barra discreta bajo la foto o la carátula.
- **Listas que sigo** tiene la misma línea de detalle. «Dejar de seguir» pasa a un menú ⋯ con «Ver lista» y conserva el
  aviso con Deshacer.

## Lectura ajena

Un Camino público es visible para otros usuarios en `/users/[username]/caminos/[caminoId]` — ruta
propia, **no** `/users/[username]/lists/[listId]`: un Camino nunca vive detrás de los endpoints
de `lists` (mismo criterio de exclusión que ya aplica a Recorrido respecto de toda lectura
genérica de `user_list`: Mis listas, Guardadas, Descubrir, conteos de la huella de gusto, el
widget "Retoma una lista" de Inicio, los eventos de feed). La vista de lectura muestra el
progreso propio del dueño (informativo) y ofrece el control de tracking al visitante; con
tracking activo, ver "Vista de detalle" más arriba para el progreso y las marcas de escuchado
propias del visitante.

## Descubrimiento público `/caminos`

Vitrina de Caminos populares — accesible sin sesión —, ordenada por **conteo de trackeo activo**
(no por guardado simple, a diferencia de "Populares" de `/lists`): "N siguiendo su progreso" por
tarjeta, sin posiciones numeradas ni distintivos de "top". Solo se listan listas con al menos un
trackeo activo. Filtros por género y por artista (búsqueda por nombre, no autocompletado con id,
sobre al menos un álbum acreditado). El de género (cambio `add-genre-taxonomy`) es un selector de
**familias** (`?family=`), agrupadas por sonido, escena y otras formas, y también acepta un género por slug (`?genre=`, con subgéneros); coincide si al
menos un álbum de la lista tiene ese género efectivo (con herencia del artista).

## Decisiones cerradas

- El nombre "Camino" se eligió explícitamente para no confundirse con "Recorrido" (se
  descartaron "Ruta", "Trayecto", por sonar demasiado cerca) y por no evocar gamificación (se
  descartó "Maratón").
- Solo álbumes en v1 — canciones y artistas quedan fuera; no hay un evento de "escuchado" tan
  limpio para esos tipos como `listen_entry` por `release_group_id`.
- El dueño de una lista no controla si admite tracking — la decisión es siempre de quien trackea.
- Convertir una Lista existente en Camino (o viceversa) queda fuera de v1: son objetos distintos.
- El progreso de Camino no se integra al feed de actividad (mismo tratamiento que Recorrido).
  **Revisado en `expand-feed-coverage` (2026-10-06):** crear un Camino y completarlo sí generan
  entradas propias en el feed de seguidos (`kind: "camino"`, con audiencia, moderación y
  archivado respetados; el completado se deriva en lectura, sin persistir). El progreso
  parcial, el trackeo de un Camino ajeno (privado de quien trackea) y los Recorridos siguen
  fuera del feed.

## Ideas futuras (backlog, no comprometidas)

- Criterio de coincidencia del filtro de género en `/caminos` (hoy: "al menos un álbum"; una
  variante por umbral de proporción quedó fuera).
- Tope de ítems por Camino dinámico (hoy: sin límite, igual que Listas).
- Autocompletado con id para el filtro de artista en `/caminos` (hoy: búsqueda por nombre).
