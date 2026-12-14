## Context

`CollectionShelf` pinta las copias con uno de tres componentes según el modo guardado en `localStorage` (`shelf`, `detailed`,
`index`). El servidor no conoce el modo: siembra la primera página (20 copias) con los filtros de la URL. La API acepta
`sort`, `group` y páginas de hasta 50, y devuelve `counts` por formato sin paginar.

Para el tono del perfil ya existe un cálculo de color a partir de una carátula (`src/services/profiles/tone.ts`, con `sharp`),
pero busca un acento claro sobre fondo oscuro y descarta negros, blancos y grises. `cover_thumb_url` se escribe desde cinco
lugares (resolución, detalle del álbum, espejo, revalidación y retiro).

## Goals / Non-Goals

**Goals:**
- Recorrer una colección de cientos de copias en pocas pantallas, reconociendo cada disco por título y color.
- Que cada vista sirva para algo distinto.
- Que ningún lomo muestre un color de una carátula que ya no es la del álbum, o que fue retirada.

**Non-Goals:**
- Orden alfabético por apellido ("Del Rey, Lana"): se ordena por el nombre mostrado, como hoy.
- Reordenar a mano, estanterías propias o un mueble dibujado (dirección A).
- Encabezados de la Lista que ordenen al tocarlos: el orden sigue en "Filtros".
- Usar el color en otras páginas o cambiar el tono del perfil.

## Decisions

**D1 · Tres vistas: `shelf`, `spines`, `list`.** Las preferencias guardadas `detailed` e `index` se leen como `list`; cualquier
otro valor, como `shelf`. La clave de `localStorage` no cambia, así que tampoco la tabla de `/cookies`.

**D2 · Lomos tiene su propio orden.** Siempre formato (vinilo, CD, casete, otro) y, dentro, artista, año y título: un estante
ordenado por fecha de alta no ayuda a encontrar nada. El modo pasa a formar parte de la consulta: en Lomos se pide
`group=format&sort=artist` con páginas de 50 (el máximo actual) sin tocar los filtros elegidos, que vuelven al cambiar de
vista. "Agrupar" y "Orden" se ocultan de "Filtros" y no cuentan en su cifra; en su lugar, una línea dice "Lomos ordena por
formato y artista". La URL conserva los filtros elegidos, no los de Lomos. El buscador, el formato y la edición funcionan
igual. Alternativa descartada: ordenar en el cliente, que con páginas solo ordenaría lo cargado.

**D3 · Cambiar a Lomos no muestra un orden falso.** La página llega sembrada con el orden elegido; en Lomos hay que pedir otra
consulta. Mientras llega se ve el marcador neutro, no los datos anteriores mal agrupados (`placeholderData` solo conserva
datos del mismo tipo de consulta). Si el orden elegido ya coincide, se usa la primera página sembrada.

**D4 · Orden `artist` con desempate por año y título.** Hoy desempata por id, es decir, al azar para la persona. Pasa a
`lower(artista)`, fecha de publicación, `lower(título)`, id; sin fecha va al final. Es estable entre páginas. Afecta a todas
las vistas que ordenan por artista. Al agrupar por artista sin elegir orden se mantiene la recencia dentro de cada uno.

**D5 · El lomo.** Es un botón con el alto y el grosor de su formato, sobre la misma repisa de la Vitrina, en filas que se
parten según el ancho. El título va en vertical, seguido del artista, en una línea que se corta con puntos suspensivos; el
nombre accesible lleva título, artista, año y formato completos. `writing-mode: vertical-rl` con orientación `mixed`: el texto
latino se gira y el japonés o coreano queda de pie, como en un lomo real.

| Formato | Alto | Grosor | Rasgo |
|---|---|---|---|
| Vinilo | 240 px | 32 px | funda lisa |
| CD | 180 px | 30 px | borde superior de la caja |
| Casete | 152 px | 34 px | franja superior |
| Otro | 200 px | 32 px | funda lisa |

Con puntero grueso el grosor sube a 44 px: son objetivos pegados entre sí. Al pasar el mouse o con foco el lomo se levanta unos
píxeles, salvo con movimiento reducido. Encabezado por formato con el total del servidor (`counts`), no con lo cargado. Una
copia privada lleva un candado, solo para su dueño. La edición y "Revisar edición" quedan en la ficha.

**D6 · El color es el de la carátula, no un acento.** Se toma el color que más superficie ocupa en la miniatura, incluidos
negros, blancos y grises: un disco de tapa negra tiene lomo negro. No se reutiliza `toneFromPixels`, que los descarta y aclara
el resto; sí la lectura de píxeles y las funciones de contraste, que pasan a un módulo común.

