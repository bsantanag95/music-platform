## ADDED Requirements

### Requirement: Imágenes de un duelo
Un duelo SHALL tener imagen en los formatos Enlace y Historia con los dos lados, su nombre y "¿Quién gana?", la marca y
la dirección corta impresa. Los lados SHALL usar la foto de Commons con licencia y créditos, o las iniciales; los
discos y canciones, la carátula de 250 px sin ampliar (dentro del tope de imágenes por imagen compuesta). La imagen
SHALL NOT mostrar porcentajes ni conteos de votos.

#### Scenario: Historia de un duelo de discos
- **WHEN** se genera la Historia de un duelo entre dos discos
- **THEN** la imagen lleva las dos carátulas a 250 px como máximo, los títulos y la dirección del duelo, sin porcentajes

### Requirement: Imágenes de un cuadro
Un cuadro SHALL tener imagen en los formatos Publicación, Historia y Enlace con el marco tipográfico del cuadro (sin
carátulas ni fotos), y SHALL seguir las reglas de audiencia de las Láminas de autor: imagen genérica para quien no puede
ver el cuadro.

#### Scenario: Cuadro que no se puede ver
- **WHEN** se pide la imagen de un cuadro "Solo yo" sin ser su dueño
- **THEN** se devuelve la imagen genérica
