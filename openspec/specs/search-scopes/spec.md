# search-scopes Specification

## Purpose

Búsqueda del catálogo por tipo (Artistas, Álbumes, Canciones y Usuarios) con el tipo dentro del propio campo, al estilo de Metal Archives: tipo por defecto, contrato de URL `?type=`, cambio de tipo sin reescribir, redirección por coincidencia exacta única, mejor coincidencia ante homónimos, filtro Persona/Grupo y usuarios en el buscador global.
## Requirements
### Requirement: Selector de tipo dentro del campo de búsqueda

El buscador (Header y `/search`) SHALL presentar el tipo de búsqueda como parte del propio
campo: un control a la izquierda del texto que muestra el ícono y el nombre del tipo activo y
permite elegir entre **Artistas**, **Álbumes**, **Canciones** y **Usuarios**. El placeholder del
campo SHALL reflejar el tipo activo. En viewport móvil el control SHALL poder reducirse al ícono
sin perder su nombre accesible. Ningún otro tipo (géneros, sellos, músicos) SHALL ofrecerse en
esta versión.

#### Scenario: Elegir el tipo antes de escribir
- **WHEN** una persona abre el selector del campo y elige **Álbumes**
- **THEN** el control muestra "Álbumes", el placeholder invita a buscar álbumes y el envío
  busca en ese tipo

#### Scenario: Tipos ofrecidos
- **WHEN** una persona abre el selector de tipo
- **THEN** ve exactamente Artistas, Álbumes, Canciones y Usuarios

#### Scenario: Selector anunciable
- **WHEN** una persona con lector de pantalla llega al selector
- **THEN** el control anuncia su función, el tipo activo y la lista de opciones al abrirse

### Requirement: Tipo por defecto

Cuando no hay un tipo explícito, el buscador SHALL usar **Artistas**. El sistema SHALL NOT
recordar el último tipo usado entre visitas o navegaciones: cada campo del Header arranca en
Artistas. Dentro de `/search`, el campo SHALL arrancar con el tipo de la URL, de modo que
refinar una búsqueda conserva el tipo elegido.

#### Scenario: Header recién cargado
- **WHEN** una persona que antes buscó en Álbumes navega a otra página y usa el Header
- **THEN** el selector del Header muestra Artistas

#### Scenario: Refinar dentro de resultados
- **WHEN** una persona está en `/search?type=album&q=destroyer` y reescribe la consulta en el
  campo de la página
- **THEN** la nueva búsqueda se envía con `type=album`

### Requirement: Contrato de URL por tipo

`/search` SHALL leer `type` (`artist` | `album` | `song` | `user`) y `q`. Un `type` ausente o
desconocido SHALL tratarse como `artist`. Los valores heredados de las pestañas anteriores
SHALL mapearse: `artists` y `all` → `artist`, `albums` → `album`. La página SHALL ejecutar
únicamente la búsqueda del tipo indicado.

#### Scenario: Tipo explícito
- **WHEN** una persona abre `/search?type=song&q=taste`
- **THEN** la página ejecuta solo la búsqueda de canciones para `taste`

#### Scenario: Enlace antiguo
- **WHEN** una persona abre `/search?q=poison&type=albums`
- **THEN** la página busca álbumes para `poison`

#### Scenario: Sin tipo
- **WHEN** una persona abre `/search?q=radiohead`
- **THEN** la página busca artistas para `radiohead`

### Requirement: Cambiar de tipo sin reescribir

La página de resultados SHALL ofrecer, bajo el campo de búsqueda, una fila de pestañas en forma de pastilla con los
cuatro tipos (Artistas, Álbumes, Canciones, Usuarios). La actual SHALL ir marcada y llevar la cifra de resultados cuando se
conoce. La fila se desplaza de lado en móvil y sirve para repetir la misma consulta en cualquiera de los otros tipos.
Elegir uno SHALL navegar a `/search?type=<otro>&q=<misma consulta>` sin que la persona reescriba el texto. Cuando un tipo
no tiene resultados, el estado vacío SHALL incluir esos mismos accesos.

