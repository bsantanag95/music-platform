## MODIFIED Requirements

### Requirement: Formato de la nota de la comunidad en las tarjetas de álbum
Las tarjetas de álbum que muestran la media de la comunidad —la pestaña «Mejor valorados» de Explorar y el riel de Inicio— SHALL
mostrarla en estrellas o en 1–100 según el formato elegido, con el selector Estrellas / 1–100 en el encabezado del riel de Inicio y dentro de la pestaña en
Explorar, donde SHALL NOT verse con otra pestaña activa. El
formato por defecto SHALL ser estrellas y SHALL ser el mismo que el de los demás listados, recordado en el navegador. En
1–100 la cifra SHALL ir sin «/100», con un punto del color del nivel de la nota. El selector SHALL actualizar todas las tarjetas de la
página a la vez.

#### Scenario: Cambio en Mejor valorados
- **WHEN** la persona elige 1–100 en el selector de «Mejor valorados»
- **THEN** cada tarjeta muestra su nota 1–100 en lugar de `★ 4,3` y la elección se recuerda al volver

#### Scenario: Formato compartido
- **WHEN** la persona eligió 1–100 en la discografía de un artista y abre Explorar
- **THEN** el selector de «Mejor valorados» ya está en 1–100
