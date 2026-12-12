## Context

Maqueta aprobada el 2026-12-12 (Torneos, Listas con pestañas, Inicio, Mis juegos y menú; escritorio y teléfono). Hoy `getPlayHub` lee los cinco
estantes con tope 12. Las fichas (`/tournaments/[id]`, `/duels/[id]`, `/leagues/[id]`, `/live/[id]`) ya existen, pero `/tournaments`, `/duels`,
`/leagues` y `/live` a secas dan 404. `ArtistTierListCard` y `?page=` de a 24 ya resuelven un listado de tier lists, por artista.

## Goals / Non-Goals

**Goals:** nombres que digan qué hay; todo lo público alcanzable desde su vista; que las tier lists ganen visibilidad al mudarse.

**Non-Goals:** "Mis juegos", cambios en Inicio, mover el resumen del año y las discografías (fases 2 y 3); cambiar reglas de voto, fichas o
imágenes; buscar por texto dentro de los listados.

## Decisions

**D1. Las vistas viven donde ya viven sus fichas.** `/duels`, `/leagues` y `/live` son el índice de `/duels/<id>`, `/leagues/<id>` y `/live/<id>`.
Los cuadros compartidos usan `/tournaments/brackets`, porque `/tournaments` es la portada; no choca con `[id]`, que es un UUID.
*Descartado:* `/tournaments?view=…` (una página que carga todo y peor para enlazar) y mover las fichas bajo `/tournaments/` (rompería enlaces ya
compartidos sin ganar nada).

**D2. Pestañas como enlaces**, con `aria-current`, no como estado del cliente: cada vista se comparte, se abre en otra pestaña y carga solo lo suyo.
La pestaña de cuadros se llama **"Cuadros"**, como en el resto del sitio, para no repetir "Torneos" dentro de "Torneos". Las pestañas se muestran
siempre: con una vista vacía se ve su estado vacío con el acceso para crear. Ocultarlas según el contenido movería la navegación de un día a otro.

**D3. "Torneos" queda marcado en el header en toda la sección**: portada, vistas por tipo, fichas y altas. Hoy solo compara un prefijo.

**D4. Paginación numerada con `?page=`, de a 24, y filtro `?type=`**, el patrón de `/artist/[id]/tier-lists`. Un valor inválido se trata como el
predeterminado. Los listados usan el mismo orden y las mismas reglas de visibilidad que los estantes: se extienden las consultas, no se duplican.
En vivo ordena los que se votan ahora, los por empezar y los terminados; los terminados solo aparecen en su vista.

**D5. Qué se destaca.** En Torneos, el primer torneo en vivo de `listLiveTournaments` que ya empezó; sin él, el duelo del momento ocupa todo el ancho,
y sin ninguno la portada empieza en los estantes. En Tier lists, de las públicas actualizadas en los últimos 30 días, la que ubicó más ítems;
empate, la más reciente; si no hay, no se muestra. No se llama "la más vista": no se miden vistas.

**D6. Crear.** El menú ofrece Cuadro, En vivo, Liga y Enfrentamiento. Enfrentamiento lleva a la búsqueda con su indicación (un duelo parte de uno de sus
lados, ADR 0082). Cuadro, tier list y Top llevan a `/me/cards?nueva=cuadro|tier|top`, que muestra solo ese formulario primero y los demás debajo,
plegados. `desde` (invitación) tiene prioridad. Sin sesión, a entrar. La maqueta muestra un campo de artista en el recuadro de tier lists: aquí se
resuelve con el formulario existente, que ya elige la discografía.

**D7. Fases.**
1. Este cambio: Torneos y la pestaña de tier lists.
2. **Mis juegos:** reemplaza a "Láminas" en el menú; suma ligas, en vivo y enfrentamientos creados (`owner_id` y `created_by` ya existen), lo que quedó
   a medias arriba, y lleva el resumen del año y las discografías a Progreso.
3. **Inicio y cruces:** estante de tier lists de quienes sigues, aviso "ya valoraste casi todo este artista" y, al terminar un cuadro, "ordénalo en una
   tier list".

**D8. `/play` redirige con 308** y conserva el idioma. Los accesos internos se cambian: la redirección es solo para enlaces ya compartidos.

## Risks / Trade-offs

- **"Tournaments" es más largo que "Play"** y la barra ya tuvo desbordes → medir a 1024 px en ambos idiomas, con y sin sesión; es criterio de cierre.
- **Ordenar por votos cuenta en cada consulta** → la página profunda cuesta como la primera, que ya ordena todo. Medido en la BD de scratch
  (2026-12-12) con 5 460 duelos y 109 000 votos: ~270 ms en cualquier página; con 10 000 tier lists, entre 12 y 130 ms. Alcanza para el tamaño
  actual; un contador de votos por duelo queda para cuando crezca, en otro cambio.
- **Las tier lists dejan el hub** → pestaña siempre visible en Listas y accesos desde la página del artista, que no cambian.
- **Entre fases conviven "Láminas" y "Torneos"** → es el nombre actual del menú; no queda ningún enlace roto.

## Migration Plan

Sin migración de datos. Volver atrás es revertir el cambio; un 308 guardado por navegadores en `/play` apuntaría a una página inexistente, así que
una reversión debe dejar `/tournaments` redirigiendo a `/play`.
