# album-page-layout Specification

## Purpose
Definir la estructura de la página de álbum como ficha de biblioteca: portada con la carátula, pestañas, franja de discografía y comentarios separados de las reseñas.
## Requirements
### Requirement: Zonas de la página de álbum

La página de álbum SHALL organizarse, de arriba hacia abajo, en: la portada a todo el ancho con la miga de pan y Compartir, la
carátula en su funda, la identidad (tipo de obra y año, título, artistas), la ficha, el bloque de comunidad y la acción principal (el
botón «Valorar este disco» sin sesión o el panel "Tu relación" con sesión); la barra de pestañas; el contenido de la pestaña activa;
la franja de discografía del artista; y los comentarios. El contenido SHALL usar el mismo ancho máximo que el resto del sitio (88rem).
La portada SHALL tener de fondo la propia carátula desenfocada (solo color) o, sin carátula, un disco dibujado; ese fondo SHALL ser
decorativo. En escritorio la acción principal SHALL ocupar una columna a la derecha de la portada, de modo que las pestañas y su
contenido usen el ancho completo. La carátula SHALL mostrarse como máximo a 250 px de lado, con un disco de vinilo decorativo
asomando detrás. Cuando el panel lateral crece (por ejemplo, al abrir el selector de listas), la identidad, la ficha y el bloque de
comunidad SHALL conservar su espaciado vertical y SHALL NOT separarse para acompañar la altura del panel. En móvil la carátula SHALL
mostrarse primero, a media anchura, y la primera canción SHALL NOT quedar más abajo que con la cabecera anterior.

#### Scenario: Escritorio

- **WHEN** una persona abre un álbum en un viewport de escritorio
- **THEN** la portada muestra la carátula con el vinilo asomando, la identidad, la ficha y la comunidad junto a la acción principal,
  y la tracklist ocupa el ancho completo bajo las pestañas

#### Scenario: Móvil

- **WHEN** una persona abre un álbum en un viewport móvil
- **THEN** las zonas se apilan en este orden: carátula, identidad, ficha, comunidad, acción principal, pestañas, contenido de la
  pestaña, discografía y comentarios, sin desbordamiento horizontal de la página

#### Scenario: Panel lateral expandido

- **WHEN** un usuario abre el selector de listas en escritorio y el panel supera la altura de la columna central
- **THEN** título, ficha y comunidad quedan juntos arriba y el espacio sobrante queda debajo de ellos

#### Scenario: Álbum sin carátula

- **WHEN** una persona abre un álbum sin carátula
- **THEN** la portada muestra el disco dibujado de fondo y la funda con el relleno del disco, sin imagen rota

### Requirement: Pestañas de contenido

La página SHALL ofrecer las pestañas Canciones, Créditos, Ediciones y Reseñas, en ese
orden. Canciones SHALL ser siempre la pestaña activa al llegar a la página sin pestaña
explícita. Solo la pestaña Reseñas SHALL mostrar un contador (cantidad de reseñas
visibles), escrito tras el nombre sin paréntesis, y solo cuando hay al menos una reseña. Una pestaña sin contenido que mostrar
SHALL ocultarse, salvo Canciones y Reseñas. La página SHALL NOT ofrecer una pestaña de
notas adicionales.

#### Scenario: Llegada a la página

- **WHEN** una persona abre `/{locale}/album/{id}`
- **THEN** la pestaña activa es Canciones, sin importar cuántas reseñas tenga el álbum

#### Scenario: Contador de reseñas

- **WHEN** el álbum tiene 17 reseñas visibles
- **THEN** la pestaña se rotula "Reseñas 17" y ninguna otra pestaña muestra contador

#### Scenario: Pestaña sin contenido

- **WHEN** el álbum no tiene créditos de personal registrados
- **THEN** la pestaña Créditos no se muestra

#### Scenario: Sin reseñas

- **WHEN** el álbum no tiene reseñas visibles
- **THEN** la pestaña se rotula "Reseñas", sin "0"

### Requirement: Pestañas enlazables

