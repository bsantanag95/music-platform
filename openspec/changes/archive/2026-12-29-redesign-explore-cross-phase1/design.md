## Context

La portada de `/explore` compone ocho secciones en `page.tsx` con `getExplorePage()`. Géneros es un muro de retratos por sonido y un bloque de
escenas (`GenreFamilies`); Décadas, una línea de tiempo (`DecadeTimeline`). Los listados aplican un corte por vez, con prioridad década >
familia > género; la década ya admite año y género, y `listAlbumsFiltered` ya acepta una condición de familia junto a una década. Explorar no
expone ninguna API.

La persona responsable eligió la maqueta **B · Cruce** el 2026-12-29 (`mockups/explore-reorder-2026-12/b-cruce.html`).

### Lo que dicen los datos

Medido en la base local, en solo lectura, con las reglas de D1 (15 sonidos × 8 décadas = 120 cruces):

| Cruces con | Cantidad |
| --- | --- |
| Cinco discos o más | 61 |
| Tres discos o más | 72 |
| Algún disco | 94 |

Las maquetas decían que 100 cruces tenían 12 discos o más. Esa cifra contaba cualquier tipo de lanzamiento, sin exigir carátula ni limitar por artista:
**la cobertura útil es menor**. Rock y Pop llegan a tres discos en siete de las ocho décadas; Metal, en seis. Reggae, Experimental y Ambient no
llegan casi en ninguna. El diseño tiene que resolver bien los cruces sin discos suficientes (D3). El catálogo crece con el uso, así que la cobertura
mejora sola.

## Plan en tres fases

| Fase | Cambio | Alcance |
| --- | --- | --- |
| 1 | `redesign-explore-cross-phase1` (este) | El cruce, «Sorpréndeme», el listado de familia y década, y el catálogo antes que los rankings. |
| 2 | `redesign-explore-cross-phase2` | **Sin repeticiones.** Popular y Mejor valorados en una sección con cuatro pestañas (Álbumes, Artistas, Canciones, Mejor valorados) y un disco por artista; Colecciones de la portada sin novedades, rankings ni premios (siguen en su página); Lanzamientos con cuatro filas por columna y sin «Publicado»; Premios y Salones en una sección. Textos: el sello «Más valorados» de la colección popular, «este mes» por «los últimos 30 días» y el título de la pestaña. La navegación queda en seis entradas. |
| 3 | `redesign-explore-cross-phase3` | **Destinos.** Página «Todos los géneros, de la A a la Z» enlazada desde el cruce, y cabecera propia para la vista de familia, como la de década. |

Cada fase se archiva, se fusiona y se publica antes de abrir la siguiente. Las fases 2 y 3 no dependen entre sí.

## Goals / Non-Goals

**Goals:** ver discos de un género y una época en la primera pantalla; que cualquier cruce se pueda compartir; que funcione sin JavaScript; que la
visita a la portada no pague consultas nuevas en cada petición.

**Non-Goals:** los de la propuesta. Tampoco un mapa de calor ni cifras por cruce.

## Decisions

### D1. Qué discos entran en un cruce

Discos de estudio ya publicados, con carátula no retirada, del año correspondiente, cuya familia de sonido esté entre sus **tres primeros géneros
efectivos**. Se muestran hasta cinco (`CROSS_SIZE`), con el primer disco de cada artista antes que el segundo y nunca más de dos por artista. Dentro de
eso manda `albumSignalOrder()`, la señal de las colecciones: valoración, premio, calendario e id.

El corte en tres géneros evita que un género secundario ponga un disco donde sorprende: «A Night at the Opera», de Queen, tiene ópera en séptimo
lugar y sin el corte aparece en Clásica. No cuesta cobertura: 94 cruces con algún disco frente a 96 sin él. El listado completo sigue usando todos los
géneros efectivos, como hoy, así que siempre contiene los discos del cruce.

*Alternativa descartada:* un disco por artista estricto. Baja de 61 a 48 los cruces llenos.

### D2. Una matriz en memoria, no una consulta por cruce

Una sola consulta con ventanas calcula todos los cruces, incluida la fila «Todas» de cada sonido, y se guarda con `createTtlCache` seis horas, como
`decade-covers.ts`. La consulta de prueba, sin la señal completa, tardó unos 0,3 s. **Medida con la señal en scratch (2026-12-29):** ~0,6 s, y de 1,1 a 1,6 s la primera vez, con la conexión y las
páginas frías; servir un cruce, ~4 ms. De 120 cruces, 72 se ofrecen y 61 están llenos. Un error no se guarda: la portada omite el cruce y el resto sigue.

*Alternativas descartadas:* una consulta por cambio, porque recorre la vista de géneros cada vez; una tabla materializada, que exige migración y
refresco para algo que cabe en memoria.

Las portadas retiradas (`cover_blocked_at`) pueden tardar hasta seis horas en salir de la matriz. Para no empeorar lo que ya pasa, los discos
elegidos se leen de la base al servir el cruce (una consulta por ids) y los retirados se descartan.

### D3. Cruces sin discos suficientes

