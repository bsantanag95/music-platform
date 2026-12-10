## MODIFIED Requirements

### Requirement: Prellenado desde la discografía de un artista
Al crear una tier list desde la discografía de un artista, el sistema SHALL tomar los discos de su sección principal, por año, y poner cada uno en
el nivel del tramo de la nota del dueño (la nota detallada si existe; si no, el tramo de sus estrellas): 91–100 en S, 81–90 en A, 71–80 en B,
61–70 en C, 51–60 en D, 21–50 en E y 1–20 en F. Los discos sin valorar SHALL ir a la bandeja. Con más de 50 discos, SHALL entrar primero los
valorados. La tier list SHALL nacer privada. Un artista sin discos principales SHALL responder `400` con `VALIDATION_ERROR`.

#### Scenario: Discografía valorada a medias
- **WHEN** una persona valoró un disco con 95, otro con 4★ y no valoró un tercero, y crea la tier list de ese artista
- **THEN** el primero queda en S, el segundo en A y el tercero en la bandeja, y la tier list es privada

#### Scenario: Secciones extra
- **WHEN** el artista tiene discos en vivo y recopilaciones
- **THEN** no entran en la tier list

#### Scenario: Notas bajas
- **WHEN** una persona valoró un disco con 45, otro con 1★ y otro con ½★
- **THEN** los dos primeros quedan en E y el tercero en F