#### Scenario: Tipo equivocado
- **WHEN** una persona busca `back for the attack` en Artistas y no hay coincidencias útiles
- **THEN** el estado vacío ofrece "Buscar en Álbumes" y un clic navega a
  `/search?type=album&q=back%20for%20the%20attack`

#### Scenario: Pestañas de tipo
- **WHEN** una persona está en `/search?type=album&q=the wall`
- **THEN** bajo el campo ve las pestañas Artistas · Álbumes · Canciones · Usuarios con Álbumes marcada y "más de 1.000"
  en ella, y Canciones lleva a `/search?type=song&q=the%20wall`

### Requirement: Redirección por coincidencia exacta única

En el tipo Artistas, si entre las coincidencias locales y de MusicBrainz existe **exactamente
un** artista cuyo nombre normalizado (sin distinguir mayúsculas, acentos ni espacios extra) es
igual a la consulta normalizada, `/search` SHALL redirigir a `/artist/<id>` de ese artista,
agregando `from=search` y la consulta. El perfil SHALL mostrar entonces un aviso discreto
"¿No era este?" que enlaza a `/search?type=artist&q=<consulta>&all=1`; con `all=1` la página
SHALL listar los resultados sin redirigir. Cuando responde el índice local, la unicidad SHALL
comprobarse contra todos sus nombres, sin contar alias. Si la pata de MusicBrainz falló, la unicidad no es
verificable y la página SHALL NOT redirigir. Con dos o más coincidencias exactas SHALL NOT
redirigir. Con algún filtro activo (`artistType` o un filtro de `advanced-search-filters`) SHALL NOT redirigir.

#### Scenario: Nombre único
- **WHEN** una persona busca `Sabrina Carpenter` en Artistas y solo un artista se llama así
- **THEN** la aplicación abre el perfil de Sabrina Carpenter con el aviso "¿No era este?"

#### Scenario: Volver a la lista
- **WHEN** la persona pulsa "¿No era este?" en ese perfil
- **THEN** ve la lista de resultados de `Sabrina Carpenter` sin volver a ser redirigida

#### Scenario: Homónimos
- **WHEN** una persona busca `KISS` y existen tres artistas llamados exactamente así
- **THEN** la página no redirige y muestra los resultados

#### Scenario: MusicBrainz caído
- **WHEN** la búsqueda de artistas en MusicBrainz falla y la base local tiene un único `Icon`
- **THEN** la página no redirige, muestra lo local y avisa que faltan resultados de MusicBrainz

#### Scenario: Con filtros activos
- **WHEN** una persona busca `Sabrina Carpenter` en Artistas con `country=US` y solo un artista se llama así
- **THEN** la página no redirige y muestra la lista filtrada

#### Scenario: Alias de otro artista
- **WHEN** una persona busca `pink floyd` en Artistas, responde el índice y otro artista tiene «Pink Floyd» como alias
- **THEN** la aplicación abre el perfil de Pink Floyd

### Requirement: Mejor coincidencia con homónimos

En Artistas, la página SHALL destacar arriba una respuesta elegida por presencia en el catálogo:

1. si algún artista con el nombre exacto de la consulta tiene discos en el catálogo, la respuesta SHALL ser el que más tiene
   (ante un empate, el primero en el orden del tipo), en una tarjeta grande;
2. si ninguno los tiene, pero hay artistas del catálogo con al menos 2 discos cuyo nombre contiene todas las palabras de la
   consulta, la página SHALL preguntar "¿Cuál «<consulta>» buscas?" con hasta dos de ellos (los de más discos) y el primer
   artista de nombre exacto, si existe, marcado "Nombre idéntico a «<consulta>»"; si solo queda uno, SHALL mostrarse como
   respuesta con la nota "Más cercano en el catálogo";