Cada pestaña SHALL tener una URL propia locale-aware, de modo que abrir esa URL muestre la
página con la pestaña activa, que el historial del navegador recorra los cambios de
pestaña y que el contenido de cada pestaña se entregue renderizado desde el servidor.
Cambiar de pestaña SHALL NOT volver a ingerir el tracklist ni recargar la cabecera.

#### Scenario: Enlace directo a Reseñas

- **WHEN** una persona abre la URL de la pestaña Reseñas de un álbum
- **THEN** la página se muestra con la pestaña Reseñas activa y la cabecera completa

#### Scenario: Botón atrás

- **WHEN** una persona pasa de Canciones a Reseñas y pulsa "atrás" en el navegador
- **THEN** vuelve a la pestaña Canciones del mismo álbum

### Requirement: Comentarios fuera de las pestañas

Los comentarios del álbum SHALL mostrarse al final de la página, después de la franja de
discografía, fuera de la barra de pestañas y visibles con cualquier pestaña activa.

#### Scenario: Comentarios con otra pestaña activa

- **WHEN** la pestaña activa es Ediciones
- **THEN** los comentarios siguen visibles al final de la página

### Requirement: Franja de discografía

La página SHALL mostrar, bajo el contenido de las pestañas, una franja con los álbumes del
artista principal ordenados por fecha de lanzamiento, con el álbum actual resaltado y
enlaces directos al álbum anterior y al siguiente cuando existan. Su título SHALL usar la misma escala que el de los
comentarios.

#### Scenario: Álbum intermedio

- **WHEN** el álbum tiene uno anterior y uno posterior en la discografía del artista
- **THEN** la franja enlaza a ambos y resalta el álbum actual

#### Scenario: Primer álbum

- **WHEN** el álbum es el primero de la discografía
- **THEN** la franja no muestra enlace al anterior

### Requirement: Barra de pestañas fija y sin desborde visible

La barra de pestañas SHALL quedar fija bajo el encabezado del sitio al desplazarse por la
página, como en la página de artista. Cuando las pestañas no caben en el ancho disponible,
la barra SHALL desplazarse en horizontal sin mostrar la barra de desplazamiento del sistema,
SHALL desvanecer el borde por el que quedan pestañas ocultas y SHALL mostrar la pestaña
activa al cargar. Cuando todas caben, ninguna pestaña SHALL aparecer desvanecida. La página
SHALL NOT desplazarse en horizontal.

#### Scenario: Desplazamiento por la tracklist

- **WHEN** una persona baja por la pestaña Canciones más allá de la cabecera
- **THEN** la barra de pestañas sigue visible bajo el encabezado del sitio

#### Scenario: Pestañas en 375 px

- **WHEN** una persona abre un álbum con las cuatro pestañas en 375 px
- **THEN** no se ve barra de desplazamiento bajo las pestañas y el borde con pestañas ocultas se ve desvanecido

#### Scenario: Pestaña activa fuera de la vista

- **WHEN** una persona abre la URL de la pestaña Reseñas en 375 px
- **THEN** la pestaña Reseñas aparece completa dentro de la barra

### Requirement: Comentarios con ancho de lectura

Los comentarios del álbum SHALL limitarse al mismo ancho de lectura que los de la página de
artista (`max-w-3xl`).

#### Scenario: Comentarios en escritorio

- **WHEN** una persona abre un álbum en 1440 px
- **THEN** el bloque de comentarios no ocupa todo el ancho del contenido

### Requirement: Controles y enlaces secundarios coherentes

Los controles segmentados de la página (vista de Créditos, formato de Ediciones y orden de
Reseñas) SHALL usar el mismo estilo que los de la discografía del artista: un grupo con
borde y la opción activa sobre la superficie. Los enlaces secundarios (ver ediciones, pistas
adicionales, enlaces a MusicBrainz, iniciar sesión, navegación entre reseñas) SHALL mostrarse
neutros en reposo y en ámbar al pasar el cursor o con el foco. Los indicadores de
despliegue y de navegación SHALL usar el chevron SVG común, no glifos de texto.

#### Scenario: Orden de reseñas

- **WHEN** una persona abre la pestaña Reseñas de un álbum con dos o más reseñas
- **THEN** el orden se elige con un control segmentado igual al de Créditos y Ediciones

