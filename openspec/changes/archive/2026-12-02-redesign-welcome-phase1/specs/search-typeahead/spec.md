## MODIFIED Requirements

### Requirement: Sugerencias locales instantáneas

Mientras una persona escribe en el buscador (Header o `/search`), el sistema SHALL mostrar hasta
seis sugerencias del tipo activo obtenidas **exclusivamente de la base propia** mediante
`GET /api/search/suggest?type=<tipo>&q=<texto>`. Las sugerencias SHALL pedirse a partir de 2
caracteres tras normalizar y con debounce, y SHALL descartarse las respuestas de consultas
superadas. El endpoint SHALL NOT realizar ninguna solicitud a MusicBrainz ni persistir nada.
Con `type=album`, el endpoint SHALL aceptar un parámetro opcional `category` (`studio`, `single_ep`,
`compilation` o `live_other`) que limita las sugerencias a esa categoría, y cada sugerencia de álbum
SHALL informar su categoría. Un `category` con otro valor, o enviado con otro tipo, SHALL responder `400`
con código `VALIDATION_ERROR`.

#### Scenario: Escribir un artista conocido
- **WHEN** una persona escribe `sabr` con el tipo Artistas y Sabrina Carpenter existe en la base
  local
- **THEN** Sabrina Carpenter aparece entre las sugerencias sin esperar a MusicBrainz

#### Scenario: Presupuesto cero
- **WHEN** se resuelve cualquier solicitud a `/api/search/suggest`
- **THEN** no se emite ninguna solicitud a MusicBrainz

#### Scenario: Menos de dos caracteres
- **WHEN** el campo contiene un solo carácter
- **THEN** no se piden sugerencias

#### Scenario: Solo álbumes de estudio
- **WHEN** se piden sugerencias con `type=album&category=studio&q=toto`
- **THEN** ninguna sugerencia es una recopilación ni un sencillo, y cada una informa la categoría `studio`

#### Scenario: Categoría inválida
- **WHEN** se piden sugerencias con `type=artist&category=studio`
- **THEN** la API responde `400` con código `VALIDATION_ERROR`