3. si no se da ninguno de los dos casos, la respuesta SHALL ser el primer artista de nombre exacto según el orden del tipo.

La respuesta y cada opción de la elección SHALL mostrar, cuando se conozcan, la foto (de Wikimedia Commons, salvo retirada),
el tipo, el país, los años, cuántos discos principales tiene en el catálogo y hasta tres géneros. Debajo, bajo "Otros
artistas llamados «<consulta>»", SHALL listarse los demás homónimos con su tipo, desambiguación y país (por su nombre en el
idioma de la interfaz). Se ven los tres primeros y el resto tras "Ver los N", sin repetir los que ya están arriba. Cada fila
de artista SHALL mostrar además, cuando se conozcan, la foto, sus años de actividad o de vida ("1973–1996", "desde 1973")
y, si su discografía ya se exploró en la plataforma, cuántos discos principales tiene en el catálogo. Las coincidencias no
exactas SHALL aparecer después, sin repetir las de arriba.

Un artista sin foto (o con la foto retirada) SHALL mostrar, en lugar de la foto, la carátula del disco que lo representa
(`coverUrl`, la misma regla que su página: Principal y, si no tiene carátula, la primera de Sencillos, En vivo,
Recopilatorios u Otros; nunca Apariciones), dibujada como carátula a su tamaño de miniatura, sin ampliarla ni recortarla en
círculo. Solo sin ninguna carátula SHALL mostrar el ícono o la inicial. Con foto, `coverUrl` es `null`. Las carátulas de
todos los artistas de la página SHALL resolverse en lote, no una consulta por artista.

#### Scenario: KISS
- **WHEN** una persona busca `KISS` en Artistas
- **THEN** ve una tarjeta con la banda de rock estadounidense como respuesta, luego los otros KISS con su desambiguación,
  y después artistas como "Kiss Kiss"

#### Scenario: Elegir entre homónimos
- **WHEN** una persona busca `kiss` en Artistas
- **THEN** la respuesta muestra la foto, "Grupo · Estados Unidos · desde 1973 · N discos · US rock band" y sus
  géneros, y los homónimos muestran el país por su nombre ("Corea del Sur")

#### Scenario: Ningún homónimo en el catálogo
- **WHEN** una persona busca `pink` en Artistas, ninguno de los seis "Pink" exactos tiene discos en el catálogo, y Pink
  Floyd (233 discos) y The Legendary Pink Dots (175) sí
- **THEN** la página pregunta "¿Cuál «pink» buscas?" con Pink Floyd, The Legendary Pink Dots y el primer "PINK" marcado
  "Nombre idéntico a «pink»", y el proyecto "Pink Floyd" de un solo disco no aparece en la elección

#### Scenario: Sin datos del catálogo
- **WHEN** una persona busca `nirvana` en Artistas y ninguna discografía de los homónimos se exploró
- **THEN** la respuesta es el primer "Nirvana" en el orden del tipo, como antes

#### Scenario: Muchos homónimos
- **WHEN** hay siete homónimos debajo de la respuesta
- **THEN** se ven tres y un botón "Ver los 7" muestra el resto sin cambiar de página

### Requirement: Filtro Persona o Grupo en Artistas

La página de resultados de Artistas SHALL ofrecer un filtro **Todos / Persona / Grupo** reflejado
en la URL (`artistType=person|group`). El filtro SHALL aplicarse tanto a las coincidencias locales
como a la consulta a MusicBrainz. Los artistas de tipo `unknown` SHALL aparecer solo con
**Todos**.

#### Scenario: Buscar músicos
- **WHEN** una persona busca `dokken` en Artistas con el filtro Persona
- **THEN** ve personas como Don Dokken y no la banda Dokken

### Requirement: Tipo Usuarios en el buscador global

