## ADDED Requirements

### Requirement: El catálogo no borra contenido de la gente

Las claves foráneas desde el contenido que escribe o elige la gente (valoraciones, reseñas, comentarios, favoritos, entradas
del diario, colección, deseos, "para escuchar", ítems de listas, destacados, votos de género, preferencias y marcas de
discografía, tops y ocultos del año, entradas de conciertos, recorridos y seguimientos de artistas) hacia `release_group`,
`recording` y `artist` SHALL ser `ON DELETE RESTRICT`. Borrar una entidad del catálogo que tenga contenido de usuarios
SHALL fallar sin borrar nada. Los datos derivados del propio catálogo (créditos, ediciones, semillas y herencia de géneros,
pertenencia a grupos, notificaciones) SHALL seguir borrándose en cascada. Cada una de esas claves foráneas SHALL tener un
índice que empiece por su columna, para que la comprobación no recorra la tabla.

#### Scenario: Borrar un álbum valorado

- **WHEN** se borra un `release_group` que alguien valoró o puso en una lista
- **THEN** el borrado falla con una violación de clave foránea y la valoración, la lista y el álbum siguen en la base

#### Scenario: Borrar un álbum sin contenido de usuarios

- **WHEN** se borra un `release_group` sin contenido de usuarios
- **THEN** se borra junto con sus ediciones, créditos y notificaciones

### Requirement: Escrituras concurrentes seguras en listas y perfil

Añadir un ítem a una lista, un álbum a un Camino o álbumes a un recorrido SHALL bloquear la fila de la lista mientras calcula
la posición del ítem nuevo, de modo que dos altas simultáneas sobre la misma lista terminen las dos, con posiciones
distintas. Guardar los destacados o los enlaces del perfil SHALL bloquear la fila de la persona durante el reemplazo, y la
base SHALL exigir `UNIQUE (user_id, position)` en `user_pinned_item` y `user_profile_link`: dos guardados simultáneos dejan
exactamente el conjunto del último, nunca la suma de ambos.

#### Scenario: Dos altas simultáneas en la misma lista

- **WHEN** dos peticiones añaden a la vez dos álbumes distintos a la misma lista
- **THEN** ambas responden con éxito y la lista contiene los dos álbumes en posiciones distintas

#### Scenario: Dos guardados simultáneos de destacados

- **WHEN** dos peticiones guardan a la vez dos conjuntos distintos de destacados de la misma persona
- **THEN** el perfil queda con exactamente uno de los dos conjuntos, sin superar el máximo

### Requirement: Mantenimiento y retención

El proyecto SHALL ofrecer un job de mantenimiento (`pnpm run db:maintenance`) para ejecutar periódicamente fuera del tráfico
web, que SHALL: aplicar a todas las bandejas la retención de notificaciones (leídas de más de 90 días y cualquiera de más de
180), borrar sesiones vencidas, tokens vencidos de restablecimiento de contraseña, verificación de email y cambio de email,
alias de nombre de usuario vencidos y registros de compartir de más de 12 meses. El job SHALL informar cuántas filas borró de
cada tipo y SHALL poder correrse varias veces sin efecto adicional.

#### Scenario: Notificaciones de una bandeja que nadie abre

- **WHEN** una persona no abre su bandeja en meses y corre el job de mantenimiento
- **THEN** sus notificaciones leídas de más de 90 días y cualquiera de más de 180 días se borran

#### Scenario: Idempotente

- **WHEN** el job corre dos veces seguidas
- **THEN** la segunda ejecución no borra nada
