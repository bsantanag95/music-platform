# search-query-matching Specification

## Purpose

Cómo se emparejan las consultas con artistas, álbumes y canciones: una sola normalización de texto, cobertura de términos para "artista + título" en cualquier orden, separador explícito, detección del artista en Canciones, agrupación por (canción, artista), actividad propia como señal de orden y herramientas para acotar consultas genéricas.
## Requirements
### Requirement: Normalización de consultas y nombres

Para comparar consultas con nombres y títulos, el sistema SHALL normalizar ambos lados: minúsculas,
sin acentos ni diacríticos, puntuación convertida en espacio (salvo apóstrofos internos, que se
eliminan) y espacios colapsados. Las comparaciones de "coincidencia exacta" y "cobertura" de este
cambio SHALL usar esta normalización.

#### Scenario: Diacríticos y puntuación
- **WHEN** se compara la consulta `motorhead - ace of spades` con el artista "Motörhead" y el
  título "Ace of Spades"
- **THEN** ambos se consideran coincidencias por palabra completa

### Requirement: Emparejamiento por cobertura de términos en Álbumes y Canciones

En los tipos Álbumes y Canciones, las palabras de la consulta SHALL poder repartirse entre el
título y el nombre del artista acreditado, en cualquier orden. Cada candidato SHALL clasificarse
en niveles, del mejor al peor:

1. un artista acreditado ocupa el inicio o el final de la consulta y el título coincide
   exactamente con las palabras restantes, o la consulta completa es el nombre de un artista
   acreditado;
2. el título coincide exactamente con la consulta completa, sin contar un artículo inicial en
   ninguno de los dos;
3. todas las palabras cubiertas por título ∪ artista;
4. cobertura parcial.

En Álbumes, cuando responde el índice local, un disco cuyo artista se llama como la consulta completa SHALL compartir el nivel 2 con
los títulos exactos, y la notoriedad decide entre ellos.

Dentro de cada nivel el orden SHALL ser: actividad en la plataforma, luego notoriedad (en Álbumes,
el número de ediciones que informa MusicBrainz o la notoriedad del índice local; en Canciones, las ediciones de la grabación más
editada del grupo), luego contenido ya cacheado, luego el orden de relevancia de MusicBrainz. El sistema SHALL NOT exigir que la persona separe artista y título.

#### Scenario: Artista delante
- **WHEN** una persona busca `kiss destroyer` en Álbumes
- **THEN** *Destroyer* de KISS aparece primero

#### Scenario: Artista detrás
- **WHEN** una persona busca `destroyer kiss` en Álbumes
- **THEN** *Destroyer* de KISS aparece primero

#### Scenario: Canción con título homónimo de otra banda
- **WHEN** una persona busca `dokken kiss of death` en Canciones
- **THEN** *Kiss of Death* de Dokken aparece antes que *Kiss of Death* de New Order, que no cubre
  la palabra "dokken"

#### Scenario: Consulta que es el nombre de un artista
- **WHEN** una persona busca `pink floyd` en Álbumes y existe un álbum de otro artista titulado «Pink Floyd»
- **THEN** los discos de Pink Floyd aparecen antes que el álbum homónimo del otro artista

#### Scenario: Título con artículo inicial
- **WHEN** una persona busca `dark side of the moon` en Álbumes
- **THEN** *The Dark Side of the Moon* cuenta como título exacto y no cae al nivel de cobertura de palabras

#### Scenario: Título famoso que también es el nombre de un artista
- **WHEN** una persona busca `rumours` en Álbumes, responde el índice y existe una banda poco conocida llamada Rumours
- **THEN** *Rumours* de Fleetwood Mac aparece antes que los discos de esa banda

### Requirement: Separador explícito opcional

Si la consulta contiene ` - ` (guion con espacios), el sistema SHALL tratar los dos lados como
artista y título, probando ambos órdenes, y SHALL consultar MusicBrainz con campos explícitos
(título y artista) en lugar de texto libre. Sin separador SHALL aplicarse la cobertura de
términos.

#### Scenario: Separador
- **WHEN** una persona busca `KISS - Destroyer` en Álbumes
- **THEN** los resultados priorizan álbumes titulados "Destroyer" acreditados a KISS

