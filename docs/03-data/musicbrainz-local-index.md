# Índice local de artistas y discos desde el volcado de MusicBrainz

**Estado: fase 2 de 3 (2026-12-30, ADR 0105 y 0106, cambios `add-mb-search-index-phase1` y `add-mb-search-index-phase2`).** Si está configurado,
Artistas y Álbumes buscan en el índice, y MusicBrainz responde cuando el índice no puede. No conviene activarlo en producción hasta la fase 3, que lo recarga
sola. Cada sección se conserva como se escribió: primero la fase 2, después la 1 y el estudio previo del 2026-12-28.

## Fase 2: la búsqueda lo usa (2026-12-30)

`src/services/catalog/search/remote-source.ts` elige quién responde; las reglas están en el ADR 0106 y el contrato, en `04-api/contracts.md`.

- **Tiempo máximo:** 1 s por búsqueda (antes 2 s). Tras tres fallos seguidos, 30 s sin consultarlo.
- **Dos tramos:** primero lo notorio (discos con dos ediciones o más, el 14 %; artistas y alias con `signal >= 0.5`, el 8 %) y después el resto, si faltan
  resultados. Cada tramo tiene su índice parcial de trigramas (`*_known_trgm`, `*_rest_trgm`), que sustituyen al completo: en discos, 402 MB en vez de 378.
- **Con filtros** (Solista o Grupo, tipo de disco, década) el resto se recorre menos: solo si lo notorio no llena una página, o si no hay nada con dos filtros.
- **El resto tiene 400 ms** si ya hay algo que mostrar. Lo que no se recorre se avisa: «más de N».

### Aciertos a través de la búsqueda

Con `scripts/mb-index/eval/search.ts`, que llama a la búsqueda real sobre una base de scratch, con los stubs de homónimos ya guardados y sin ellos:

| Grupo | Primero |
| --- | --- |
| Artistas | 50 / 50 |
| Discos | 28 / 29 |
| Artista con título | 12 / 15 |
| Lista de control, artistas | 15 / 15 |
| Lista de control, discos | 13 / 15 |

La lista de control se escribió antes de medir. En discos daba 10 / 15 y destapó que «artista explorado» ponía homónimos menores delante; al quitar esa señal
subió a 13, así que **para discos ya no es una lista independiente**. Fallan «white album» (apodo) y «legend».

### Tiempos de la fase 2

- **Consulta completa:** p50 de 32 a 87 ms, máximo 633 ms, sin ninguna solicitud a MusicBrainz.
- **23 palabras muy comunes en frío** («war», «live», «love»): máximo 876 ms sin filtros y 473 ms con uno; repetidas, de 17 a 50 ms. **Justo después de armar
  los índices, con la caché vacía, varias pasaron de 1 s** y habrían ido a MusicBrainz.
- **20 a la vez, sin pausa:** p50 137 ms, p95 534 ms, máximo 810 ms, 93 por segundo.
- **Con 30 usuarios** (`06-operations/load-testing.md`), el p95 de la página de búsqueda completa baja de 4,04 s a 0,91 s.

Los índices nuevos se crearon a mano sobre la carga de la fase 1. El armado con el SQL nuevo solo se ha probado con el volcado mínimo.

## Fase 3: la recarga semanal (2026-12-30)

Decisión en el ADR 0108; puesta en marcha en `06-operations/deployment.md`, paso 12. Un trabajo de GitHub Actions arma el índice en un Postgres temporal y publica solo
las tablas terminadas. **Está apagada:** no hay producción todavía.

Ensayo completo en la máquina de desarrollo, ocupada por otras tareas, con el volcado `20261230-002619` servido en local y la conexión cortada cada 2 GB:

| Paso | Tiempo |
| --- | --- |
| Descarga, descompresión con un núcleo y copia de las 14 tablas (5,8 MB/s, 3 cortes reanudados, suma correcta) | 22,8 min |
| Armado de tablas e índices | 9 min |
| Publicación en otra base: 1,3 min de envío y 2,5 de índices | 3,8 min |

- **La base donde se arma llega a 7,5 GB**, sin contar archivos temporales. El ejecutor de GitHub garantiza 14 GB.
- Mismas filas y mismos aciertos que la carga desde carpeta (50/50 y 28/29), antes y después de publicar. Las tablas publicadas tienen el mismo contenido.
- Repetir la recarga con el mismo volcado no hace nada.
- **Sin medir:** el rendimiento en Neon.

Corrida de prueba en GitHub, sin publicar, con el mismo volcado leído de MusicBrainz (2026-12-30, ejecución 52833949796):

| Paso | Tiempo |
| --- | --- |
| Descarga, descompresión y copia (7,9 GB a 0,8 MB/s) | 168,5 min |
| Armado de tablas e índices | 4 min |
| Total, de un máximo de 355 min | 172,5 min |

- Mismos aciertos (50/50 y 28/29) y mismo tamaño máximo de la base (7,5 GB). El ejecutor tenía 84 GB libres al empezar.
- **Casi todo el tiempo es la descarga**, y su velocidad no depende de nosotros: por debajo de unos 0,4 MB/s el trabajo ya no cabe. Es una sola medición.

El ensayo destapó dos bloqueos que los datos pequeños no mostraban: Node 24 y 25 en Windows con procesos hijos (ADR 0108), y `postgres.js`, que deja la conexión en
pausa si una lectura con `COPY` termina con el búfer lleno. Por eso cada tabla publicada usa su propia conexión, y el smoke test copia 20 000 filas.

