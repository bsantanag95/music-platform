## MODIFIED Requirements

### Requirement: Familias curadas

El sistema SHALL agrupar los géneros en 30 familias curadas, cada una con un solo **eje**:

- **sonido** (15), cómo suena la música: Rock, Metal, Punk y hardcore, Pop, Electrónica, Hip hop, R&B soul y funk, Jazz, Blues, Folk y
  cantautor, Country, Clásica, Experimental, Ambient y new age, y Reggae, ska y dub;
- **escena** (13), un lugar o una cultura con repertorio propio: K-pop y Corea, J-pop y Japón, C-pop y mundo chino, Latina, Brasileña,
  Caribe, África, Medio Oriente y norte de África, India y sur de Asia, Sudeste asiático, Flamenco, España y Portugal, Canción y folclore de
  Europa, y Pacífico y pueblos originarios;
- **otras formas** (2): Religiosa y Palabra y escena.

El orden de las familias SHALL ser sonido, escena y otras formas. Un género SHALL poder pertenecer a varias familias, también de ejes
distintos, y SHALL poder no pertenecer a ninguna. SHALL NOT existir una familia que reúna a los géneros sin asignar.

El sonido y las otras formas SHALL calcularse al generar la taxonomía, en este orden: asignación curada; familias de las raíces del género por
"subgénero de"; familias de los géneros de los que es "fusión de"; y, si nada aplica, ninguna. Las escenas SHALL sumarse después, sea cual sea
la regla que decidió el sonido: un género tiene una escena si él o un ancestro está en la lista curada de la escena y no está excluido de ella.
El resultado SHALL coincidir con la lista de escenas aprobada. Los nombres de las familias SHALL ser textos de la interfaz traducidos por
idioma. La música de España (flamenco, copla, pasodoble) SHALL pertenecer a Folk y cantautor y a la escena Flamenco, España y Portugal, no a
Latina.

#### Scenario: Género en dos familias

- **WHEN** se carga la taxonomía
- **THEN** "trap latino" pertenece a Hip hop y a Latina, y "k-pop" a Pop y a K-pop y Corea

#### Scenario: Raíz regional en una familia cultural

- **WHEN** se carga la taxonomía
- **THEN** "cumbia" y "regional mexicano" pertenecen a Latina, "reggaeton" a Hip hop y a Latina, y "bossa nova" a Jazz y a Brasileña

#### Scenario: Reggae es un sonido

- **WHEN** se carga la taxonomía
- **THEN** "reggae", "ska" y "dub" pertenecen a Reggae, ska y dub y no a Caribe, y "soca" y "calypso" pertenecen a Caribe

#### Scenario: Asignación curada que conserva su escena

- **WHEN** "flamenco jazz" tiene su sonido asignado a mano y está en la lista de Flamenco, España y Portugal
- **THEN** pertenece a sus familias de sonido y también a esa escena

#### Scenario: Huérfano resuelto por fusión

- **WHEN** un género sin padre es "fusión de" "black metal" y "shoegaze" y no está curado
- **THEN** pertenece a Metal y a Rock

#### Scenario: Sin asignación

- **WHEN** un género no tiene padre, no está curado, no es fusión de ningún género con familia y no está en ninguna escena
- **THEN** no pertenece a ninguna familia, conserva su página y se encuentra por búsqueda

### Requirement: Generación offline y carga idempotente

La taxonomía SHALL generarse offline con un script que lee las tablas de géneros del dump core
de MusicBrainz y las etiquetas de Wikidata, aplica la curaduría versionada en el repo y escribe un
archivo de taxonomía versionado y ordenado de forma determinista. El script SHALL fallar si un
nombre curado no existe en MusicBrainz, si una familia de sonido o una escena queda vacía o si aparece una
familia desconocida, y SHALL informar qué géneros de estilo quedan sin familia. El script SHALL poder recalcular solo
las familias a partir del archivo ya versionado, sin el dump y sin red, y en ese modo SHALL NOT cambiar nombres, slugs,
clases ni relaciones. Un script de carga SHALL aplicar el archivo a la base de forma idempotente
(upsert por MBID); un género que ya no aparece en el archivo SHALL conservarse como oculto.

#### Scenario: Carga repetida

- **WHEN** se ejecuta la carga dos veces con el mismo archivo
- **THEN** la segunda ejecución no cambia ningún dato

#### Scenario: Nombre curado desaparecido

- **WHEN** la curaduría nombra un género que el dump ya no contiene
- **THEN** la generación falla indicando el nombre y no escribe el archivo

#### Scenario: Género retirado por MusicBrainz

- **WHEN** un género cargado antes ya no figura en el archivo nuevo
- **THEN** la carga lo deja como oculto y conserva las semillas que lo referencian

#### Scenario: Recalcular familias sin el dump

- **WHEN** se cambia la curaduría y se ejecuta la generación en modo de solo familias
- **THEN** el archivo cambia únicamente en las familias de los géneros afectados

#### Scenario: Género sin familia informado

- **WHEN** un género de estilo termina sin ninguna familia
- **THEN** la generación termina bien y lo nombra en su informe
