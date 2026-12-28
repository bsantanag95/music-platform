# Índice local de artistas y discos desde el volcado de MusicBrainz (estudio)

Estudio de viabilidad del 2026-12-28, con medición sobre el volcado real del 2026-12-26. **No hay decisión tomada ni código
en la app**: este documento reúne lo investigado y medido, y propone cómo seguir. Si se aprueba, la decisión irá en un ADR
nuevo y el cambio, en OpenSpec.

## Por qué

Las pruebas de carga (`06-operations/load-testing.md`) dejan un solo cuello de botella: la búsqueda espera su turno en la
cola de MusicBrainz (1 petición cada 1,1 s para toda la instalación, ADR 0067).

- Con 30 usuarios virtuales, la búsqueda completa tarda de 3,5 a 4 s de p95 aunque la parte local llega en 40 ms. Solo el
  tope de 4 s (ADR 0096) evita que tarde más.
- La cola no crece con la instancia: dos o diez réplicas comparten el mismo turno.
- La API en vivo de MusicBrainz exige un plan pagado para uso comercial (`data-licensing.md`, sección B). Los volcados CC0
  no.

La idea: tener en la base propia los nombres de **todos** los artistas y discos de MusicBrainz, para que buscar no
dependa de la API. Las fichas completas (discografía, créditos, ediciones) seguirían llegando bajo demanda, como hoy.

## Qué se sabe

### Tamaño del catálogo de MusicBrainz

Según `musicbrainz.org/statistics`, actualizado el 2026-12-27:

| Entidad | Filas |
| --- | --- |
| Artistas | 3 083 145 |
| Grupos de lanzamiento (discos) | 4 749 882 |
| Lanzamientos (ediciones) | 6 057 718 |
| Grabaciones (canciones) | 41 587 275 |

Hoy la base real tiene 6 242 artistas y 8 929 discos: el índice sería unas 500 veces el catálogo actual.

### Volcados y licencia

Según `data.metabrainz.org/pub/musicbrainz/data/fullexport/` y la página de descarga de MusicBrainz:

- **Exportación completa dos veces por semana.** Las dos últimas carpetas son del 2026-12-23 y del 2026-12-26.
- **`mbdump.tar.bz2` pesa 7 GB comprimido y es CC0.** Trae las tablas core: `artist`, `artist_alias`, `release_group`,
  `artist_credit`, `artist_credit_name` y las demás. Es la misma licencia de lo que ya se cachea.
- **`mbdump-derived` (516 MB) es CC BY-NC-SA 3.0**: etiquetas, valoraciones y similares. No se usaría, igual que hoy
  (`data-licensing.md`). **Ojo: `release_group_meta` (número de ediciones y fecha del primer lanzamiento de cada disco)
  va en este volcado, no en el core.** La medición recalcula esos dos datos desde `release`, `release_country` y
  `release_unknown_country`, que sí son CC0.
- **La replicación horaria (Live Data Feed) es CC BY-NC-SA 3.0** y pide un token. A uso comercial, MetaBrainz le pide un
  nivel de apoyo que empieza en 100 USD al mes. **No sirve para mantener el índice al día** sin ese acuerdo.
- **No hay volcado oficial del índice de búsqueda**: MusicBrainz pasó a Solr 9 en 2025 y dejó de publicar los de Solr 7.

### Tamaño estimado en nuestra base

Medido en nuestras tablas: con sus índices de trigramas, una fila ocupa unos 700 bytes en `artist` y 750 en
`release_group`.

- **Con las filas actuales completas:** 3,1 M artistas son unos 2,2 GB y 4,7 M discos, unos 3,6 GB, en total **unos 6 GB**.
- **Con una tabla de índice reducida** (mbid, nombre, nombre de orden, tipo, país, años, artista principal y trigramas),
  a unos 300 bytes por fila: **2,5–3 GB**, más los alias de artista.

Es el punto más caro: hoy la base real ocupa decenas de MB. El precio del almacenamiento depende del plan de Neon
(`06-operations/deployment.md`) y hay que verlo con el plan elegido. La medición (abajo) dio menos que esta estimación:
**1,9 GB**.

### Orden de los resultados

MusicBrainz ordena por relevancia textual (Solr), sin popularidad. Con 3 M artistas, el parecido por trigramas solo no
alcanza: «Queen» tiene cientos de coincidencias parecidas.

- Hoy la búsqueda local ya ordena con señales propias (`search/rank.ts`: coincidencia exacta, actividad de la comunidad).
  Para nombres que nadie en la plataforma ha tocado, hace falta otra señal.
- Señales CC0 disponibles en el volcado core: número de discos del artista, de lanzamientos y de relaciones. La medición
  confirma que el número de ediciones funciona como sustituto de la popularidad, con un sesgo hacia el K-pop (abajo).
- La popularidad de ListenBrainz (CC0, ya usada en Inicio, ADR 0029) sirve para los artistas que ya están en el
  catálogo. Para 3 M habría que usar sus volcados, no la API.

### Cómo se mantendría al día

