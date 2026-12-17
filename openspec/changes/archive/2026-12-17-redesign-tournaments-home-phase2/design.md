## Context

Cada formato vive en su tabla (`duel`, `tournament`, `live_tournament`, `league`) y tiene su propio listado con orden, filtro por tipo y páginas de
24. Nada los une. La búsqueda sin tildes ya existe en el catálogo (`search_key`, columna `search_text` con índice de trigramas en `artist`,
`release_group` y `recording`). El género se conoce por artista (`artist_genre_seed`) y por disco (`release_group_effective_genre`), agrupado en
20 familias; una canción no tiene género propio.

La base real hoy no tiene ningún torneo y la de scratch tiene dos. La lista tiene que verse bien vacía, con dos y con cientos.

## Goals / Non-Goals

**Goals:** encontrar un torneo por nombre, género o cierre; una sola lista para los cuatro formatos; que cada búsqueda se pueda compartir.

**Non-Goals:** búsqueda aproximada con errores de tipeo; recomendaciones; actualización en tiempo real.

## Decisions

**D1 · Una consulta que une los cuatro formatos, en el momento.** Cada parte aporta lo mismo: formato, id, qué compite, estado, inicio, cierre,
actividad, total y creación. Sobre esa unión se filtra, ordena, pagina y cuenta por formato. Después se completan solo las 24 filas de la página,
con una consulta por tipo de participante. Alternativa descartada: una tabla resumen mantenida con triggers; con el volumen actual agrega
sincronización sin beneficio. Es la salida prevista si la medición falla (D9).

**D2 · Los filtros viven en la dirección:** `q`, `type`, `state`, `genre`, `sort` y `page`, con los valores por defecto omitidos y los inválidos
ignorados. Es un formulario `GET`, así que funciona sin JavaScript; con él, la búsqueda espera 300 ms y los demás se aplican al elegirlos,
reemplazando la entrada del historial. Cambiar un filtro vuelve a la página 1. Se usan páginas numeradas, como en el resto del sitio, y no el
«Ver más» del mockup, porque se comparten y permiten volver atrás.

**D3 · Las pestañas siguen siendo las cinco páginas.** Sus enlaces llevan los filtros puestos y su número los cuenta. El número forma parte del
nombre accesible («Ligas, 8»).

**D4 · Estado.** Un enfrentamiento o un cuadro siempre está abierto. En vivo y las ligas pueden estar próximos, abiertos o terminados, según su
calendario, no según si ya corrió el cierre. Por defecto se ven los abiertos. Si no hay resultados pero sí los hay en otro estado, la lista
vacía lo dice y enlaza: así no se pierde el torneo que empieza mañana.

**D5 · Orden.** Por defecto, por fecha: primero lo que cierra antes y luego lo que no cierra, por actividad. En la lista abierta se separan con
«Con fecha de cierre» y «Sin fecha de cierre». El nombre cambia con el estado: «Cierra antes», «Empieza antes» o «Terminó hace menos». El cierre es
el de la ronda o la jornada en curso, que es lo que la persona alcanza a votar, no el final de todo el torneo. «Más activos» conserva la regla
de hoy: votos o jugadas de los últimos 7 días y después el total. Reemplaza al «Más votados» del mockup porque un total de siempre dejaría fijos a
los primeros. «Más nuevos» va por creación.

**D6 · Género deducido.** Un torneo pertenece a una familia si al menos la mitad de sus participantes la tiene. De un artista cuentan sus 3
primeros géneros; de un disco, los 3 primeros efectivos; de una canción, los de su artista principal. Puede pertenecer a varias o a ninguna. Se
ofrecen solo las familias con resultados en los demás filtros, en el orden del producto, y la fila se omite si hay menos de dos. Pedirle el
género a quien crea el torneo sumaría un paso y no cubriría los existentes.

**D7 · Búsqueda.** Sin tildes ni mayúsculas, desde 2 caracteres y hasta 100. Cada palabra tiene que aparecer en el título visible o en el nombre
de algún participante o de su artista. El título de un cuadro solo cuenta si su cuadro original es público: buscar no puede revelar un título que
la página no muestra.

**D8 · Lo destacado y la lista.** Sin filtros, la portada no repite abajo lo que muestra arriba; si no queda nada más, la lista se omite. Con algún
filtro, la lista incluye todo, porque quien busca espera encontrarlo. Los números de las pestañas cuentan siempre todo. Filtrar vuelve a pedir
la página, así que la tanda de duelos guarda los suyos al montarse y no cambia de duelo mientras se filtra o se vota.

**D9 · Rendimiento.** Se mide en scratch con 2.000 torneos sembrados. Criterio: la consulta de la lista, con búsqueda y género a la vez, en menos
de 150 ms, y un número de consultas que no crece con las filas. Si falla, primero índices y, si no alcanza, se guardan las familias de cada
torneo en una tabla, con un ADR.

**D10 · Filtros solo cuando sirven.** Con 12 torneos o menos en total y sin filtros en la dirección, se ve la lista sin barra. Hoy sería casi todo
controles para dos filas.

**D11 · Filas.** Dos columnas en escritorio y una en el teléfono. La fila entera es un enlace, con la acción escrita como texto: Votar, Votado,
Jugar o Ver. Las miniaturas son los dos primeros participantes. Un terminado dice quién ganó. Los créditos de las fotos van en un solo
desplegable al final, con el componente de la fase 1. Las imágenes cargan al acercarse.

### Resultado de la medición (2026-12-17)

Con 2.012 torneos en scratch: medianas de 49 a 105 ms por página (92–94 con búsqueda y género a la vez) y 7 consultas fijas. Cumple sin índices ni migración. Deducir
las familias de todos los torneos cuesta unos 100 ms, así que se guardan 10 minutos en memoria del proceso (`createTtlCache`) en vez de en una tabla; los conteos se
hacen en la aplicación. Costo aceptado: un torneo nuevo puede tardar 10 minutos en aparecer al filtrar por género. La fila sin votos no dice «Sin votos».

## Risks / Trade-offs

- [`/live` deja de mostrar próximos y terminados al abrir] → estado a la vista, y el vacío enlaza a donde hay.
- [El género puede sorprender, o faltar si Wikidata no lo tiene] → solo filtra; nunca se muestra como dato del torneo.
- [Votar cambia la tanda y por eso qué se omite abajo al pasar de página] → aceptado: a lo sumo una fila cambia de página.
- [Una lista que mezcla votos y jugadas] → la fila dice cuál de los dos es.

## Migration Plan

Sin migración prevista. Volver atrás es revertir el código: las direcciones viejas siguen siendo válidas en los dos sentidos.
