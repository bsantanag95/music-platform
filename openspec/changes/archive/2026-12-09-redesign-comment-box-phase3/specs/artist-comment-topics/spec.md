## MODIFIED Requirements

### Requirement: Sección Comentarios en la página de artista
La página de artista SHALL mostrar al final una sección titulada "Comentarios" con un control de
filtro (Todos y un chip por tema) y, para quien tiene sesión, el formulario de `comment-box` con el
tema como grupo de opciones. Cada chip de tema SHALL mostrar la cantidad de comentarios raíz
visibles de ese tema (`topicCounts` del listado), y su nombre accesible SHALL incluirla; "Todos" no
lleva cifra, que ya está en el título. Las cifras SHALL actualizarse al publicar, borrar o bloquear.
El tema del formulario SHALL arrancar en `general`, o en el tema del chip activo si hay uno distinto
de "Todos", o en el tema del atajo del estado vacío si se abrió desde uno. Cada comentario SHALL
mostrar su tema. El control de filtro SHALL ocultarse cuando el filtro es "Todos" y el artista no
tiene comentarios. Las páginas de álbum y de canción SHALL mantener su sección de comentarios sin
chips, selector ni tema.

#### Scenario: Escribir desde un tema filtrado
- **WHEN** una persona con sesión tiene activo el chip "Para empezar" y abre el formulario
- **THEN** el tema elegido en el formulario es "Para empezar"

#### Scenario: Escribir sin filtro
- **WHEN** una persona con sesión abre el formulario con "Todos" activo
- **THEN** el tema elegido en el formulario es "General"

#### Scenario: Tema sin comentarios
- **WHEN** se activa un chip de un tema sin comentarios
- **THEN** se muestra un estado vacío propio de ese tema, no el de la lista completa, y los chips
  siguen visibles

#### Scenario: Artista sin comentarios
- **WHEN** una persona abre un artista sin comentarios con "Todos" activo
- **THEN** no ve el control de filtro por tema

#### Scenario: Chips con cifra
- **WHEN** un artista tiene 3 comentarios de "Para empezar", 6 de "Álbumes", 3 de "Canciones" y 2 "General"
- **THEN** los chips muestran esas cifras, el título dice «Comentarios · 14» y publicar uno en
  "Álbumes" deja ese chip en 7

#### Scenario: Álbum y canción sin cambios
- **WHEN** una persona abre un álbum o una canción
- **THEN** su sección de comentarios no muestra chips, selector ni etiqueta de tema
