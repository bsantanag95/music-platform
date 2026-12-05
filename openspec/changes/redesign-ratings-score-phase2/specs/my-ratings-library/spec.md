## ADDED Requirements

### Requirement: Filtro de valoraciones sin afinar
`GET /api/me/ratings` SHALL aceptar `untuned=true` para devolver solo las valoraciones sin puntaje 1–100,
combinable con los demás filtros, el orden y la paginación. Sin el parámetro SHALL comportarse como hoy. Cualquier
otro valor SHALL responder `400` con código `VALIDATION_ERROR`. `total`, `counts` y las facetas SHALL respetar el
filtro, igual que `items`. El filtro NO SHALL reflejarse en la URL de la página: lo usa la bandeja «Por afinar».

#### Scenario: Solo sin puntaje
- **WHEN** una persona con 14 valoraciones con puntaje y 21 sin puntaje pide `untuned=true&sort=best`
- **THEN** recibe solo las 21 sin puntaje, de más a menos estrellas, y `total` es 21

#### Scenario: Combinado con tipo
- **WHEN** pide `untuned=true&type=recording`
- **THEN** recibe solo canciones sin puntaje

#### Scenario: Valor inválido
- **WHEN** pide `untuned=yes`
- **THEN** la API responde `400` con código `VALIDATION_ERROR`

### Requirement: Faceta de la escala
La respuesta de `GET /api/me/ratings` SHALL incluir `facets.scale`, calculada con **todos** los filtros vigentes
(como `items` y `total`): `scores`, la lista de valores de puntaje usados `{ value, count }` de menor a mayor y solo
con `count` mayor que 0; `levels`, la cantidad por cada uno de los siete niveles (`veryHigh` … `veryLow`, con 0 si no
hay), donde una valoración sin puntaje cuenta en el nivel de su banda de estrellas; y `untuned`, la cantidad sin
puntaje. SHALL cumplirse que la suma de `levels` y la suma de `scores` más `untuned` son iguales a `total`. La faceta
SHALL salir de la misma consulta agrupada que `facets.stars` y `facets.types`, sin agregar consultas por pedido.
`facets.years`, `facets.stars`, `facets.types`, `total`, `counts` e `items` NO SHALL cambiar.

#### Scenario: Puntajes y niveles
- **WHEN** una persona tiene puntajes 99, 86, 86 y 72 y dos valoraciones de 3★ sin puntaje
- **THEN** `scores` es `[{72,1},{86,2},{99,1}]`, `levels` trae veryHigh 1, high 2, upperMid 1, lowerMid 2 y el resto
  0, y `untuned` es 2

#### Scenario: Respeta el filtro de estrellas
- **WHEN** filtra por 5 estrellas
- **THEN** `facets.scale` cuenta solo las de 5★, mientras `facets.stars` sigue reportando todos los valores

#### Scenario: Biblioteca vacía
- **WHEN** una persona sin valoraciones pide la lista
- **THEN** `scores` es vacío, los siete niveles valen 0 y `untuned` es 0

### Requirement: Bandeja «Por afinar»
`/me/ratings` SHALL mostrar, entre «Tu escala» y la barra de filtros, una bandeja plegable «Por afinar» con la
cantidad de valoraciones sin puntaje del conjunto visible. SHALL estar cerrada por defecto, abrirse y cerrarse desde
su encabezado (un botón con `aria-expanded`) o desde el contador de «Tu escala», y ocultarse cuando no hay nada sin
afinar. Al abrirse SHALL pedir y mostrar hasta seis valoraciones sin puntaje del conjunto visible, de más a menos
estrellas, cada una con su carátula, título y artista (que enlazan a su ficha), sus estrellas y las diez cifras de
la banda que permiten sus estrellas. Elegir una cifra SHALL guardar estrellas y puntaje; al guardar, la valoración
SHALL salir de la bandeja, actualizarse en la lista si está cargada (sin reordenar), ajustar «Tu escala» aunque no
esté cargada, anunciarse en la región de estado de la página y dejar su lugar a la siguiente sin puntaje. El foco
SHALL pasar a la primera cifra de la tarjeta siguiente o, si no queda ninguna, al encabezado. Si guardar falla, la
tarjeta SHALL quedar con el aviso «No pudimos guardar el puntaje» (`role="alert"`) y nada cambia. La bandeja no
pide nada mientras está cerrada.

#### Scenario: Abrir la bandeja
- **WHEN** una persona con 21 valoraciones sin puntaje abre «Por afinar»
- **THEN** ve las seis de más estrellas, cada una con las diez cifras de su banda (p. ej. 91 a 100 para 5★)

#### Scenario: Afinar desde la bandeja
- **WHEN** elige 96 en una valoración de 5★
- **THEN** se guardan 5★ y 96, la tarjeta sale, entra la séptima, el contador baja a 20, la Ficha de esa valoración
  en el muro muestra 96 y la lista no cambia de orden

#### Scenario: Desde el contador
- **WHEN** pulsa «21 sin afinar» en «Tu escala»
- **THEN** la bandeja se abre y recibe el foco

#### Scenario: Respeta los filtros
- **WHEN** filtra por tipo «Álbumes» y abre la bandeja
- **THEN** la bandeja muestra solo álbumes sin puntaje

#### Scenario: Falla al guardar
- **WHEN** guardar el puntaje falla
- **THEN** la tarjeta sigue en la bandeja con el aviso y ni la lista ni «Tu escala» cambian

#### Scenario: Nada por afinar
- **WHEN** todas las valoraciones del conjunto visible tienen puntaje
- **THEN** la bandeja no aparece
