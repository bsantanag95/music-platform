## MODIFIED Requirements

### Requirement: Panel de destacadas en la consola editorial

La consola `/admin` SHALL ofrecer un panel "Destacadas en Explorar" visible para quien tenga
`editorial.author`, que liste las colecciones con fila en `user_list_featured` en **una sola secuencia**, en el mismo
orden que el riel público, cada fila con su origen (curada o automática), su familia, su orden, su peso, su vigencia y
si está actualmente en el riel. El panel SHALL NOT dividir las destacadas en dos grupos con órdenes separados: el
orden es uno solo y el estado "dentro del tope" de cada fila SHALL evaluarse contra el tope único del riel de
`/explore`, contando curadas y generadas juntas; ese tope SHALL ser
el número de tarjetas que la portada muestra de verdad (6). Una colección que la portada deja fuera porque su plantilla ya tiene su propia sección SHALL llevar un
estado propio, distinto de "fuera del tope", SHALL NOT contar para el tope y SHALL seguir en la secuencia y poder ordenarse. El origen de cada fila SHALL seguir visible, porque es lo que dice a
quien edita qué sobreescribirá la próxima corrida de la plantilla. La distinción entre lo manual y lo automático
SHALL seguir viviendo en las pestañas de la consola ("Destacadas en Explorar" y "Generadas automáticamente"). Las
acciones de escritura del panel SHALL requerir `editorial.publish`; el servidor SHALL
rechazarlas con `403` si falta, aunque la UI las oculte.

#### Scenario: Curador solo con autoría

- **WHEN** una persona con `editorial.author` y sin `editorial.publish` abre el panel
- **THEN** ve la lista de destacadas sin controles de escritura, y una llamada directa de escritura
  recibe `403`

#### Scenario: Administración

- **WHEN** una persona con `editorial.publish` abre el panel
- **THEN** ve los controles para destacar, quitar, reordenar y programar

#### Scenario: Dos grupos

- **WHEN** hay filas curadas y generadas
- **THEN** el panel las muestra en una sola secuencia, cada fila rotulada con su origen, y el estado "dentro del
  tope" se evalúa contra el tope único del riel, contando curadas y generadas juntas

#### Scenario: Colección con sección propia

- **WHEN** la colección de `new-releases` está vigente y es la primera de la secuencia
- **THEN** su fila dice que tiene su propia sección en Explorar, y las seis siguientes que cumplen aparecen dentro del tope

#### Scenario: El tope es lo que se ve

- **WHEN** hay ocho colecciones vigentes que la portada puede mostrar
- **THEN** el panel marca seis dentro del tope y dos fuera, las mismas que se ven y no se ven en `/explore`