## Fase 1: lo construido y medido (2026-12-30)

| Pieza | Dónde |
| --- | --- |
| Conexión opcional (`MB_INDEX_DATABASE_URL`), de solo lectura | `src/db/mb-index.ts` |
| Consulta de artistas y discos, con la forma de la API de MusicBrainz | `src/services/musicbrainz-index/` |
| Carga desde el volcado y cambio de una vez | `scripts/mb-index/run.ts` (guía en `06-operations/catalog-scripts.md`) |
| Evaluación con respuesta conocida | `scripts/mb-index/eval/` |

Tablas, en el esquema `mb_index` de su propia base (sin migraciones: cada carga las crea de nuevo):

- `artist`: mbid, nombre, tipo, país, lugar y fechas de inicio y fin, aclaración, claves de búsqueda, discos y notoriedad (`signal`).
- `artist_alias`: mbid del artista, clave y notoriedad; solo los alias que se buscan distinto del nombre.
- `release_group`: mbid, título, tipos, fecha, crédito, claves de búsqueda, ediciones y notoriedad.
- `meta`: fecha del volcado, de la carga y filas.

### Aciertos

Volcado `20261230-002619` (SHA-256 comprobado): 3 086 165 artistas, 489 347 alias y 4 760 358 discos. La evaluación no es la del estudio, cuyas
listas no se guardaron: se rehízo con el mismo tamaño, y lo esperado se escribió antes de cargar.

| Grupo | Primero | Entre 3 |
| --- | --- | --- |
| Artistas | 50 / 50 | 50 / 50 |
| Discos | 28 / 29 | 29 / 29 |
| Artista con título | 12 / 15 | 13 / 15 |
| Erratas, artistas | 5 / 8 | 5 / 8 |
| Erratas, discos | 2 / 8 | 2 / 8 |

La regla de orden y la señal se ajustaron mirando estas mismas consultas: el resultado es optimista para consultas nuevas.

La primera versión daba 48 y 16. Lo que más cambió los discos fue la regla de orden: `coverageLevel`, la de Álbumes, pone los discos de una banda
llamada «Rumours» antes que el «Rumours» de Fleetwood Mac. Dejar que ahí decida la notoriedad subió de 16 a 27. Después se compararon las señales:

| Señal del disco | Primero, de 29 | | Señal del artista (suma por disco) | Primero, de 50 |
| --- | --- | --- | --- | --- |
| `ln(1 + ediciones)` | 27 | | `ln(1 + ediciones)` | 48 |
| `ln(1 + países)` | 20 | | **`ln(ediciones)`** | **50** |
| `ln(1 + años)` | 28 | | `ln(1 + países)` o `ln(países)` | 48 |
| ediciones + años | 27 | | `ln(1 + años)` | 48 |
| **ediciones × años** | **28** | | `ln(años)` | 50 |

Lo que sigue fallando:

- «discovery» da primero el de Electric Light Orchestra y Mike Oldfield; Daft Punk, tercero.
- «metallica black album» y «weezer blue album»: son apodos. El volcado trae alias de discos, que el índice no carga.
- «radiohead» da primero *Pablo Honey* y no *OK Computer*, que se había anotado como esperado: es discutible que sea un fallo.
- **Erratas, el punto débil.** Las letras cambiadas de sitio («bjrok», «shakria») no se parecen lo suficiente en trigramas. Y si existe algo con la
  errata en el nombre («thriler», «rumors», «nirvanna»), los parecidos no se buscan.

### Tiempos

En la máquina de desarrollo, con otras tareas en marcha y los 128 MB de `shared_buffers` por defecto:

| | p50 | p95 | Máximo |
| --- | --- | --- | --- |
| Artistas, repetida | 8 ms | 38–50 ms | 336 ms |
| Discos, repetida | 16–17 ms | 36–47 ms | 53 ms |
| Erratas en discos, repetida | 30–48 ms | 266–285 ms | 285 ms |
| 20 búsquedas a la vez, sin pausa | 149–152 ms | 1,3 s | 1,6–2,1 s |

- Con 20 a la vez salen de 45 a 57 búsquedas por segundo; la cola de MusicBrainz deja pasar una. El máximo roza los 2 s en que se corta la consulta.
- Las más lentas son palabras muy comunes («mana», «a ha», «la»), que obligan a revisar miles de filas, y las erratas largas.
- **No se midió en frío de verdad:** habría que reiniciar Postgres, que usaban otras tareas. La primera pasada tras cargar dio un p95 de 315 ms en artistas
  y 73 ms en discos.

### Tamaño y carga

- **3,1 GB en total**: discos 2,3 GB, artistas 754 MB, alias 77 MB. Más que los 1,87 GB del estudio, porque cada disco guarda su crédito completo y una clave
  con artista y título.
- Cargar las tablas extraídas tardó de 19 a 28 min con la máquina ocupada (unos 3 min de copia y el resto de armado); el estudio midió 7 min.
- El lector del `.tar.bz2` se comparó con las tablas extraídas solo en las cinco primeras del volcado real (idénticas), y entero con el volcado mínimo del smoke test. La
  carga real completa se hizo en la fase 3.

# Estudio previo (2026-12-28)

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

## Recomendación del estudio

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
