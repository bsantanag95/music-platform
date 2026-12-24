## ADDED Requirements

### Requirement: Imagen de los más coronados
«Los más coronados» SHALL poder compartirse por tipo de participante desde su bloque en Cuadros y desde su página completa. La imagen
SHALL ser tipográfica, con el título, el tipo y los 10 primeros (puesto, nombre y veces campeón), sin fotos, sin carátulas y sin nombres
de quienes jugaron, y el enlace SHALL llevar a la página completa de ese tipo. Un tipo sin nadie en el ranking SHALL NOT tener imagen
propia.

#### Scenario: Compartir el ranking de discos
- **WHEN** alguien comparte «Los más coronados» con «Discos» elegido
- **THEN** la imagen dice «Los más coronados · Discos» y lista los 10 primeros discos con sus veces campeón, y el enlace abre la página completa de discos

#### Scenario: Tipo sin datos
- **WHEN** se pide la imagen de un tipo en el que nadie pasa el umbral
- **THEN** se usa la imagen genérica
