## ADDED Requirements

### Requirement: Formato de la nota de la comunidad en las tarjetas de álbum
Las tarjetas de álbum que muestran la media de la comunidad —el riel «Mejor valorados» de Explorar y de Inicio— SHALL
mostrarla en estrellas o en 1–100 según el formato elegido, con el selector Estrellas / 1–100 en el encabezado del riel. El
formato por defecto SHALL ser estrellas y SHALL ser el mismo que el de los demás listados, recordado en el navegador. En
1–100 la cifra SHALL ir sin «/100», con un punto del color del nivel de la nota. El selector SHALL actualizar todas las tarjetas de la
página a la vez.

#### Scenario: Cambio en Mejor valorados
- **WHEN** la persona elige 1–100 en el encabezado de «Mejor valorados»
- **THEN** cada tarjeta muestra su nota 1–100 en lugar de `★ 4,3` y la elección se recuerda al volver

#### Scenario: Formato compartido
- **WHEN** la persona eligió 1–100 en la discografía de un artista y abre Explorar
- **THEN** el selector de «Mejor valorados» ya está en 1–100

### Requirement: Formato de la nota de la comunidad en los resultados de búsqueda
Los resultados de búsqueda de álbumes (respuesta destacada, lista y tabla de la búsqueda avanzada) SHALL mostrar la media de la
comunidad en el formato elegido, con el mismo selector sobre los resultados cuando algún álbum tiene nota. Con menos de 5
valoraciones no se muestra media en ningún formato.

#### Scenario: Resultado con nota
- **WHEN** un álbum de los resultados tiene 12 valoraciones y nota 88, y el formato es 1–100
- **THEN** su línea muestra «88 · 12 valoraciones» con el punto de color del nivel

#### Scenario: Álbum bajo el umbral
- **WHEN** un álbum de los resultados tiene 3 valoraciones
- **THEN** no muestra media ni nota en ningún formato
