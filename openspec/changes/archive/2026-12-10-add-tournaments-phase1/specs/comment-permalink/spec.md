## ADDED Requirements

### Requirement: Comentario de un duelo
Un comentario SHALL poder pertenecer a un duelo, como alternativa exclusiva a artista, disco o canción (la base exige
exactamente un objeto). La página propia de un comentario de duelo SHALL nombrar el duelo como "A vs B" y enlazar a su
página; "Ver la conversación" SHALL abrir `/duels/<id>?thread=<id>`.

#### Scenario: Permalink de un comentario de duelo
- **WHEN** se abre la página propia de un comentario publicado en un duelo
- **THEN** muestra "en Chappell Roan vs Sabrina Carpenter" con enlace a la página del duelo

#### Scenario: Ver la conversación
- **WHEN** se elige "Ver la conversación" en ese comentario
- **THEN** se abre la página del duelo con el hilo del comentario desplegado
