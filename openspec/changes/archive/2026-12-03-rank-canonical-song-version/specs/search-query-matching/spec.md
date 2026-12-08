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

Dentro de cada nivel el orden SHALL ser: actividad en la plataforma, luego notoriedad (en Álbumes,
el número de ediciones que informa MusicBrainz; en Canciones, las ediciones de la grabación más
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

## ADDED Requirements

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
