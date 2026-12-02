## MODIFIED Requirements

### Requirement: Los buscadores del onboarding comparten el motor del diálogo Añadir

Los buscadores de las dos puertas SHALL buscar con el mismo motor que el selector del diálogo «Añadir»: coincidencias locales primero y búsqueda completa después, cancelando la solicitud anterior al cambiar el texto o el tipo. Un filtro de categoría del buscador SHALL aplicarse a ambas fases. Un fallo de búsqueda SHALL comunicarse como error y SHALL NOT mostrarse como «Sin resultados». El estado de la búsqueda («Buscando…», sin resultados, error) SHALL anunciarse a los lectores de pantalla. Tras seguir, guardar o registrar un resultado, el campo SHALL vaciarse solo si su texto no cambió mientras se completaba la acción. Cada buscador SHALL funcionar como **combobox**: las flechas arriba y abajo recorren los resultados (el activo se resalta y se anuncia), Enter ejecuta la acción del resultado activo y Escape vacía el campo; sin un resultado activo, Enter no hace nada. Cada canción cuyas apariciones ya conoce el catálogo propio SHALL mostrar el álbum donde aparece y su año (prefiriendo un álbum de estudio), con su carátula, para distinguir versiones; obtener ese contexto SHALL NOT sumar solicitudes a MusicBrainz.

#### Scenario: Fallo de búsqueda

- **WHEN** la búsqueda falla en cualquiera de las dos puertas
- **THEN** el usuario ve un mensaje de error de búsqueda, no «Sin resultados»

#### Scenario: Cambiar el texto cancela la búsqueda anterior

- **WHEN** el usuario sigue escribiendo mientras una búsqueda completa está en curso
- **THEN** la solicitud anterior se aborta y solo cuenta el resultado de la consulta vigente

#### Scenario: Escribir mientras se guarda

- **WHEN** el usuario elige un artista para seguirlo y, antes de que el seguimiento se confirme, escribe otra búsqueda
- **THEN** al confirmarse el seguimiento, el campo conserva lo que escribió y sus resultados

#### Scenario: Elegir con el teclado

- **WHEN** el usuario escribe «in rainbows» en el paso 1, pulsa flecha abajo y Enter
- **THEN** el primer resultado se añade a su estantería sin usar el ratón

#### Scenario: Escape vacía el campo

- **WHEN** el campo tiene texto y el usuario pulsa Escape
- **THEN** el campo queda vacío y vuelven las sugerencias del paso

#### Scenario: Canción con su álbum

- **WHEN** la búsqueda de canciones devuelve «Bohemian Rhapsody» de Queen y el catálogo ya sabe que aparece en A Night at the Opera
- **THEN** la fila muestra «de A Night at the Opera · 1975» y la carátula de ese álbum

### Requirement: Resumen al terminar el onboarding

Al cerrar el onboarding con éxito, el sistema SHALL mostrar un resumen de lo hecho en el flujo, en lugar de redirigir de inmediato a Inicio: la **estantería** (las carátulas de los álbumes elegidos, como decoración) y las cifras de lo hecho (favoritos, artistas seguidos, escuchas registradas, elementos en Pendientes; solo las mayores que cero). El resumen SHALL tener una **única acción principal**, «Ir a Inicio», y una secundaria, «Ver mi perfil», y SHALL presentar el resto de las salidas como enlaces en una lista «También puedes»: primero elegir sus géneros en el perfil y valorar un disco, siempre; después explorar cuando esté activo y buscar gente. El onboarding SHALL cerrarse con «Terminar» en el último paso; la bienvenida SHALL NOT ofrecer otro botón que lo cierre antes («Terminar más tarde» sale sin cerrarlo).

#### Scenario: Resumen con lo hecho

- **WHEN** el usuario eligió 3 álbumes, siguió a 2 artistas, registró 1 escucha y guardó 2 elementos en Pendientes, y termina
- **THEN** ve «Todo listo» con las 3 carátulas de su estantería y las cifras 3 favoritos, 2 artistas seguidos, 1 escucha y 2 en Pendientes

#### Scenario: Terminar sin haber hecho nada

- **WHEN** el usuario salta los cuatro pasos sin elegir, seguir, registrar ni guardar nada y toca «Terminar»
- **THEN** el onboarding queda cerrado y el resumen no muestra estantería ni cifras

#### Scenario: Terminar antes del último paso

- **WHEN** el usuario eligió dos álbumes en el paso 1 y, en el paso 2, sale con «Terminar más tarde»
- **THEN** los dos álbumes siguen siendo favoritos y el onboarding sigue pendiente: solo «Terminar» en el último paso lo cierra

#### Scenario: Sin cierre antes del último paso

- **WHEN** el usuario está en el paso 2
- **THEN** no ve «Saltar por ahora» ni «Terminar ahora»; puede avanzar, volver, ir a otro paso o salir con «Terminar más tarde»

#### Scenario: Sugerencias de lo que falta

- **WHEN** el usuario terminó, haya registrado escuchas o no
- **THEN** el resumen sugiere elegir sus géneros y valorar un disco

#### Scenario: Una sola acción principal

- **WHEN** se muestra el resumen
- **THEN** «Ir a Inicio» es el único botón principal, «Ver mi perfil» lleva a su perfil y las demás salidas son enlaces dentro de la lista «También puedes», con las sugerencias personales antes que Explorar y Buscar gente

## ADDED Requirements

### Requirement: Cada paso aprovecha lo hecho en los anteriores

Los pasos SHALL ofrecer, antes de que la persona escriba, lo que se deduce de los pasos anteriores: el paso 2 SHALL proponer los artistas principales de sus álbumes favoritos que aún no sigue («De tu estantería»), obtenidos solo de la base propia; el paso 3, con el tipo Álbum y el campo vacío, SHALL ofrecer registrar los álbumes de su estantería que no registró; y el paso 4, con el tipo Álbum y el campo vacío, SHALL ofrecer guardar las sugerencias «Para empezar» que no están en su estantería ni en Pendientes.

#### Scenario: Artistas de la estantería

- **WHEN** el usuario eligió In Rainbows y EL MAL QUERER en el paso 1 y abre el paso 2
- **THEN** ve a Radiohead y ROSALÍA en «De tu estantería», cada uno con «Seguir»

#### Scenario: Artista ya seguido

- **WHEN** el usuario sigue a Radiohead desde «De tu estantería»
- **THEN** Radiohead pasa a «Tu radar» y sale de «De tu estantería»

#### Scenario: Registrar uno de la estantería

- **WHEN** el usuario abre el paso 3 con tres álbumes en su estantería y toca «Registrar» en uno
- **THEN** se crea la entrada de diario de ese álbum y deja de ofrecerse

#### Scenario: Populares en el paso 4

- **WHEN** el usuario abre el paso 4 sin escribir
- **THEN** ve sugerencias con «Guardar» que no incluyen los álbumes de su estantería
