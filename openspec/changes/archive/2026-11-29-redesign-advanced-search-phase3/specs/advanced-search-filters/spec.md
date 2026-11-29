## MODIFIED Requirements

### Requirement: Barra de criterios con el formulario recogido

Con una búsqueda en curso, `/search/advanced` SHALL mostrar sobre los resultados una pastilla por criterio activo (un
rango es una pastilla; cada país y cada tipo de lanzamiento, una) y **Quitar todo**, que lleva a la pestaña sin campos.
Cada pastilla SHALL ser un enlace a la misma búsqueda sin ese criterio (quitar un texto quita también su coincidencia
exacta); quitar el último criterio SHALL llevar a la pestaña sin campos. Desde `lg`, los filtros SHALL verse siempre
abiertos en su columna y SHALL NOT recogerse. Por debajo de `lg`, los filtros SHALL NOT verse en la página: la barra SHALL
empezar con un botón **Filtros · N**, donde N es la cantidad de criterios de la búsqueda en curso sin contar el campo
principal, que abre la hoja de filtros con los valores de la URL. Sin búsqueda, por debajo de `lg` la barra SHALL mostrar
solo **Filtros**.

#### Scenario: Buscar en escritorio
- **WHEN** una persona en 1440 px busca grupos de Chile con inicio entre 1980 y 1989
- **THEN** ve la columna de filtros abierta, con Tipo de artista, Origen y Época desplegados, y a su derecha las pastillas
  "Grupo", "Chile" e "Inicio 1980–1989", **Quitar todo** y los resultados

#### Scenario: Buscar recoge el formulario
- **WHEN** una persona en 390 px hace la misma búsqueda
- **THEN** ve el campo Nombre, la barra con **Filtros · 3**, las pastillas y **Quitar todo**, y los resultados debajo, sin
  los filtros

#### Scenario: Quitar un criterio
- **WHEN** una persona pulsa la pastilla "Chile" en esa búsqueda
- **THEN** la página navega a la misma búsqueda sin `country=CL`

#### Scenario: Quitar todo
- **WHEN** una persona pulsa **Quitar todo**
- **THEN** la página navega a la pestaña Artistas sin campos

#### Scenario: Editar
- **WHEN** una persona en 390 px pulsa **Filtros · 3**
- **THEN** la hoja de filtros se abre con los campos de la búsqueda en curso

### Requirement: Envío fijo en móvil con cantidad de criterios

El pie de los filtros SHALL mostrar cuántos criterios tiene el formulario, incluido el campo principal, contados como en
la barra de criterios. La cifra SHALL actualizarse al cambiar cualquier campo, también el principal. Junto a la cifra, el
pie SHALL ofrecer **Aplicar**, que envía el formulario, y con algún criterio, **Quitar todo**. Sin criterios, la cifra
SHALL NOT verse (solo la anuncian los lectores de pantalla) y el pie SHALL NOT ofrecer **Quitar todo**. Desde `lg`, el pie
SHALL quedar visible al final de la columna de filtros aunque sus secciones se desplacen. Por debajo de `lg` SHALL quedar
visible al final de la hoja de filtros aunque sus secciones se desplacen.

#### Scenario: Contar criterios
- **WHEN** una persona en Artistas elige Grupo, agrega Chile y escribe 1980 en "desde"
- **THEN** el pie dice "3 criterios"

#### Scenario: Contar el campo principal
- **WHEN** una persona escribe un nombre en el campo principal
- **THEN** la cifra del pie suma ese criterio

#### Scenario: Sin criterios
- **WHEN** una persona abre una pestaña con el formulario vacío
- **THEN** el pie muestra solo **Aplicar**

## ADDED Requirements

### Requirement: Hoja de filtros en el teléfono

Por debajo de `lg`, **Filtros** SHALL abrir los filtros como una hoja modal desde el borde inferior, de hasta el 85 % del
alto visible, con el título **Filtros**, un botón para cerrar, las secciones con desplazamiento propio y el pie con
**Aplicar**. La hoja SHALL ser el mismo formulario que la columna de escritorio. Mientras está abierta, el foco SHALL
quedar dentro de la hoja y la página de fondo SHALL NOT desplazarse. La hoja SHALL cerrarse con Escape, con el botón de
cerrar o pulsando fuera de ella, y al cerrarse el foco SHALL volver a **Filtros**. Una sugerencia de la búsqueda amplia
SHALL abrir la hoja con el foco en su campo. Sin JavaScript, **Filtros** SHALL abrir la hoja igualmente y **Aplicar**
SHALL enviar el formulario. Si la ventana pasa a `lg` con la hoja abierta, la hoja SHALL cerrarse y los filtros SHALL verse
en su columna.

#### Scenario: Abrir y aplicar
- **WHEN** una persona en 390 px pulsa **Filtros**, marca Grupo y pulsa **Aplicar**
- **THEN** la URL lleva `artistType=group`, la hoja se cierra y la barra dice **Filtros · 1**

#### Scenario: Cerrar con Escape
- **WHEN** una persona abre la hoja y pulsa Escape
- **THEN** la hoja se cierra, nada se envía y el foco vuelve a **Filtros**

#### Scenario: Foco atrapado
- **WHEN** una persona con la hoja abierta pulsa Tab desde **Aplicar**
- **THEN** el foco pasa al botón de cerrar de la hoja, no a la página de fondo

#### Scenario: Sugerencia
- **WHEN** una persona en 390 px busca en Álbumes solo "Directos y otros" y pulsa la sugerencia "Artista"
- **THEN** la hoja se abre con la sección Artista desplegada y el foco en su campo

#### Scenario: Sin JavaScript
- **WHEN** una persona sin JavaScript en 390 px pulsa **Filtros**, marca Grupo y pulsa **Aplicar**
- **THEN** la hoja se ve abierta y la URL resultante lleva `artistType=group`

### Requirement: Atajos de década

Bajo el rango de año de nacimiento o formación (Artistas) y el de año de lanzamiento (Álbumes), el formulario SHALL ofrecer
atajos de década (60s, 70s, 80s, 90s, 2000s, 2010s, 2020s). Un atajo SHALL llenar desde y hasta con el primer y el último
año de la década. Un atajo SHALL verse marcado (y anunciarse como pulsado) cuando desde y hasta coinciden exactamente con
su década, y pulsado de nuevo SHALL vaciar el rango. Los atajos SHALL actualizar la cifra de criterios como si se hubiera
escrito el rango, y SHALL NOT mostrarse sin JavaScript.

#### Scenario: Elegir una década
- **WHEN** una persona en Artistas pulsa 80s bajo "Año de formación"
- **THEN** desde dice 1980, hasta dice 1989, el atajo 80s queda marcado y el pie suma un criterio

#### Scenario: Década desde la URL
- **WHEN** una persona abre `/search/advanced?type=album&yearFrom=1990&yearTo=1999`
- **THEN** el atajo 90s de Año de lanzamiento se ve marcado

#### Scenario: Quitar la década
- **WHEN** una persona pulsa de nuevo el atajo 80s marcado
- **THEN** desde y hasta quedan vacíos y ningún atajo está marcado

#### Scenario: Rango que no es una década
- **WHEN** una persona escribe 1985 en desde y 1989 en hasta
- **THEN** ningún atajo se ve marcado
