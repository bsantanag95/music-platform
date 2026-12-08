## MODIFIED Requirements

### Requirement: Edición en la fila
Cada entrada SHALL permitir abrir el diálogo de puntaje (`album-personal-panel`) con su
valoración, que permite afinar el puntaje, destacar o quitar de destacadas y borrar la nota. En
la fila del modo Lista, desde `sm`, SHALL además permitir cambiar las estrellas con el control de selección
de estrellas de `rating-display`; en el muro y en la Lista del teléfono las estrellas SHALL cambiarse
solo desde el diálogo. En los dos modos, una entrada sin puntaje SHALL permitir además afinar en
el lugar: su Ficha abre un selector con las diez cifras de la banda de sus estrellas (`91`…`100` para
5★); elegir una SHALL guardar ese puntaje con las mismas estrellas sin abrir el diálogo, y el selector
SHALL ofrecer "Más opciones" para abrir el diálogo completo. Si el guardado falla, el selector SHALL
seguir abierto con un aviso de error accesible y la entrada SHALL quedar como estaba. Escape o un clic
fuera SHALL cerrarlo y devolver el foco a la Ficha. Cambiar las estrellas SHALL conservar el puntaje solo si sigue siendo
coherente; si no, SHALL guardarse sin puntaje y avisar de forma accesible cuál se quitó. Tras
editar, la entrada SHALL actualizarse en el lugar sin reordenarse hasta que se cambie el orden o
los filtros, o se recargue la página. Borrar la nota SHALL quitar la entrada y actualizar el total
y el contador de su tipo.

#### Scenario: Cambiar estrellas conserva un puntaje coherente
- **WHEN** una persona con 4,5★ · 86 cambia las estrellas a 4,5 (sin cambio) o a 5★
- **THEN** con 4,5 nada cambia, y con 5★ se guarda sin puntaje y se avisa que se quitó el 86

#### Scenario: Afinar desde la fila
- **WHEN** la persona abre el diálogo desde la Ficha de una fila de la Lista de 4★ y guarda 76
- **THEN** la fila muestra 4 estrellas y la Ficha 76 en el color de Medio alto, sin cambiar de posición

#### Scenario: Afinar desde la pared
- **WHEN** la persona abre el diálogo desde la Ficha de una carátula con puntaje del modo Muro y guarda 76
- **THEN** la Ficha de esa carátula muestra 76 con el color de su nivel, sin cambiar de posición

#### Scenario: Afinar en el lugar
- **WHEN** la persona activa la Ficha punteada de una carátula de 5★ sin puntaje y elige 94
- **THEN** se guarda 5★ con puntaje 94 sin abrir el diálogo, la Ficha muestra 94 con el color de Muy alto, la
  entrada no cambia de posición y el foco vuelve a la Ficha

#### Scenario: Falla al afinar en el lugar
- **WHEN** la persona elige una cifra y el guardado falla
- **THEN** el selector sigue abierto con el aviso "No pudimos guardar el puntaje" y la Ficha sigue punteada

#### Scenario: Más opciones
- **WHEN** la persona elige "Más opciones" en el selector
- **THEN** el selector se cierra y se abre el diálogo de puntaje de esa valoración

#### Scenario: Borrar desde la fila
- **WHEN** la persona confirma "Borrar nota" desde el diálogo de una fila
- **THEN** la fila desaparece y el total baja en uno

### Requirement: Marca "Sin afinar"
Las entradas sin puntaje detallado SHALL mostrar, en los dos modos, la Ficha punteada del color del nivel de sus
estrellas, con "afinar" y la banda (`91–100`), que abre el selector para afinar en el lugar; ningún modo SHALL
mostrar un guion `—` en su lugar. La frase "Sin
afinar" NO SHALL repetirse como texto visible en cada entrada, y SHALL seguir en la etiqueta accesible del enlace de
la carátula del modo Gráfico. La marca SHALL existir solo en esta página.

#### Scenario: Fila sin puntaje
- **WHEN** una valoración de 4 estrellas no tiene puntaje detallado
- **THEN** su fila de la Lista muestra las estrellas y la Ficha punteada del color de Medio alto con "afinar" y
  "71–80", y al activarla se abre el selector con las cifras 71 a 80

#### Scenario: Carátula sin puntaje
- **WHEN** esa misma valoración se ve en el modo Muro
- **THEN** su carátula lleva la Ficha punteada del color de Medio alto con "afinar" y "71–80", y al activarla se
  abre el selector con las cifras 71 a 80

### Requirement: Fallo al cambiar las estrellas desde la fila
Si guardar las estrellas desde la fila del modo Lista falla, la fila SHALL mostrar un aviso
accesible (`role="alert"`) con el mensaje de error de guardado, SHALL conservar las estrellas
anteriores y SHALL permitir reintentar; el aviso SHALL desaparecer al reintentar. El error NO SHALL
ignorarse en silencio.

#### Scenario: Falla el guardado
- **WHEN** la persona cambia las estrellas de una fila de 4★ a 5★ y el guardado falla
- **THEN** la fila sigue mostrando 4★ y aparece el aviso "No pudimos guardar el cambio. Intenta de nuevo."

#### Scenario: Reintentar quita el aviso
- **WHEN** tras el fallo la persona vuelve a elegir estrellas
- **THEN** el aviso desaparece mientras se guarda, y reaparece solo si vuelve a fallar
