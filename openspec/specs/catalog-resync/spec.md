# catalog-resync Specification

## Purpose
La actualización forzada de un artista o un álbum desde MusicBrainz y Wikimedia, que reemplaza lo que la fuente ya no devuelve sin borrar álbumes, grabaciones ni lo que las personas hicieron sobre ellos.
## Requirements
### Requirement: Actualizar un artista desde la fuente

Con `catalog.curate` SHALL poder forzarse la actualización de un artista con identificador de MusicBrainz, sin esperar
sus plazos: nombre, desambiguación, tipo, ficha, enlaces e integrantes; discografía completa; y foto, textos y géneros
de Wikimedia. Cada parte SHALL informar por separado si se actualizó o falló, y el fallo de una SHALL NOT impedir las
otras. El retiro de una foto SHALL respetarse.

#### Scenario: Disco recién agregado en MusicBrainz

- **WHEN** un disco se agregó en MusicBrainz ayer y quien cura actualiza el artista
- **THEN** el disco aparece en su discografía y el resumen informa los discos agregados

#### Scenario: Nombre corregido

- **WHEN** el artista cambió de nombre en MusicBrainz y se actualiza
- **THEN** la ficha muestra el nombre nuevo

#### Scenario: Wikimedia no responde

- **WHEN** Wikimedia falla durante la actualización
- **THEN** la ficha y la discografía se actualizan, la foto y los textos guardados se conservan y el resumen informa el
  fallo

#### Scenario: Foto retirada

- **WHEN** se actualiza un artista cuya foto fue retirada a pedido
- **THEN** sigue sin foto

### Requirement: Actualizar un álbum desde la fuente

Con `catalog.curate` SHALL poder forzarse la actualización de un álbum con identificador de MusicBrainz: título, tipo,
fecha, créditos del disco, ediciones, y la lista de canciones, créditos y autoría de cada edición ya guardada. Los
créditos y las pistas que la fuente ya no devuelve SHALL quitarse. Las grabaciones y todo lo que las personas hicieron
sobre ellas y sobre el álbum SHALL conservarse. Si la lectura de la fuente falla, SHALL NOT escribirse nada.

#### Scenario: Pista corregida

- **WHEN** la fuente corrigió el orden y el título de las pistas y quien cura actualiza el álbum
- **THEN** la lista de canciones queda como en la fuente, sin pistas repetidas ni sobrantes

#### Scenario: Canción valorada que sale de la lista

- **WHEN** una pista valorada por Ana deja de estar en el álbum en la fuente
- **THEN** sale de la lista de canciones y la valoración de Ana sigue en la ficha de esa canción

#### Scenario: Atribución a un homónimo

- **WHEN** la fuente movió el disco del artista A al artista B y se actualiza el álbum
- **THEN** el disco queda acreditado a B, deja de aparecer en A y sus valoraciones se conservan

#### Scenario: Fuente caída

- **WHEN** MusicBrainz no responde durante la actualización
- **THEN** el álbum queda como estaba y se informa el error

#### Scenario: Reporte de una canción

- **WHEN** quien cura atiende un reporte de una canción
- **THEN** puede elegir uno de los discos donde aparece y actualizarlo

### Requirement: Límites de la actualización

La actualización SHALL NOT aplicarse a una ficha sin identificador de MusicBrainz ni a una que la fuente ya no tiene
o fusionó en otra: SHALL responder `409 CATALOG_REFRESH_UNAVAILABLE` sin escribir, e indicar el caso a quien cura. Dos pedidos
simultáneos sobre la misma ficha SHALL ejecutarse una sola vez. Toda salida a MusicBrainz SHALL pasar por su cliente
único y su límite de ritmo. Actualizar SHALL NOT cerrar el reporte.

#### Scenario: Fusión en la fuente

- **WHEN** la fuente devuelve para el álbum un identificador distinto al guardado
- **THEN** no se cambia nada y quien cura ve que fue fusionado en MusicBrainz

#### Scenario: Reporte sigue abierto

- **WHEN** quien cura actualiza el álbum de un reporte pendiente
- **THEN** ve el resumen y el reporte sigue pendiente hasta que lo cierra

### Requirement: La actualización respeta las correcciones

La actualización forzada SHALL conservar los datos corregidos, SHALL actualizar los demás y SHALL renovar lo último visto
en la fuente para cada dato corregido que la fuente devuelva. Su resumen SHALL NOT informar como cambiado un dato que no
cambió por estar corregido.

#### Scenario: Álbum con el título corregido

- **WHEN** quien cura actualiza desde la fuente un álbum cuyo título está corregido
- **THEN** la lista de canciones y los créditos se actualizan, el título corregido se conserva y el resumen no informa un
  cambio de título

#### Scenario: Artista con el nombre corregido

- **WHEN** quien cura actualiza un artista cuyo nombre está corregido
- **THEN** el nombre se conserva y queda visto el que devolvió la fuente

