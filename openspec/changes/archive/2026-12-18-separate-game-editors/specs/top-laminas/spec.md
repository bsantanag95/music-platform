## MODIFIED Requirements

### Requirement: Controles comunes a las altas
Las altas de una Lámina y de una tier list SHALL usar los mismos nombres y controles para lo mismo: «Qué incluye» con «Discos» y «Canciones»,
y segmentos (no selectores nativos) para el tipo, el formato y la fuente. Las casillas SHALL seguir el estilo oscuro de la app. El texto de
ejemplo del título SHALL corresponder al formato y al tipo elegidos, y el botón de crear SHALL avisar mientras guarda. En pantallas angostas,
las fuentes SHALL ir en dos columnas sin dejar una opción suelta en otra fila. La vista previa de una fuente SHALL mostrar la nota igual que
el editor.

#### Scenario: Mismos nombres
- **WHEN** una persona abre el alta de Top en `/tops/new` y el de tier list en `/tier-lists/new`
- **THEN** ambas dicen «Qué incluye» y ofrecen «Discos» y «Canciones» como segmentos

#### Scenario: Texto de ejemplo según el formato
- **WHEN** una persona elige Top 5 de discos a mano en 2026
- **THEN** el título vacío sugiere «Mis 5 discos de 2026»
