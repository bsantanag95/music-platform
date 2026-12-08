## MODIFIED Requirements

### Requirement: Riel de contexto

Desde un ancho de 1024px, `/activity` SHALL mostrar junto al feed un riel lateral, sin
reducir la columna del feed por debajo de su ancho de lectura. En anchos menores, el riel
SHALL mostrarse después de la lista, salvo los módulos que van dentro del feed (ver más abajo). El riel SHALL contener:

- **"Con más conversación esta semana"**: hasta 5 álbumes con al menos 2 personas distintas
  que, en los últimos 7 días, los valoraron, comentaron (sin contar respuestas) o reseñaron,
  aplicando las mismas reglas de visibilidad que "Recientes" (perfil público, cuenta activa,
  contenido no moderado, sin bloqueo con el lector). Se ordenan por personas distintas, y a
  igualdad por la actividad más reciente. Cada álbum SHALL mostrar su carátula, su título y su
  artista; la cantidad de personas SHALL mostrarse solo desde 5, como en el resto de las cifras
  de comunidad. Si no hay ningún álbum que cumpla el umbral, el módulo SHALL NOT mostrarse y
  SHALL NOT completarse con otros álbumes. El módulo SHALL NOT mostrar quiénes son esas personas.
- **"Sigue a más gente"**: con sesión, solo cuando la persona sigue a menos de 3 usuarios,
  con un enlace a `/users`; sin sesión, una invitación a crear una cuenta que nombra lo que la cuenta permite: valorar con estrellas o con
  un puntaje de 1 a 100, escribir reseñas y comentar discos, y seguir a otras personas.

Por debajo de 1024px, "Con más conversación esta semana" SHALL mostrarse dentro de la lista del panel activo, como una tira horizontal
después de su cuarta fila (o al final de la lista si tiene menos), y SHALL NOT repetirse después de la lista. Sin sesión, la invitación a
crear una cuenta SHALL mostrarse dentro de la lista después de su octava fila (o al final si tiene menos), en una versión compacta, y SHALL
NOT repetirse después de la lista. Desde 1024px ninguno de los dos SHALL aparecer dentro de la lista.

#### Scenario: Álbum con conversación

- **WHEN** cinco personas con perfil público valoraron o reseñaron el mismo álbum en los
  últimos 7 días
- **THEN** el álbum aparece en "Con más conversación esta semana" con "5 personas"

#### Scenario: Cifra chica sin mostrar

- **WHEN** tres personas valoraron el mismo álbum en los últimos 7 días
- **THEN** el álbum aparece en el riel, pero sin la cantidad de personas

#### Scenario: Una sola persona no alcanza

- **WHEN** una sola persona comentó cinco veces un álbum esta semana
- **THEN** ese álbum no aparece en el módulo

#### Scenario: Bloqueo en el riel

- **WHEN** el lector bloqueó a una de las personas que comentaron un álbum
- **THEN** esa persona no cuenta para ese lector, y si el álbum queda por debajo de 2
  personas no aparece

#### Scenario: Persona que ya sigue a mucha gente

- **WHEN** una persona con sesión que sigue a 10 usuarios abre `/activity`
- **THEN** no ve la tarjeta "Sigue a más gente"

#### Scenario: Conversación dentro del feed en el teléfono

- **WHEN** en un viewport de 390px «Recientes» tiene 10 filas y hay álbumes con conversación esta semana
- **THEN** la tira «Con más conversación esta semana» aparece entre la cuarta y la quinta fila, y no se repite después de la lista

#### Scenario: Lista corta

- **WHEN** en un viewport de 390px la lista tiene 2 filas y hay álbumes con conversación
- **THEN** la tira aparece después de la segunda fila

#### Scenario: Invitación dentro del feed sin sesión

- **WHEN** una persona sin sesión recorre «Recientes» en un viewport de 390px
- **THEN** ve la invitación compacta a crear una cuenta después de la octava fila, y no otra vez después de la lista

#### Scenario: Escritorio sin bloques en el feed

- **WHEN** se abre `/activity` en un viewport de 1440px
- **THEN** «Con más conversación» y la invitación están en el riel lateral y no dentro de la lista

#### Scenario: Invitación del riel con beneficios

- **WHEN** una persona sin sesión abre `/activity` en un viewport de 1440px
- **THEN** la tarjeta del riel lista valorar (estrellas o 1 a 100), reseñar y comentar, y seguir a otras personas, con «Crear cuenta»
