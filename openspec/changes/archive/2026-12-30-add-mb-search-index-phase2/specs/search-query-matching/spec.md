## ADDED Requirements

### Requirement: Alias y artículo en Artistas con el índice

En Artistas, cuando responde el índice local, un artista cuyo alias es igual a la consulta, o cuyo nombre lo es sin contar un artículo inicial, SHALL compartir
el primer nivel con los nombres exactos. Dentro del nivel, el orden SHALL ser: actividad en la plataforma, contenido cacheado y notoriedad del índice.

#### Scenario: Nombre con puntuación
- **WHEN** una persona busca `rem` en Artistas y existe un artista poco conocido llamado «Rem»
- **THEN** R.E.M. aparece primero

## MODIFIED Requirements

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
