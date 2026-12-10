## ADDED Requirements

### Requirement: Lado votado junto al autor en un duelo
En los comentarios de un duelo, la fila SHALL mostrar junto al nombre del autor el lado por el que votó ("votó por X"),
si votó; si no votó o retiró su voto, no SHALL mostrarse nada. El formulario para comentar en un duelo SHALL avisar
antes de publicar que el comentario mostrará el voto de quien lo escribe. Los duelos SHALL NOT tener temas. Crear
comentarios en duelos SHALL limitarse a 30 por cuenta por hora.

#### Scenario: Comentario de quien votó
- **WHEN** una persona que votó por Chappell Roan comenta en el duelo
- **THEN** su comentario muestra "votó por Chappell Roan"

#### Scenario: Cambia el voto después de comentar
- **WHEN** esa persona cambia su voto a Sabrina Carpenter
- **THEN** su comentario pasa a mostrar "votó por Sabrina Carpenter"

#### Scenario: Aviso en el formulario
- **WHEN** una persona abre el formulario para comentar en un duelo
- **THEN** ve que su comentario mostrará su voto

#### Scenario: Límite de comentarios en duelos
- **WHEN** una cuenta intenta publicar su comentario número 31 en duelos dentro de una hora
- **THEN** la respuesta es `429` y el comentario no se guarda
