## ADDED Requirements

### Requirement: Marca y filtro de videos

En la grilla y en la tabla de la discografía, un disco marcado como video SHALL llevar una marca "Video" con texto
accesible. En la sección En vivo, si hay al menos un video, SHALL mostrarse un conmutador "Solo videos" con su cantidad
que limita la sección a los videos; su estado SHALL reflejarse en la URL con `video=1` y SHALL combinarse con el filtro
personal de la discografía. Sin videos conocidos en la sección, el conmutador SHALL NOT mostrarse. Un disco con la marca
desconocida SHALL NOT llevar marca.

#### Scenario: Banda con videos de concierto

- **WHEN** una persona abre En vivo de un artista con 6 videos conocidos
- **THEN** esos discos llevan la marca "Video" y aparece "Solo videos 6"

#### Scenario: Filtrar a videos

- **WHEN** la persona activa "Solo videos"
- **THEN** la sección muestra solo los 6 videos y la URL incluye `video=1`

#### Scenario: Sin videos conocidos

- **WHEN** ningún disco en vivo del artista está marcado como video
- **THEN** no aparece el conmutador