#### Scenario: Enlace a ediciones en reposo

- **WHEN** una persona ve "Ver ediciones" en la ficha técnica sin pasar el cursor
- **THEN** el enlace se muestra en el color del texto, no en ámbar

### Requirement: Disco sin carátula en la franja de discografía

Un disco de la franja de discografía sin carátula conocida SHALL mostrarse con el relleno
tipográfico de la discografía del artista (título y año sobre la superficie), no con el
vinilo genérico.

#### Scenario: Disco sin carátula

- **WHEN** la franja incluye un disco sin carátula
- **THEN** su cuadro muestra el título y el año del disco

### Requirement: Columna «En este disco» en Canciones

La pestaña Canciones SHALL mostrar junto a la lista de canciones (debajo de ella en viewports angostos) una columna «En este disco»
con, en este orden: la **formación** (los integrantes del artista principal acreditados en el disco, cada uno con sus roles de
intérprete traducidos y enlazado), la **producción** (productores primero, luego ingeniería y mezcla, hasta cuatro personas, con un
acceso a la pestaña Créditos) y las **ediciones** contadas por familia de formato (CD, vinilo, casete, digital, otros) con un acceso
«Ver las N ediciones» a la pestaña Ediciones. Cada bloque SHALL omitirse sin datos; el de ediciones SHALL mostrarse solo con más de una
edición, y una familia en 0 SHALL omitirse. Sin ningún bloque, la lista SHALL ocupar todo el ancho.

#### Scenario: Disco con formación, producción y ediciones

- **WHEN** una persona abre The Number of the Beast en escritorio
- **THEN** junto a la lista ve la formación (Bruce Dickinson, voz principal; Dave Murray, guitarra eléctrica; …), Martin Birch en
  producción y «CD 28 · Vinilo 15 …» con «Ver las 51 ediciones»

#### Scenario: Teléfono

- **WHEN** una persona abre el mismo disco en 390 px
- **THEN** la columna aparece debajo de la lista de canciones, sin desbordamiento horizontal

#### Scenario: Sin datos

- **WHEN** un disco no tiene créditos ni más de una edición
- **THEN** la lista de canciones ocupa todo el ancho y no hay columna

### Requirement: Comentarios sin sesión en una frase

Sin sesión, la sección de comentarios SHALL invitar a comentar una sola vez, con el bloque «Únete a la
conversación» de `comment-box` («Iniciar sesión» y «Crear cuenta»). Sin comentarios, ese bloque SHALL
decir también que todavía no hay comentarios y SHALL ser lo único que muestra la sección bajo el
título; con comentarios, SHALL ir arriba de la lista. El mismo comportamiento SHALL aplicarse en las
páginas de álbum, artista y canción, que comparten la sección.

#### Scenario: Álbum sin comentarios

- **WHEN** una persona sin sesión abre un álbum sin comentarios
- **THEN** ve un solo bloque que dice que todavía no hay comentarios, con «Iniciar sesión» y «Crear
  cuenta», y ningún otro estado vacío

#### Scenario: Con comentarios

- **WHEN** una persona sin sesión abre un álbum con comentarios
- **THEN** ve el bloque «Únete a la conversación» arriba de la lista

### Requirement: "Dónde verlo" en la portada de un video

En la página de un video de concierto, el bloque "Dónde verlo" SHALL mostrarse en la portada, debajo de la ficha y antes
del bloque de comunidad, con el mismo ancho que la ficha. En móvil SHALL seguir a la ficha en el mismo orden. El tipo de
obra de la identidad SHALL decir "Video en vivo" en vez de "En vivo".

#### Scenario: Escritorio

- **WHEN** una persona abre un video de concierto en escritorio
- **THEN** ve la identidad con "Video en vivo", la ficha y debajo "Dónde verlo", y la comunidad después

#### Scenario: Móvil

- **WHEN** una persona abre un video de concierto en móvil
- **THEN** las zonas se apilan como siempre y "Dónde verlo" queda entre la ficha y la comunidad, sin desbordamiento
  horizontal

