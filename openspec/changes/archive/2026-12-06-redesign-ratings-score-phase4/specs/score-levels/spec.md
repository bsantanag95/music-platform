## MODIFIED Requirements

### Requirement: Dónde se usa la escala de niveles
La escala de niveles SHALL dar color y nombre al puntaje en la biblioteca propia «Mis valoraciones» (`/me/ratings`)
y SHALL ser también la fuente de los tramos y colores de la escala de la casa (`share-images`), que colorea la nota
en las imágenes para compartir y en las Láminas. Los nombres de los niveles SHALL mostrarse solo en la biblioteca
propia: las imágenes y las Láminas muestran rangos numéricos. Ninguna otra superficie SHALL colorear la nota por su
valor.

#### Scenario: Biblioteca propia
- **WHEN** una persona abre `/me/ratings` y tiene un álbum con puntaje 86
- **THEN** ese puntaje se muestra con el color del nivel Alto

#### Scenario: Otra superficie
- **WHEN** la misma valoración se ve en el panel del álbum o en el feed
- **THEN** se muestra con estrellas y `86/100` sin color por nivel

#### Scenario: Imagen compartida
- **WHEN** la persona comparte una lámina con ese álbum y sus notas a la vista
- **THEN** el 86 lleva el mismo color que en `/me/ratings`, y la leyenda dice `81–90`, no «Alto»
