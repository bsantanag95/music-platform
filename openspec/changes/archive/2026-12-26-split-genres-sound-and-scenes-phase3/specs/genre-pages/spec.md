## MODIFIED Requirements

### Requirement: Página de género

El sistema SHALL ofrecer la página pública `/{locale}/genre/<slug>` para cada género de estilo visible de la
taxonomía, identificado por su slug guardado (ADR 0023). La página SHALL tener una cabecera fija con el nombre del
género localizado y sus familias separadas por eje —«Suena a» las de sonido, «Escena» las escenas y «Otras formas» el resto, cada una
enlazada a `/explore?familia=<clave>` y sin filas vacías; «Suena a» se
omite si solo repetiría el nombre del género— y, debajo, cuatro pestañas: Resumen,
Álbumes, Artistas y Listas. El contenido de cada pestaña SHALL ser el definido por las capacidades
`genre-page-overview`, `genre-page-catalog` y `genre-page-community`. Cada género relacionado SHALL enlazar a su propia
página. Un slug que no existe, no es un género de estilo (descriptor u oculto) o tiene formato inválido SHALL
responder 404. Un género sin escena propia SHALL mostrar además «Escenas donde suena»: las escenas de sus subgéneros, a cualquier
profundidad, que tengan algún artista en ellos y que Explorar muestre; sin ninguna, la fila SHALL omitirse. Un slug con mayúsculas SHALL redirigir al canónico en minúsculas.

#### Scenario: Género con subgéneros y música

- **WHEN** una persona abre `/es/genre/progressive-rock`
- **THEN** ve "rock progresivo", su familia Rock, las cuatro pestañas y, en el Resumen, el lugar del género en el
  árbol con sus subgéneros enlazados, artistas y álbumes del género o de sus subgéneros

#### Scenario: Género sin música en el catálogo

- **WHEN** el género existe pero ningún artista ni álbum del catálogo lo tiene
- **THEN** la página muestra su cabecera y el árbol y el mensaje "Todavía no hay música de este género en el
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