- Un cruce **se ofrece** con tres discos o más (`MIN_ALBUMS_PER_CROSS`). Por debajo, su década aparece apagada y no es un enlace.
- «Todas» se ofrece siempre que el sonido tenga álbumes, aunque muestre menos de tres.
- Al cambiar de sonido se conserva la década si ese cruce se ofrece; si no, se pasa a «Todas».
- Un sonido sin álbumes no aparece.
- El enlace «Ver todos los discos de…» está siempre: el listado puede tener más de lo que enseña el cruce.

### D4. La dirección manda

`?cruce=<familia>-<década>` o `?cruce=<familia>`; se separa por el último guion solo si lo que sigue es una década válida (`hip-hop-1990`). Los
selectores son enlaces reales a esa dirección con el ancla `#generos`, sin precarga (`prefetch={false}`): son más de veinte. Con JavaScript, el componente intercepta el clic, pide el cruce y usa
`history.replaceState`: volver desde un disco conserva lo elegido y el botón Atrás no recorre cada prueba. Un valor inválido, o un cruce que no se
ofrece, cae al del día. `cruce` se ignora si la URL trae un listado (`decada`, `familia`, `genero`, `proximos`, `novedades`). La URL canónica de
la portada no lleva `cruce`.

### D5. Con qué cruce abre

Sin parámetro, uno de los cruces llenos (cinco discos), elegido por la fecha UTC: el mismo para todas las personas durante el día y distinto al
siguiente. Así la portada cambia sin ser personal ni aleatoria en cada visita. Si no hay ninguno lleno, el primero que se ofrezca.

### D6. «Sorpréndeme»

Elige al azar entre los cruces llenos, sin repetir el actual, y mueve los selectores hasta lo elegido. Es un enlace a otro cruce concreto que el servidor
eligió al azar al pintar la página: sin JavaScript lleva a un cruce distinto y compartible, cosa que un `?cruce=azar` no garantiza. No usa la actividad de nadie. Con menos de dos cruces llenos no se muestra.

### D7. API mínima

`GET /api/explore/cross?sound=<familia>&decade=<década>` devuelve hasta cinco discos; `decade` ausente es «Todas». Es pública, con esquema zod y
`apiFetch`, y registra la primera API de Explorar en `contracts.md`. La portada recibe del servidor el cruce inicial y qué cruces se ofrecen y cuáles
están llenos. El cliente recuerda los que ya pidió.

*Alternativas descartadas:* enviar toda la matriz con la página, unos cientos de discos que casi nadie verá; navegar con el router, que vuelve a pintar
todas las secciones por un clic.

### D8. Familia y década en el listado

`?familia=rock&decada=1970` pasa a listar los discos que cumplen los dos. Es la vista de década refinada por familia: misma cabecera, título «Álbumes de
Rock de los años 70» y, en el selector Género, la opción «Todo Rock» marcada. Elegir un género de esa lista sustituye a la familia. Si la URL trae
`genero` y `familia` con la década, manda `genero`, que es más preciso. Una familia desconocida junto a una década se ignora, como hoy.

### D9. Qué pasa con lo que se retira

- **Muro «Por sonido»:** sus fotos pasan a los selectores, con las mismas reglas de elección y sus créditos. Los sonidos mantienen el orden de la
  taxonomía.
- **Escenas:** siguen con su diseño, en su propia sección (ancla `escenas`), con las «otras formas» al final.
- **Décadas:** los selectores van de la más reciente a 1950. «Antes de 1950» es un desplegable al final con enlaces a los listados de cada década.
- **Anclas antiguas:** `#generos` y `#decadas` llevan al cruce.
- **Frase de entrada:** se quita; repetía la barra de secciones.

### D10. Presentación

La maqueta es la referencia visual. En escritorio, los 15 sonidos caben en una fila; por debajo de `lg` la fila se desplaza en horizontal. El `<h1>` es
la frase del cruce y se anuncia al cambiar (`aria-live="polite"`); los discos conservan su menú de acciones. Mientras carga un cruce se mantienen los
discos anteriores atenuados, sin saltos de alto. Si falla, quedan los anteriores y un aviso con «Reintentar». El nombre de cada sonido va escrito, no solo
en la foto. La barra de secciones va justo después del cruce y queda fija al bajar.

## Risks / Trade-offs

- [Muchos cruces apagados en sonidos con poco catálogo] → «Todas» funciona siempre y el listado queda a un clic. Conviene revisar la cobertura en
  producción, que empieza con menos discos.
- [El cruce repite artistas en catálogos pequeños] → Máximo dos discos por artista (D1).
- [Los retratos pasan de tarjetas grandes a miniaturas] → Es la contrapartida conocida de la propuesta B. Si en la revisión visual no se reconocen, se
  agrandan antes que cambiar la estructura.
- [El `<h1>` cambia con el cruce] → El título de la pestaña y la URL canónica no cambian.
- [Enlaces guardados a `?familia=&decada=`] → No se generaban desde la aplicación; el resultado nuevo es el que la URL ya prometía.
- [Primera visita tras vencer la caché] → Las visitas simultáneas comparten una sola consulta, como en `decade-covers.ts`.

## Migration Plan

Sin datos ni esquema. Revertir el commit restaura las secciones anteriores.

## Open Questions

Ninguna bloquea. Se confirma al implementar: el tiempo de la consulta con la señal completa y si el encuadre de cada foto sirve en miniatura.
