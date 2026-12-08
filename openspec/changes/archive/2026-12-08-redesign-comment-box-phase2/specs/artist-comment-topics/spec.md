## MODIFIED Requirements

### Requirement: Sección Comentarios en la página de artista
La página de artista SHALL mostrar al final una sección titulada "Comentarios" con un control de
filtro (Todos y un chip por tema) y, para quien tiene sesión, el formulario de `comment-box` con el
tema como grupo de opciones. El tema del formulario SHALL arrancar en `general`, o en el tema del
chip activo si hay uno distinto de "Todos", o en el tema del atajo del estado vacío si se abrió desde
uno. Cada comentario SHALL mostrar su tema. El control de filtro SHALL ocultarse cuando el filtro es
"Todos" y el artista no tiene comentarios. Las páginas de álbum y de canción SHALL mantener su
sección de comentarios sin chips, selector ni tema.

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

#### Scenario: Álbum y canción sin cambios
- **WHEN** una persona abre un álbum o una canción
- **THEN** su sección de comentarios no muestra chips, selector ni etiqueta de tema