### Requirement: Detección del artista en Canciones

En el tipo Canciones, el sistema SHALL buscar una interpretación "canción X de artista Y" solo
con artistas cuyo nombre normalizado coincide con el **inicio o el final** de la consulta en
límite de palabra, dejando un resto de al menos 2 caracteres. Los candidatos SHALL salir de la
base local y de una búsqueda de artistas en MusicBrainz sobre la consulta completa, y SHALL
ordenarse por relevancia (actividad local y score de MusicBrainz), **no** por longitud del nombre.
El sistema SHALL probar la mejor interpretación y, si no produce una canción relevante, la
consulta completa como título (la cobertura de términos ordena igual los resultados); con
separador explícito SHALL probar los dos órdenes escritos. Nunca SHALL hacer más de dos búsquedas
de grabaciones. La página SHALL mostrar la interpretación usada ("Interpretado como canción «kiss
of death» de Dokken") y SHALL ofrecer como alternativa, a lo sumo, una lectura no probada y
plausible (score de MusicBrainz ≥ 80 o con actividad), como enlace que reescribe la consulta con
separador explícito. Una grabación cuyo título es igual a la consulta completa SHALL NOT
confirmar una interpretación con artista: la persona escribió un título.

#### Scenario: Dokken kiss of death
- **WHEN** una persona busca `dokken kiss of death` en Canciones, y tanto "Dokken" (inicio) como
  la banda "Kiss of Death" (final) son candidatos
- **THEN** se prueba primero Dokken, se encuentra *Kiss of Death* en sus álbumes y la página
  muestra "Interpretado como canción «kiss of death» de Dokken" con la alternativa "¿Buscabas
  «dokken» de Kiss of Death?"

#### Scenario: Título igual a la consulta completa
- **WHEN** una persona busca `stairway de prueba`, existe una banda "Stairway" y la grabación se
  titula "Stairway de Prueba"
- **THEN** la lectura «de prueba» de Stairway no se confirma y se busca la consulta completa como
  título

#### Scenario: Artista en medio de la consulta
- **WHEN** la consulta contiene el nombre de un artista solo en medio del texto
- **THEN** ese artista no se usa como interpretación

#### Scenario: Canción sin artista
- **WHEN** una persona busca `stairway to heaven` en Canciones y ningún artista coincide con el
  inicio o el final
- **THEN** se busca la consulta completa como título

#### Scenario: Título que contiene nombres de artistas
- **WHEN** una persona busca `kiss of death` en Canciones y "KISS" y "Death" ocupan sus extremos,
  pero ninguno tiene esa canción
- **THEN** tras la primera interpretación fallida se busca `kiss of death` como título y se
  listan las canciones con ese título agrupadas por artista

### Requirement: Resultados de canción agrupados por canción y artista

Los resultados del tipo Canciones SHALL agruparse por (título normalizado, artista principal): las
grabaciones de un mismo grupo (estudio, en vivo, remix, remasterizaciones) SHALL tratarse como la
misma canción y sus apariciones SHALL unirse, pero apariciones de grupos distintos SHALL NOT
mezclarse. El título del grupo SHALL ser el título base (sin sufijos de versión como "(live)",
"[demo]" o " - Live at …"). Una grabación sin artista acreditado (defecto de datos de
MusicBrainz) SHALL unirse al artista de la interpretación o, si no hay, al grupo con el mismo
título base. El primer grupo SHALL mostrarse expandido con sus álbumes; los demás SHALL mostrarse
como filas "<título> — <artista>" que al abrirse navegan a `/search?type=song&q=<artista> -
<título>`.

#### Scenario: Versión sin artista acreditado
- **WHEN** entre las grabaciones de "Stairway de Prueba" hay una toma de estudio acreditada y una
  en vivo sin artist-credit
- **THEN** ambas forman un solo grupo y sus álbumes se unen

#### Scenario: Título compartido por varios artistas
- **WHEN** una persona busca `kiss of death` en Canciones sin artista
- **THEN** ve grupos separados para Dokken, New Order, IC3PEAK y otros, cada uno con sus propios
  álbumes, sin una lista única que los mezcle

### Requirement: Herramientas para consultas genéricas

Cuando una búsqueda de Álbumes o Canciones sin artista detectado devuelve más de 50 coincidencias
en MusicBrainz, la página SHALL mostrar una sugerencia para acotarla ("<N> álbumes se llaman
«<consulta>». Agregá el artista") con hasta cinco de los artistas más frecuentes entre los
resultados cargados como atajos, que reescriben la consulta como `<artista> - <consulta>`. Los
resultados de Álbumes SHALL poder filtrarse por categoría (estudio, EP/single, compilado, en vivo
y otros) y por década, filtros reflejados en la URL y aplicados también a la consulta a
MusicBrainz. Ambos tipos SHALL ofrecer "Cargar más" para pedir la página siguiente de
MusicBrainz, conservando los resultados ya mostrados.

#### Scenario: Destroyer
- **WHEN** una persona busca `destroyer` en Álbumes
- **THEN** ve la sugerencia de agregar el artista con atajos a los artistas más frecuentes de
  los resultados, y puede filtrar por "De estudio" y "1970s" (quedando *Destroyer* de KISS)

#### Scenario: Cargar más
- **WHEN** una persona pulsa "Cargar más" en una búsqueda de álbumes
- **THEN** se agregan los 25 resultados siguientes debajo de los existentes

### Requirement: Actividad de la plataforma como señal de orden

Dentro de un mismo nivel de coincidencia, las entidades con actividad en la plataforma
(calificaciones, reseñas, escuchas registradas o seguidores del artista) SHALL ordenarse antes que
las que no la tienen, de mayor a menor actividad. La señal SHALL calcularse solo con datos propios.

#### Scenario: Homónimo con actividad
- **WHEN** dos álbumes se titulan exactamente "Destroyer" y solo uno tiene calificaciones en la
  plataforma
- **THEN** el que tiene calificaciones aparece primero

### Requirement: Notoriedad como señal de orden en Álbumes

En Álbumes, entre candidatos del mismo nivel y con la misma actividad, el que tenga más ediciones
según MusicBrainz, o más notoriedad según el índice local, SHALL aparecer antes. La señal SHALL salir de la misma respuesta de búsqueda, sin
solicitudes adicionales. Los candidatos locales que MusicBrainz no devolvió SHALL tratarse como
sin notoriedad conocida; con el índice, la suya SHALL leerse de él si está entre sus candidatos. Si la consulta es el nombre de un artista local, sus discos SHALL sumarse a
los candidatos locales (de estudio primero, por año).

#### Scenario: Homónimos exactos
- **WHEN** una persona busca `abbey road` y MusicBrainz devuelve tres álbumes con ese título, uno con 73 ediciones y dos con una
- **THEN** el de 73 ediciones aparece primero

#### Scenario: Discografía local del artista
- **WHEN** una persona busca `pink floyd`, Pink Floyd existe como artista local y tiene discos locales
- **THEN** esos discos forman parte de los candidatos aunque MusicBrainz no los traiga en la primera página

### Requirement: Subcadena primero en la coincidencia local

La coincidencia local por nombre (artistas) o título (álbumes y canciones), usada por las
sugerencias y por la parte local de la búsqueda, SHALL buscar primero los nombres que **contienen**
la consulta normalizada (sin distinguir mayúsculas ni acentos) y SHALL completar con las que casan
**solo** por similitud de trigramas únicamente si las de subcadena no llenan el cupo de candidatos
pedido, sin repetir filas y detrás de las de subcadena. El orden de los resultados SHALL seguir
siendo el de cada tipo (nivel de coincidencia y, a igualdad, actividad); dentro del último nivel, las
que contienen la consulta quedan antes que las solo parecidas. Una consulta con errata que no casa
por subcadena SHALL seguir encontrando el nombre por similitud, y completar el cupo SHALL NOT costar
más que la consulta combinada (subcadena o trigramas) que se hacía antes.

#### Scenario: Palabra común
- **WHEN** se buscan localmente álbumes para `the d` y más de 40 títulos contienen `the d`
- **THEN** los candidatos salen solo de la coincidencia por subcadena y no se ejecuta la consulta
  por similitud

#### Scenario: Errata
- **WHEN** se buscan localmente álbumes para `dark sied of the moon`
- **THEN** ningún título lo contiene, se completa por similitud y *The Dark Side of the Moon*
  aparece entre los candidatos

#### Scenario: Pocas subcadenas
- **WHEN** solo 3 títulos contienen la consulta y el cupo es 40
- **THEN** los candidatos son esos 3 seguidos de los mejores que solo casan por similitud, sin
  repetir ninguno

### Requirement: Artista explorado como señal de orden

En Álbumes y Canciones, con el mismo nivel de coincidencia y la misma actividad, un resultado de un artista ya
explorado en la plataforma (su discografía está sincronizada porque alguien abrió su página) SHALL ir antes que los
resultados que solo trajo la búsqueda, y en Álbumes un disco de estudio de ese artista SHALL ir antes que sus otros
tipos. La señal SHALL ir después de la actividad y antes de la notoriedad de MusicBrainz. En un grupo de canciones,
cuenta si alguna de sus grabaciones (local o de MusicBrainz, por el MBID del artista) es de un artista explorado. La
coincidencia local SHALL usar la misma señal para desempatar títulos igual de parecidos antes de aplicar su tope, de
modo que el disco conocido no quede fuera de los candidatos por homónimos guardados en búsquedas anteriores.

En Álbumes, cuando responde el índice local, esta señal SHALL NOT aplicarse: la notoriedad del índice decide.

#### Scenario: Álbum conocido entre homónimos

- **WHEN** una persona busca `the wall` en Álbumes y la primera página de MusicBrainz trae 25 sencillos homónimos sin
  el álbum de Pink Floyd, cuya página ya se abrió en la plataforma
- **THEN** "The Wall" de Pink Floyd (estudio, 1979) aparece primero

#### Scenario: Canción de un artista explorado

- **WHEN** una persona busca una canción con muchas versiones y una de ellas es de un artista explorado
- **THEN** esa versión va antes que las demás del mismo nivel sin actividad

#### Scenario: Disco homónimo de un artista explorado, con el índice
- **WHEN** una persona busca `ten` en Álbumes, responde el índice y alguien abrió antes la página de Y&T, que tiene un disco con ese título
- **THEN** *Ten* de Pearl Jam aparece antes que el de Y&T

### Requirement: Notoriedad como señal de orden en Canciones

En Canciones, entre grupos (canción, artista) del mismo nivel, con la misma actividad y el mismo
estado de artista explorado, el grupo cuya grabación más editada tenga más ediciones según la
búsqueda de recordings de MusicBrainz SHALL aparecer antes; si sus apariciones locales ya ingeridas son
más, cuentan esas. La señal SHALL salir de la misma respuesta de búsqueda, sin solicitudes
adicionales. Grupos empatados conservan el orden de relevancia de MusicBrainz. Aplica igual al modo
de elección (`purpose=pick`).

#### Scenario: Título popular sin artista
- **WHEN** una persona busca `blinding lights` en Canciones y la página de MusicBrainz trae covers de
  una edición antes que la grabación de The Weeknd con 115 ediciones
- **THEN** el grupo de The Weeknd aparece primero y los covers lo siguen

#### Scenario: El nivel pesa antes que la notoriedad
- **WHEN** una grabación muy editada solo cubre parcialmente la consulta y otra de una edición tiene
  exactamente el título buscado
- **THEN** la de título exacto aparece primero

### Requirement: Alias y artículo en Artistas con el índice

En Artistas, cuando responde el índice local, un artista cuyo alias es igual a la consulta, o cuyo nombre lo es sin contar un artículo inicial, SHALL compartir
el primer nivel con los nombres exactos. Dentro del nivel, el orden SHALL ser: actividad en la plataforma, contenido cacheado y notoriedad del índice.

#### Scenario: Nombre con puntuación
- **WHEN** una persona busca `rem` en Artistas y existe un artista poco conocido llamado «Rem»
- **THEN** R.E.M. aparece primero