Sin replicación, la vía CC0 es recargar el volcado completo:

1. Un trabajo programado (semanal, por ejemplo) descarga `mbdump.tar.bz2` y extrae solo las tablas necesarias, sin
   guardar el resto.
2. Las carga en tablas de preparación, calcula las señales de orden y cambia el índice de una vez: nadie ve un índice a
   medias.
3. Un disco nuevo de MusicBrainz tardaría hasta una semana en encontrarse sin la API. La búsqueda podría seguir
   preguntando a MusicBrainz solo cuando lo local no encuentra nada (hoy pregunta siempre).

Es la misma forma que ya usan la taxonomía de géneros (`data/genres/`) y los premios: datos abiertos cargados por script.

## Alternativas

| Opción | Contra |
| --- | --- |
| Seguir como hoy, con el tope de 4 s | La búsqueda sigue atada a 1 petición/s para toda la instalación y a la API comercial |
| Espejo completo de MusicBrainz (su Postgres + Solr 9) | Cientos de GB y un servidor de búsqueda que operar; replicación no comercial |
| Volcados JSON de MusicBrainz | Incluyen etiquetas y valoraciones (no comerciales) |
| **Índice reducido de artistas y discos desde `mbdump`** | Unos 3 GB, recarga semanal, orden por señales propias |

Las canciones (41,6 M grabaciones) quedan fuera en cualquier caso: multiplicarían el tamaño por diez. Su búsqueda seguiría
en MusicBrainz, ya acotada por el ADR 0096.

## Riesgos

- **Almacenamiento en producción**, el más concreto. Una base aparte para el índice evitaría agrandar los respaldos de la
  principal.
- **El orden por señales del volcado podía quedar peor que el de MusicBrainz** en nombres ambiguos. Medido: empata en
  artistas y es mucho mejor en discos.
- **La recarga semanal** descarga 7,9 GB y descomprime bzip2: 96 minutos medidos en un solo hilo.
- **Stubs**: hoy cada resultado de MusicBrainz se guarda como stub para enlazar por id local. Con 3 M filas en el índice,
  el stub se crearía al abrir la ficha, no al buscar.

## Medición (2026-12-28)

Volcado `20261226-002605` (`mbdump.tar.bz2`, 7,9 GB, SHA-256 comprobado), en la máquina de desarrollo: Postgres 18 local,
una conexión, caché caliente (la primera de cada 4 corridas se descarta). Los scripts fueron temporales y no se
commitearon.

### Carga y construcción

| Paso | Tiempo |
| --- | --- |
| Descarga (conexión doméstica, 1–2 MB/s) | más de 1 h |
| Extraer 14 tablas del `.tar.bz2` (bzip2 de un solo hilo; hay que leer el archivo entero) | 96 min |
| `COPY` de las 14 tablas crudas (3,1 M artistas, 4,7 M discos, 6,1 M ediciones, 13,5 M fechas por país) | 1 min 10 s |
| Señales de orden, tablas reducidas, índices y `ANALYZE` | 6 min 14 s |

La extracción es el paso caro y no depende de la base: en un servidor con `lbzip2` (descompresión en paralelo) bajaría,
pero no se midió.

### Tamaño

| Tabla | Filas | Datos | Índices | Total |
| --- | --- | --- | --- | --- |
| `mb_artist_index` | 3 082 140 | 330 MB | 344 MB | 674 MB |
| `mb_artist_alias_index` (alias distintos del nombre) | 517 077 | 32 MB | 58 MB | 90 MB |
| `mb_release_group_index` | 4 743 437 | 546 MB | 554 MB | 1 101 MB |
| **Índice reducido** | | | | **1,87 GB** |

Las tablas crudas ocupan otros 3,9 GB, pero solo hacen falta durante la recarga: se pueden borrar al terminar o cargar en
una base de trabajo aparte.

Columnas del índice: mbid, nombre, nombre de orden, tipo, área, años de inicio y fin, aclaración y dos señales (discos y
ediciones) para artistas; mbid, título, tipo primario y secundarios, año, crédito, mbid del primer artista y número de
ediciones para discos. Índices: trigramas GIN y btree de igualdad sobre `search_normalize(nombre)`.

- 1,93 M de los 3,08 M artistas no tienen ningún disco acreditado: integrantes, compositores o artistas con solo
  grabaciones sueltas. Quitarlos reduciría la tabla de artistas a un 40 %, pero se perderían los integrantes, que
  importan para la navegación (`product-vision`). Se dejan.

### Cómo se buscó

El orden es el de `search/rank.ts` simplificado: primero la coincidencia exacta, después la palabra completa dentro del
nombre, después el prefijo y por último el resto. Dentro de cada nivel, más ediciones primero. Para artistas también se
buscan los alias.

- **Primera versión, solo trigramas (`%` ordenado por `similarity`)**: el orden salía bien, pero tardaba p50 106 ms y p95
  1,5 s en artistas, y p50 931 ms y p95 6,4 s en discos («re» llegó a 13 s). Con palabras comunes, el filtro `%` encuentra
  miles de filas y calcula el parecido de todas para ordenarlas.
