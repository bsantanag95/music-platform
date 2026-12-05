## MODIFIED Requirements

### Requirement: El puntaje detallado es un refinamiento de las estrellas
La valoración SHALL tener un puntaje detallado opcional de 1 a 100 como refinamiento de las
estrellas, no como una nota independiente: las estrellas SHALL seguir siendo la nota
protagonista en todas las superficies, salvo en la biblioteca propia «Mis valoraciones», donde el
puntaje, cuando existe, SHALL ser el dato principal de la entrada (`rating-display`); el puntaje SHALL poder
omitirse siempre. La valoración SHALL tener un único valor coherente: el puntaje detallado SHALL caer siempre
dentro de la banda de 10 puntos de las estrellas guardadas (½★ = 1–10, 1★ = 11–20 … 5★ =
91–100), garantizado por la base de datos y no solo por la interfaz. El puntaje SHALL aplicar
a álbumes y canciones.

#### Scenario: Puntaje coherente con las estrellas
- **WHEN** se guarda una valoración de 4 estrellas con puntaje 76
- **THEN** la valoración se guarda con ambos valores

#### Scenario: Puntaje incoherente
- **WHEN** se intenta guardar una valoración de 4 estrellas con puntaje 90
- **THEN** la API responde `400` con código `INVALID_RATING` y no escribe nada

#### Scenario: Protagonista en la biblioteca propia
- **WHEN** una persona ve en «Mis valoraciones» una valoración de 4 estrellas con puntaje 76
- **THEN** el 76 es la cifra principal de la entrada y las estrellas la acompañan; en el panel del álbum la misma
  valoración sigue mostrando las estrellas como protagonistas
