# detailed-score Specification

## Purpose
Define el puntaje detallado opcional de 1 a 100 de una valoración: cómo refina las estrellas, qué banda corresponde a cada
una y cómo se envía y se guarda. Mantiene estrellas y puntaje siempre coherentes, con la garantía en la base de datos.
## Requirements
### Requirement: El puntaje detallado es un refinamiento de las estrellas
La valoración SHALL tener un puntaje detallado opcional de 1 a 100 como refinamiento de las
estrellas, no como una nota independiente: las estrellas SHALL seguir siendo la nota
protagonista en todas las superficies, salvo en la biblioteca propia «Mis valoraciones», donde el
puntaje, cuando existe, SHALL ser el dato principal de la entrada (`rating-display`); el puntaje SHALL poder
omitirse siempre. La valoración SHALL tener un único valor coherente: el puntaje detallado SHALL caer siempre
dentro de la banda de las estrellas guardadas, garantizado por la base de datos y no solo por la interfaz. Las
bandas SHALL ser más angostas cuanto más alta es la nota: ½★ = 1–20, 1★ = 21–35, 1,5★ = 36–50, 2★ = 51–60,
2,5★ = 61–70, 3★ = 71–80, 3,5★ = 81–85, 4★ = 86–90, 4,5★ = 91–95 y 5★ = 96–100; SHALL cubrir 1–100 sin huecos
ni solapes. El puntaje SHALL aplicar a álbumes y canciones.

#### Scenario: Puntaje coherente con las estrellas
- **WHEN** se guarda una valoración de 4 estrellas con puntaje 88
- **THEN** la valoración se guarda con ambos valores

#### Scenario: Puntaje incoherente
- **WHEN** se intenta guardar una valoración de 4 estrellas con puntaje 80
- **THEN** la API responde `400` con código `INVALID_RATING` y no escribe nada

#### Scenario: La base rechaza una combinación incoherente
- **WHEN** se intenta insertar directamente en la base una valoración de 3 estrellas con puntaje 60
- **THEN** la base la rechaza con el `CHECK` `chk_rating_detailed_score_band`

#### Scenario: Protagonista en la biblioteca propia
- **WHEN** una persona ve en «Mis valoraciones» una valoración de 4 estrellas con puntaje 88
- **THEN** el 88 es la cifra principal de la entrada y las estrellas la acompañan; en el panel del álbum la misma
  valoración sigue mostrando las estrellas como protagonistas

### Requirement: Las estrellas se derivan del puntaje
Cuando se puntúa solo con el número, las estrellas SHALL derivarse del puntaje buscando la banda que lo contiene
(1–20 → ½★, 21–35 → 1★ … 96–100 → 5★). La derivación SHALL ser la inversa exacta de las bandas: para todo puntaje
de 1 a 100, el puntaje SHALL caer en la banda de las estrellas derivadas.

#### Scenario: Derivar estrellas
- **WHEN** se puntúa con 86
- **THEN** las estrellas derivadas son 4

#### Scenario: Extremos de las bandas
- **WHEN** se puntúa con 20, con 21, con 50, con 51, con 85, con 95 y con 96
- **THEN** las estrellas derivadas son 0,5, 1, 1,5, 2, 3,5, 4,5 y 5 respectivamente

### Requirement: El puntaje se puede enviar sin estrellas
El endpoint de valoración (`PUT /api/catalog/{target}/{id}/ratings`) SHALL aceptar
`{ detailedScore }` sin `stars` y derivar las estrellas; SHALL seguir aceptando `{ stars }`
(que reemplaza la valoración dejando el puntaje en nulo) y `{ stars, detailedScore }` (que
valida la coherencia). Un cuerpo sin `stars` ni `detailedScore`, o con `detailedScore` fuera
de 1–100 o no entero, SHALL responder `400` con código `VALIDATION_ERROR`. El contrato
existente de las llamadas con `stars` SHALL NOT cambiar.

#### Scenario: Solo puntaje
- **WHEN** un usuario envía `{ detailedScore: 92 }` sobre un álbum que no había valorado
- **THEN** se crea la valoración con 4,5 estrellas y puntaje 92 y la respuesta las devuelve

#### Scenario: Solo puntaje sobre una valoración existente
- **WHEN** un usuario con 4 estrellas envía `{ detailedScore: 92 }`
- **THEN** su valoración pasa a 4,5 estrellas con puntaje 92

#### Scenario: Cuerpo vacío
- **WHEN** se envía `{}`
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no escribe nada

#### Scenario: Llamada existente con estrellas
- **WHEN** un cliente envía `{ stars: 4 }`
- **THEN** la valoración se guarda con 4 estrellas y sin puntaje, igual que antes

### Requirement: La franja de comunidad sigue en estrellas
La media y el histograma de la franja de comunidad de un álbum o una canción SHALL expresarse solo en estrellas. La única
cifra 1–100 de la comunidad SHALL ser la nota de la comunidad que define `community-score-badge`, en las superficies y
formatos de `community-rating-format`; ninguna superficie SHALL mostrar un promedio calculado solo con los puntajes
detallados.

#### Scenario: Bloque de comunidad
- **WHEN** un álbum tiene muchas valoraciones con puntaje detallado
- **THEN** la franja de comunidad muestra la media y el histograma en estrellas, sin ninguna cifra `/100` agregada, y la
  nota 1–100 aparece solo en la insignia de la cabecera

### Requirement: Los puntajes guardados se reescalan a las bandas nuevas
Al pasar de las bandas de 10 puntos (½★ = 1–10 … 5★ = 91–100) a las bandas nuevas, cada valoración con puntaje
SHALL conservar sus estrellas y llevar su puntaje a la misma posición relativa dentro de la banda nueva:
`nuevo = mínimoNuevo + round((viejo − mínimoViejo) · (anchoNuevo − 1) / 9)`. Las valoraciones sin puntaje SHALL NOT
cambiar. El reescalado SHALL NOT cambiar `updated_at` ni generar actividad en el feed.

#### Scenario: Banda que se angosta
- **WHEN** una valoración tenía 4★ y 78
- **THEN** después del cambio tiene 4★ y 89

#### Scenario: Bordes de la banda
- **WHEN** una valoración tenía 4★ y 71, y otra 4★ y 80
- **THEN** quedan en 4★ con 86 y 4★ con 90

#### Scenario: Banda que se ensancha
- **WHEN** una valoración tenía ½★ y 10
- **THEN** queda en ½★ con 20

#### Scenario: Sin actividad nueva
- **WHEN** se aplica el reescalado
- **THEN** ninguna valoración cambia su `updated_at` y el feed no muestra entradas nuevas