- **Versión por etapas (la que se recomienda)**: igualdad por btree, más «contiene» (`LIKE '%…%'` sobre el mismo índice GIN,
  las 100 o 200 de más ediciones), solo con tres letras o más. El parecido por trigramas, con umbral 0,45, solo corre si
  lo anterior no encontró nada, que es el caso de las erratas.

### Resultados

Consultas fijas: 50 de artistas y 29 de discos (nombres comunes, ambiguos, con tildes, en otros alfabetos y discos
homónimos), con la respuesta esperada anotada a mano. La referencia es la API de búsqueda de MusicBrainz (ws/2) con las
mismas consultas.

| | Local, primero | Local, entre 3 | MusicBrainz, primero | MusicBrainz, entre 3 | Local p50 | Local p95 | Local máx. |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Artistas | 49 / 50 | 49 / 50 | 49 / 50 | 49 / 50 | 5 ms | 47 ms | 339 ms |
| Discos | 27 / 29 | 28 / 29 | 7 / 29 | 12 / 29 | 10 ms | 57 ms | 305 ms |

- **Artistas: empate con MusicBrainz.** El índice acierta «james» (la banda británica), donde MusicBrainz da James Brown.
  Falla «jesse & joy», pero no por el orden: el script quitaba el «&» de la consulta y no del nombre. Con la normalización
  de la app (`normalizeSearchText`) guardada en una columna, como ya hace el catálogo, coincidiría.
- **Discos: mucho mejor que MusicBrainz**, que no usa popularidad. MusicBrainz da primero «Thriller!» de Cold Blood,
  «Nevermind» de Clockcleaner o «The Wall» de The Dead Abigails. El índice da los de Michael Jackson, Nirvana y Pink Floyd.
- **Fallos del índice en discos:**
  - «dark side of the moon» (sin «the»): gana una coincidencia exacta de otro artista sobre el disco de Pink Floyd. El
    nivel exacto pesa más que la popularidad.
  - «lemonade»: queda primero el de aespa (93 ediciones), Beyoncé (24) segunda. **Contar ediciones favorece al K-pop**,
    que publica decenas de versiones de cada disco. Habría que suavizar la señal (logaritmo, países o años distintos en
    vez de ediciones) y medir de nuevo.
- **Erratas** (respaldo por trigramas, 16 consultas): «metalica», «radiohed», «led zepelin», «thriler», «nevermid»,
  «abey road» y «ok compuer» encuentran lo esperado entre los tres primeros, en 4–206 ms. Una consulta larga con errata
  («the dark side of the mon») tardó 1,2 s. «bjrok» no encuentra nada. «rumors» encuentra discos que se llaman así y no
  el «Rumours» de Fleetwood Mac, porque el respaldo no corre si hay coincidencias.

Límites de la medición: una máquina de desarrollo y una conexión, no carga concurrente. 79 consultas elegidas a mano. La
caché caliente favorece al índice: en frío, la primera búsqueda lee del disco.

## Recomendación y siguiente paso

**Seguir con el índice reducido de artistas y discos.** Ocupa 1,9 GB, responde en milisegundos y ordena los discos mucho
mejor que la API. La búsqueda dejaría de depender de la cola de MusicBrainz para artistas y discos.

Lo que tendría que resolver el cambio (OpenSpec + ADR):

1. **Dónde vive:** una base o un esquema aparte, para no agrandar los respaldos de la principal, y el costo en el plan de
   Neon elegido.
2. **La recarga:** un trabajo semanal fuera de la petición. Descarga, extracción de las 14 tablas, carga en tablas de
   preparación y cambio de una vez. Necesita unos 4 GB libres de trabajo y, con bzip2 de un hilo, cerca de hora y media de
   CPU.
3. **La normalización:** una columna con `normalizeSearchText` en vez de `search_normalize` en la consulta.
4. **La señal de orden:** suavizar el número de ediciones y añadir la popularidad propia (`rank.ts`) para lo que ya está en
   el catálogo.
5. **Cómo encaja con la búsqueda actual:** local primero. MusicBrainz solo cuando lo local no encuentra nada, o para
   discos de los últimos días, que el índice todavía no tiene. El stub del catálogo se crea al abrir la ficha.

Las canciones siguen fuera: 41,6 M grabaciones multiplicarían el tamaño por diez.

## Fuentes

- Estadísticas de MusicBrainz: <https://musicbrainz.org/statistics>
- Exportación completa: <https://data.metabrainz.org/pub/musicbrainz/data/fullexport/>
- Descarga y licencias de los volcados: <https://musicbrainz.org/doc/MusicBrainz_Database/Download>
- Live Data Feed: <https://musicbrainz.org/doc/Live_Data_Feed>
- Niveles de apoyo de MetaBrainz: <https://metabrainz.org/supporters/account-type>
- Fin de los volcados de Solr 7: <https://blog.musicbrainz.org/author/yvanzo>
