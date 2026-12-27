# genre-pages Specification

## Purpose
Página pública de cada género (`/genre/<slug>`): cabecera con retratos y pestañas (Resumen, Subgéneros, Álbumes, Artistas, Listas) por `?tab=`, con sus migas y familias; el contenido de cada pestaña lo definen las capacidades `genre-page-*`.
## Requirements
### Requirement: Página de género

El sistema SHALL ofrecer la página pública `/{locale}/genre/<slug>` para cada género de estilo visible de la
taxonomía, identificado por su slug guardado (ADR 0023). La página SHALL tener una cabecera fija con el nombre del
género localizado y sus familias separadas por eje —«Suena a» las de sonido, «Escena» las escenas y «Otras formas» el resto, cada una
enlazada a `/explore?familia=<clave>` y sin filas vacías; «Suena a» se
omite si solo repetiría el nombre del género— y, debajo, sus pestañas: Resumen,
Subgéneros (si los tiene), Álbumes, Artistas y Listas. El contenido de cada pestaña SHALL ser el definido por las capacidades
`genre-page-overview`, `genre-page-subgenres`, `genre-page-catalog` y `genre-page-community`. Cada género relacionado SHALL enlazar a su propia
página. Un slug que no existe, no es un género de estilo (descriptor u oculto) o tiene formato inválido SHALL
responder 404. Un género sin escena propia SHALL mostrar además «Escenas donde suena»: las escenas de sus subgéneros, a cualquier
profundidad, que tengan algún artista en ellos y que Explorar muestre; sin ninguna, la fila SHALL omitirse. Un slug con mayúsculas SHALL redirigir al canónico en minúsculas.

#### Scenario: Género con subgéneros y música

- **WHEN** una persona abre `/es/genre/progressive-rock`
- **THEN** ve "rock progresivo", su familia Rock, las cinco pestañas y, en el Resumen, sus subgéneros con
  música enlazados, artistas y álbumes del género o de sus subgéneros

#### Scenario: Género sin música en el catálogo

- **WHEN** el género existe pero ningún artista ni álbum del catálogo lo tiene
- **THEN** la página muestra su cabecera, sus géneros relacionados y el mensaje "Todavía no hay música de este género en el
  catálogo", sin secciones vacías ni pestañas con listados vacíos

#### Scenario: Slug que no es un estilo

- **WHEN** una persona abre `/es/genre/instrumental` (descriptor) o `/es/genre/no-existe`
- **THEN** la respuesta es 404

#### Scenario: Slug con mayúsculas

- **WHEN** una persona abre `/es/genre/Shoegaze`
- **THEN** es redirigida a `/es/genre/shoegaze`

#### Scenario: Género de una escena

- **WHEN** una persona abre `/es/genre/k-pop`
- **THEN** la cabecera dice que suena a Pop, Electrónica, Hip hop y R&B, y que su escena es K-pop y Corea, en filas distintas

#### Scenario: Escenas donde suena

- **WHEN** una persona abre `/es/genre/pop` y en el catálogo hay artistas de K-pop, que es subgénero de pop
- **THEN** la cabecera muestra «Escenas donde suena» con K-pop y Corea, enlazada a `/explore?familia=korean`

#### Scenario: Escena que Explorar no muestra

- **WHEN** una escena tiene menos artistas que el mínimo de Explorar
- **THEN** no aparece en «Escenas donde suena»

### Requirement: Artistas de un género

La pestaña Artistas de la página de género SHALL listar, paginados, los artistas cuya lista de géneros semilla incluye
el género o uno de sus subgéneros y cuyo tipo es conocido. Cada artista SHALL mostrarse como una tarjeta con su foto
(o un reemplazo), su nombre enlazado, la cantidad de álbumes **del género** acreditados al artista en el catálogo (o
«Discografía sin explorar» cuando su discografía no se recorrió entera, aunque el catálogo conozca algunos álbumes suyos), su disco destacado y, con sesión, las marcas personales definidas en `genre-artist-discovery` (botón de seguir y
«Ya lo conoces»). El orden predeterminado SHALL ser por esa cantidad de álbumes y, a igualdad, por nombre.

Un artista sin foto (o con la foto retirada) SHALL mostrar en su lugar la carátula del disco que lo representa
(`coverUrl`, `add-artist-portrait-fallback`: la misma regla que su página, nunca Apariciones), dibujada como carátula a
su tamaño de miniatura y no como foto circular; solo sin ninguna carátula, el disco de reemplazo. Las carátulas de la
página se resuelven en lote.

#### Scenario: Orden de artistas

- **WHEN** dos artistas tienen el género y uno tiene más álbumes del género acreditados
- **THEN** ese artista aparece primero