El tipo **Usuarios** SHALL buscar perfiles por username o nombre visible con las mismas reglas de
privacidad, exclusión de cuentas inactivas, acciones sociales y paginación que la búsqueda de
`/users`, y SHALL NOT consultar MusicBrainz. Si la consulta coincide exactamente (sin distinguir
mayúsculas) con un username, `/search` SHALL redirigir a `/users/<username>`, salvo con `all=1`. Cada fila
SHALL mostrar, bajo el @usuario, los seguidores (solo de perfiles públicos; un perfil privado dice "Perfil privado") y,
con sesión, cuántas de las personas que sigue quien busca siguen a ese usuario ("2 en común"; la cifra, nunca quiénes).
Sin sesión, la lista SHALL mostrar un único aviso "Inicia sesión para seguir a quien encuentres" en lugar de un botón por
fila.

#### Scenario: Username exacto
- **WHEN** una persona busca `fran` en Usuarios y existe el usuario `fran`
- **THEN** la aplicación abre `/users/fran`

#### Scenario: Nombre parcial
- **WHEN** una persona busca `ana` en Usuarios y ningún username es exactamente `ana`
- **THEN** ve la lista de perfiles coincidentes con su acción social y "Cargar más" si hay más
  páginas

#### Scenario: Usuarios sin sesión
- **WHEN** una persona sin sesión busca `ana` en Usuarios
- **THEN** ve un único aviso para iniciar sesión, ninguna fila con botón para seguir y los seguidores de los perfiles
  públicos

### Requirement: La búsqueda rápida enlaza a la avanzada

`/search` SHALL ser el buscador rápido: campo con tipo, pastillas (Persona/Grupo, categoría, década) y resultados, sin el
panel de criterios de la avanzada. Desde `lg` esas pastillas SHALL ir en la columna lateral. Bajo el campo, como enlace de
texto (no como un segundo botón), SHALL ofrecer **Búsqueda avanzada →** a `/search/advanced?type=<tipo>&q=<texto>`
(Artistas, Álbumes y Canciones; no en Usuarios). Si la URL de `/search` trae algún criterio que la búsqueda rápida no tiene
(cualquiera de `advanced-search-filters` salvo `q`, `artistType`, una sola `category` y `decade`), la página SHALL redirigir
a `/search/advanced` con los mismos parámetros.

#### Scenario: Enlace a la avanzada
- **WHEN** una persona en `/search?type=album&q=maiden` pulsa **Búsqueda avanzada**
- **THEN** la aplicación abre `/search/advanced?type=album&q=maiden` con el título prellenado

#### Scenario: Enlace de la fase anterior
- **WHEN** una persona abre `/search?type=artist&q=sumo&country=AR`
- **THEN** la aplicación redirige a `/search/advanced?type=artist&q=sumo&country=AR`

#### Scenario: Pastillas siguen en la rápida
- **WHEN** una persona abre `/search?type=album&q=kiss&category=studio&decade=1970`
- **THEN** la página no redirige y muestra los resultados con esas pastillas activas, en la columna lateral desde `lg`

### Requirement: Años, lugar y duración en las filas de resultados

Las filas de artista SHALL mostrar, cuando se conozcan, la ciudad o región donde nació o se formó y los años de actividad o
de vida, también para los artistas que solo vienen de MusicBrainz (con las fechas y el lugar que trae la propia búsqueda,
sin otra request). La desambiguación SHALL omitirse cuando repite el país o la ciudad de la fila. Las filas de canción
SHALL mostrar la duración de su grabación principal cuando se conozca.

#### Scenario: Artista solo de MusicBrainz
- **WHEN** una búsqueda de grupos de Chile trae un grupo que aún no está en la base, formado en 1987 en Santiago
- **THEN** su fila muestra "Grupo · Chile · Santiago · desde 1987"

#### Scenario: Desambiguación repetida
- **WHEN** un artista de Chile tiene como desambiguación "Chile"
- **THEN** su fila muestra "Chile" una sola vez

#### Scenario: Duración de una canción
- **WHEN** una búsqueda trae "Paranoid Android" de Radiohead con una grabación de 6:23
- **THEN** su fila muestra 6:23 a la derecha

