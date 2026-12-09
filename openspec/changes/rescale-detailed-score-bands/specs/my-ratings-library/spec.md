## MODIFIED Requirements

### Requirement: Marca "Sin afinar"
Las entradas sin puntaje detallado SHALL mostrar, en los dos modos, la Ficha punteada del color del nivel de sus
estrellas, con "afinar" y la banda (`96–100` para 5★), que abre el selector para afinar en el lugar; ningún modo SHALL
mostrar un guion `—` en su lugar. La frase "Sin
afinar" NO SHALL repetirse como texto visible en cada entrada, y SHALL seguir en la etiqueta accesible del enlace de
la carátula del modo Gráfico. La marca SHALL existir solo en esta página.

#### Scenario: Fila sin puntaje
- **WHEN** una valoración de 4 estrellas no tiene puntaje detallado
- **THEN** su fila de la Lista muestra las estrellas y la Ficha punteada del color de Alto con "afinar" y
  "86–90", y al activarla se abre el selector con las cifras 86 a 90

#### Scenario: Carátula sin puntaje
- **WHEN** esa misma valoración se ve en el modo Muro
- **THEN** su carátula lleva la Ficha punteada del color de Alto con "afinar" y "86–90", y al activarla se
  abre el selector con las cifras 86 a 90

#### Scenario: Banda ancha
- **WHEN** una valoración de ½ estrella no tiene puntaje detallado
- **THEN** su Ficha muestra "1–20" y el selector ofrece las veinte cifras de 1 a 20