#### Scenario: Álbumes del género, no totales

- **WHEN** un artista tiene 10 álbumes acreditados, de los cuales 2 son del género
- **THEN** su tarjeta dice "2 álbumes" y no "10"

#### Scenario: Artista con la discografía sin explorar

- **WHEN** un artista del género nunca tuvo su discografía recorrida
- **THEN** su tarjeta dice «Discografía sin explorar» y no «0 álbumes» ni una cantidad parcial

#### Scenario: Tarjeta con sesión

- **WHEN** una persona con sesión abre la pestaña Artistas
- **THEN** cada tarjeta muestra el botón Seguir o Siguiendo y, en los artistas conocidos que no sigue, «Ya lo conoces»

#### Scenario: Tarjeta sin sesión

- **WHEN** una persona sin sesión abre la pestaña Artistas
- **THEN** las tarjetas no muestran botón ni etiqueta personal, pero sí el disco destacado

### Requirement: Pestañas de la página de género

La página de género SHALL elegir su pestaña por el parámetro `?tab=` con los valores `subgenres`, `albums`, `artists` y `lists`;
sin parámetro, o con un valor desconocido, SHALL mostrar el Resumen. Una pestaña inválida SHALL NOT producir un 404.
Cada pestaña SHALL consultar y renderizar solo sus propios datos. Los parámetros de filtro (`q`, `tipo`, `decada`,
`sub`, `solo`, `orden`, `vista`, `page`) SHALL leerse solo en la pestaña que los usa y un valor inválido SHALL
reemplazarse por el predeterminado de esa pestaña. La pestaña activa SHALL indicarse de forma accesible
(`aria-current="page"`).

#### Scenario: Pestaña por defecto

- **WHEN** una persona abre `/es/genre/shoegaze` sin parámetros
- **THEN** ve el Resumen con la pestaña "Resumen" activa

#### Scenario: Pestaña desconocida

- **WHEN** una persona abre `/es/genre/shoegaze?tab=canciones`
- **THEN** ve el Resumen, con respuesta 200

#### Scenario: Filtro de otra pestaña

- **WHEN** una persona abre `/es/genre/shoegaze?tab=artists&tipo=studio`
- **THEN** el filtro `tipo` se ignora porque la pestaña Artistas no lo usa

### Requirement: Cabecera y migas de la página de género

La cabecera SHALL mostrar las migas Inicio › Explorar › {familia} › {género}, donde la familia es la primera del
género en el orden de la interfaz y enlaza a `/explore?familia=`; un género sin familia SHALL omitir ese tramo. SHALL
mostrar el nombre del género localizado como encabezado de nivel 1 y la acción Compartir. El título del documento SHALL incluir el nombre localizado.
En el Resumen, la cabecera SHALL mostrar además hasta 3 retratos de artistas del género, enlazados a su página y con su nombre, y la primera oración de su texto
de Wikipedia. Un género que da nombre a una familia SHALL usar primero los artistas elegidos a mano para esa familia en Explorar; los demás, el orden de
«Artistas de un subgénero» (`genre-page-subgenres`). Un retrato SHALL cumplir las mismas condiciones de foto y su autor y licencia SHALL estar en el desplegable
«Créditos de las fotos» al final del Resumen. Sin fotos, la cabecera SHALL mostrarse solo con texto. La oración SHALL mostrarse sin modificar, llevar un enlace a la
atribución y SHALL omitirse si supera 280 caracteres o no hay texto en el idioma de la ruta. Las demás pestañas SHALL usar una cabecera sin retratos ni oración.

#### Scenario: Migas con familia

- **WHEN** una persona abre un género de la familia Rock
- **THEN** las migas muestran Inicio, Explorar, Rock y el género, y Rock enlaza a `/explore?familia=rock`

#### Scenario: Género sin familia

- **WHEN** el género no pertenece a ninguna familia
- **THEN** las migas omiten el tramo de la familia

#### Scenario: Retratos del rock

- **WHEN** una persona abre rock y los tres elegidos a mano tienen foto utilizable
- **THEN** la cabecera los muestra en ese orden, con su nombre y su enlace

#### Scenario: Género sin fotos

- **WHEN** ningún artista del género tiene una foto utilizable
- **THEN** la cabecera muestra el nombre y la oración, sin huecos

#### Scenario: Oración larga

- **WHEN** la primera oración del texto tiene 340 caracteres
- **THEN** la cabecera no la muestra ni la recorta

#### Scenario: Sin texto en el idioma

- **WHEN** el género solo tiene texto en inglés y la ruta es en español
- **THEN** la cabecera no muestra ninguna oración

