# genre-index Specification

## Purpose
Encontrar un género por su nombre: una página con los géneros que tienen música, de la A a la Z, con búsqueda y filtro por familia, y sus entradas desde Explorar.
## Requirements
### Requirement: Página de géneros de la A a la Z

El sistema SHALL exponer `/{locale}/genres`, pública y sin sesión, con el título «Géneros de la A a la Z» y las migas Inicio › Explorar › Géneros. SHALL listar en una sola
página todos los géneros de estilo **con música**: con al menos un álbum o un artista, propio o de un descendiente, la misma regla que «Subgénero con música»
(`genre-page-subgenres`). SHALL decir cuántos son y que el buscador encuentra también los que aún no tienen música. Los descriptores y los géneros ocultos SHALL NOT aparecer. Cada género
SHALL mostrarse con su nombre en el idioma activo y mayúscula inicial, SHALL enlazar a su página y SHALL NOT llevar cifras. Dos géneros que se vean con el mismo
nombre SHALL distinguirse con el nombre de MusicBrainz. Si la lista no se puede leer, el sistema SHALL mostrar la página de error con la opción de reintentar y SHALL NOT mostrarla vacía.

#### Scenario: Géneros con música

- **WHEN** una persona sin sesión abre `/es/genres`
- **THEN** ve cada género con música una vez, enlazado a `/genre/<slug>`, y cuántos son

#### Scenario: Género que solo tiene música en un subgénero

- **WHEN** un género no tiene álbumes ni artistas propios y uno de sus descendientes sí
- **THEN** el género aparece en la lista

#### Scenario: Género sin música

- **WHEN** ni un género ni sus descendientes tienen álbumes o artistas
- **THEN** no aparece en la lista sin búsqueda

#### Scenario: Nombres repetidos

- **WHEN** dos géneros se llaman «guaracha» en español
- **THEN** cada uno muestra además su nombre de MusicBrainz

#### Scenario: Error de lectura

- **WHEN** falla la lectura de los géneros
- **THEN** se ve la página de error con la opción de reintentar, y la visita siguiente vuelve a intentarlo

### Requirement: Agrupación por letra

Sin búsqueda, la lista SHALL agruparse por la inicial del nombre mostrado, en el orden alfabético del idioma activo, con un encabezado por letra. La inicial SHALL tomarse sin acentos ni signos
iniciales; los nombres que empiezan por cifra SHALL ir en un grupo «#», al final. Un **índice de letras** SHALL enlazar a cada grupo y seguir a la vista al desplazarse; una letra sin géneros
SHALL verse apagada y SHALL NOT ser un enlace; con un solo grupo el índice SHALL omitirse. Al saltar a una letra, su encabezado SHALL quedar a la vista. En pantallas angostas el índice SHALL desplazarse sin ensanchar la página.

#### Scenario: Nombre con acento

- **WHEN** el género «ópera rock» tiene música y el sitio está en español
- **THEN** aparece en la O, ordenado como «opera rock»

#### Scenario: El idioma cambia la letra

- **WHEN** un género se llama «Rock progresivo» en español y «Progressive rock» en inglés
- **THEN** está en la R en `/es/genres` y en la P en `/en/genres`

#### Scenario: Letra vacía

- **WHEN** ningún género con música empieza por Q
- **THEN** la Q del índice se ve apagada y no recibe el foco

#### Scenario: Teléfono

- **WHEN** se abre a 390 px y se elige la S
- **THEN** el encabezado de la S queda visible bajo el índice, y la página no se desborda

### Requirement: Buscar y filtrar géneros

La página SHALL ofrecer un buscador por nombre (`q`) y un filtro por familia (`familia`), combinables, que funcionan sin JavaScript y quedan en la dirección. La búsqueda SHALL mirar el nombre en los dos
idiomas, sin distinguir acentos ni mayúsculas, e incluir los géneros **sin música**, marcados como tales. SHALL ordenar por nombre exacto, los que empiezan por el texto y el resto. Un resultado que
coincide solo por el nombre del otro idioma SHALL mostrar también ese nombre. El filtro SHALL agrupar las familias por sonido, por escena y otras formas, y ofrecer solo las que tienen
algún género con música; un género de varias familias SHALL salir en cada una. Una familia desconocida SHALL ignorarse y un texto de más de 60 caracteres SHALL recortarse. Una búsqueda con más de 200 resultados SHALL mostrar los 200 primeros en ese orden, decir
cuántos hay en total y sugerir escribir más letras o elegir una familia. Sin resultados, la página SHALL decirlo y ofrecer quitar los filtros.

#### Scenario: Nombre en el otro idioma

- **WHEN** una persona busca «progressive» en `/es/genres`
- **THEN** encuentra «Rock progresivo» con «progressive rock» al lado

#### Scenario: Género conocido sin música

- **WHEN** busca un género de la taxonomía que no tiene música
- **THEN** lo ve marcado «Aún sin música en el catálogo», enlazado a su página

#### Scenario: Filtro por familia

- **WHEN** abre `/es/genres?familia=rock`
- **THEN** ve solo los géneros con música de Rock, agrupados por letra, y Rock elegido en el filtro

#### Scenario: Búsqueda dentro de una familia

- **WHEN** abre `/es/genres?familia=metal&q=doom`
- **THEN** ve solo los géneros de Metal cuyo nombre contiene «doom»

#### Scenario: Búsqueda muy amplia

- **WHEN** abre `/es/genres?q=a`, que coincide con más de mil géneros
- **THEN** ve los 200 primeros, el total y que puede escribir más letras o elegir una familia

#### Scenario: Sin resultados

- **WHEN** busca «zzzz»
- **THEN** ve que no hay géneros con ese nombre y un enlace para volver a la lista completa

#### Scenario: Familia desconocida

- **WHEN** abre `/es/genres?familia=inventada`
- **THEN** ve la lista completa, sin error

