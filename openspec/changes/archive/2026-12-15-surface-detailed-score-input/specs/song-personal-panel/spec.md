## MODIFIED Requirements

### Requirement: Estrellas visibles en la canción

La fila **Nota** SHALL mostrar siempre las cinco estrellas interactivas, con el mismo
comportamiento que la valoración en línea del álbum (medias estrellas, guardado inmediato,
restauración y error si falla, teclado y lectores de pantalla), y junto a ellas la casilla
«/100» y la tira de cifras, con las mismas reglas que en el panel del álbum. La valoración SHALL
usar el contrato de rating existente con objetivo `recording`. La nota SHALL NOT quedar detrás
de una divulgación.

#### Scenario: Valorar una canción

- **WHEN** un usuario elige 4½ estrellas en el panel de una canción
- **THEN** se guarda su valoración de la grabación y el panel muestra el nuevo valor sin
  recargar la página

#### Scenario: Nota visible de entrada

- **WHEN** un usuario que nunca valoró la canción abre su página
- **THEN** ve las cinco estrellas y la casilla «/100» vacías, sin abrir ninguna divulgación

#### Scenario: Puntaje detallado con escala

- **WHEN** un usuario tiene 4½ estrellas y un puntaje detallado de 93 sobre la canción
- **THEN** junto a las estrellas ve 93 en la casilla «/100»