- Se guarda el color ya ajustado para que el texto, tinta o papel según cuál contraste más, llegue a 4,5:1. Hay una franja
  media de luminosidad en la que ninguno de los dos llega (el peor caso ronda 4:1): ahí se mueve la luminosidad lo justo.
- Un filo claro separa los lomos entre sí y del fondo, porque un lomo negro sobre la tinta no se vería.
- Sin color, el lomo usa la superficie neutra del sistema.

**D7 · El color guarda su origen.** Dos columnas en `release_group`: `cover_color` (hex, con `CHECK`) y `cover_color_source`, la
URL de la carátula de la que salió. El color solo vale si el origen es igual a `cover_thumb_url`. Así, cuando la carátula
cambia por cualquiera de sus cinco caminos, el color viejo deja de mostrarse y se recalcula, sin tener que acordarse de
borrarlo en cada uno.

- Origen al día y color nulo significa "se intentó y no se pudo leer": no se reintenta.
- Un fallo de red no guarda nada: se reintenta en otra visita.
- La escritura exige que `cover_thumb_url` siga siendo la URL leída, para no pisar un cambio simultáneo.
- El retiro a pedido limpia además las dos columnas.

Alternativa descartada: una marca de fecha; obligaría a tocar los cinco escritores y un olvido mostraría un color ajeno.

**D8 · Cuándo se calcula.** Al listar una colección, propia o ajena, se programan en segundo plano (`scheduleBackground`) los
álbumes de esa página con carátula y sin color al día, en serie. El espejo, que ya tiene los bytes, lo calcula al guardar. La
petición nunca espera. La primera visita puede mostrar lomos neutros, y aparecen con color en la siguiente; el script
`backfill-cover-color.ts` lo evita para las colecciones que ya existen (solo álbumes en alguna colección, con `--dry-run`).
Alternativa descartada: calcularlo en el navegador con `canvas`; exige CORS en la fuente y repite el trabajo en cada visita.

**D9 · Una Lista.** Una tabla por sección: miniatura y álbum (con año, y la nota debajo), artista, formato, edición, fecha de
alta y acciones. Bajo `md`, artista, formato y edición pasan bajo el título. Se conserva lo mejor de cada una: la nota y la
audiencia de Lista detallada, las columnas del Índice. Se pierde el número de posición, que cambiaba con cada orden y no
identificaba nada.

**D10 · Acciones.** En Lomos el menú `⋯` vive en la ficha, que lo gana en todas las vistas. En modo selección tocar un lomo lo
marca: la marca se ve en el propio lomo y el botón comunica su estado (`aria-pressed`). Si falla quitar una copia desde Lomos,
el aviso sale bajo las repisas con el nombre del álbum, porque en el lomo no cabe.

**D11 · Lo buscado.** En Lomos se ve como en Vitrina (siluetas, con "Lo conseguí" a la vista) y en Lista, como filas. Huecos
entre los lomos serían más fieles al mueble, pero esconderían la acción y mezclarían dos paginaciones.

## Risks / Trade-offs

- [Colores poco vistosos: muchas tapas son negras] → es fiel a una estantería real; se revisa con la colección del usuario
  antes de cerrar la tarea y se ajusta el cálculo, no el diseño.
- [Lomos neutros en la primera visita] → script previo; el espejo cubre los álbumes nuevos.
- [Texto vertical difícil de leer] → por eso Vitrina sigue siendo la vista por defecto, y la ficha está a un toque.
- [50 botones seguidos con el teclado] → cada repisa tiene su encabezado y hay un solo control por copia (la Vitrina tiene
  tres).
- [Trabajo extra en segundo plano] → máximo 50 miniaturas de 250 px por visita, una vez por carátula, y se descarta bajo carga.

## Migration Plan

1. Migración con el número libre siguiente al implementar (hoy sería `0118`): dos columnas que admiten nulos, sin reescribir
   la tabla ni índices nuevos.
2. Aplicarla primero en la BD de scratch; en la real, solo con el visto bueno del usuario y **antes** de publicar el código.
3. `backfill-cover-color.ts --dry-run` y luego sin él.
4. Vuelta atrás: revertir el código; las columnas pueden quedar sin uso.

## Open Questions

- ¿Seguir con "Cargar más" cada 50 lomos o cargar al llegar al final? Se empieza con el botón, como en las otras vistas.
