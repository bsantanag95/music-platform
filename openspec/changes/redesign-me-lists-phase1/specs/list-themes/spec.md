## MODIFIED Requirements

### Requirement: Clasificar listas propias sin tema

`/me/lists` SHALL indicar, cuando existan, cuántas de las listas propias que muestra "Mis listas" no tienen tema, en una
sola línea cuyo tamaño no depende de cuántas sean. La indicación SHALL filtrar la página por esas listas al activarla y
SHALL desaparecer cuando ninguna lista propia quede sin tema. Cada tarjeta propia SHALL mostrar, debajo de sus datos, su
tema o la acción "Tema" si no tiene, y desde ahí SHALL poder elegirse uno de los diez temas en un selector que se abre de
a uno, sin abrir el formulario de edición. Asignar o cambiar el tema desde la tarjeta SHALL usar la misma modificación de
lista que la edición (`PATCH`). La tarjeta SHALL permanecer en su lugar al asignar un tema, también con el filtro "Sin
tema" activo, hasta que cambien los filtros o se vuelva a abrir la página. Si no se puede guardar, la tarjeta SHALL
conservar el tema anterior y mostrar el error. El sistema SHALL NOT sugerir ni preseleccionar un tema a partir del título.

#### Scenario: Clasificar una lista vieja

- **WHEN** una persona con tres listas sin tema pulsa "Tema" en la tarjeta de "Best AOR songs" y elige "Ranking personal"
- **THEN** la lista queda con `theme = 'personal_ranking'`, su tarjeta muestra ese tema y la página pasa a indicar dos sin
  tema

#### Scenario: Muchas listas sin tema

- **WHEN** una persona con doce listas sin tema abre `/me/lists`
- **THEN** ve "12 sin tema" en una línea, sin los temas desplegados por cada lista

#### Scenario: Ver solo las listas sin tema

- **WHEN** la persona pulsa "12 sin tema" y le pone un tema a la primera
- **THEN** la página muestra solo esas doce listas, y la primera sigue en su lugar con el tema elegido

#### Scenario: Cambiar un tema ya puesto

- **WHEN** la persona pulsa el tema "Otro" de una tarjeta y elige "Joyas ocultas"
- **THEN** la tarjeta pasa a mostrar "Joyas ocultas" sin salir de la página

#### Scenario: No se pudo guardar

- **WHEN** la modificación falla
- **THEN** la tarjeta conserva el tema que tenía y muestra un error

#### Scenario: Sin listas por clasificar

- **WHEN** todas las listas propias tienen tema
- **THEN** `/me/lists` no indica listas sin tema
