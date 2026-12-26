# camino-discovery Specification

## Purpose

Descubrimiento público de Caminos y listas de álbumes populares, vía `/caminos`: una vitrina
accesible con y sin sesión, ordenada por conteo de trackeo activo (capability `list-saves`,
Requirement "Trackear el progreso propio sobre una lista ajena"), con filtros por género y por
artista. Mismo criterio que "Populares" en `/lists`: sin ranking ni comparación individual entre
usuarios.
## Requirements
### Requirement: Descubrimiento público de Caminos populares
El sistema SHALL exponer una superficie pública (`/caminos`, accesible con y sin sesión) que lista
las listas de álbumes visibles (`entityType = 'release-group'`, `kind` `standard` o
`custom_journey`, audiencia `public`) ordenadas por su **conteo de trackeo activo** — la cantidad
de usuarios que activaron tracking de progreso sobre ellas (Requirement "Trackear el progreso
propio sobre una lista ajena" de la capability `list-saves`) —, no por su conteo simple de
guardados. Solo SHALL listarse listas con al menos un trackeo activo. La identidad de quién
trackea SHALL permanecer privada, mismo criterio que ya rige para el guardado de listas — solo se
expone el conteo agregado.

#### Scenario: Orden por trackeo activo
- **WHEN** una persona (con o sin sesión) abre `/caminos`
- **THEN** ve las listas de álbumes públicas ordenadas de mayor a menor conteo de trackeo activo

#### Scenario: Lista sin trackeo activo
- **WHEN** una lista de álbumes pública no tiene ningún trackeo activo
- **THEN** no aparece en `/caminos`

#### Scenario: Identidad de quien trackea sigue privada
- **WHEN** una persona ve el conteo de trackeo de una lista en `/caminos`
- **THEN** no puede saber qué usuarios activaron ese tracking

### Requirement: Filtro por género
El sistema SHALL permitir filtrar `/caminos` por género, considerando una lista como coincidente
si al menos uno de sus álbumes tiene ese género entre sus géneros efectivos (capability
`genre-seeds`). El filtro SHALL aceptar una **familia** de géneros (`family`, la que ofrece el
selector de `/caminos`, agrupada por sonido, escena y otras formas) o un **género** de la taxonomía por slug (`genre`), que incluye sus
subgéneros. Una familia o un slug desconocido SHALL dar el estado vacío de "sin resultados".

#### Scenario: Filtrar por un género
- **WHEN** una persona filtra `/caminos` por un género
- **THEN** ve solo las listas con al menos un álbum etiquetado con ese género

#### Scenario: Filtro sin resultados
- **WHEN** ningún álbum de ninguna lista trackeada coincide con el género elegido
- **THEN** el sistema muestra un estado vacío localizado de "sin resultados", distinto del estado
  vacío de "todavía no hay Caminos populares"

#### Scenario: Filtrar por una familia
- **WHEN** una persona elige la familia Latina en el selector de `/caminos`
- **THEN** ve solo las listas con al menos un álbum cuyo género efectivo pertenece a Latina

#### Scenario: Género con subgéneros
- **WHEN** un cliente pide `/api/caminos/discover?genre=rock`
- **THEN** coincide también una lista cuyo único álbum es de "shoegaze"

### Requirement: Filtro por artista
El sistema SHALL permitir filtrar `/caminos` por artista, considerando una lista como coincidente
si al menos uno de sus álbumes está acreditado a ese artista.

#### Scenario: Filtrar por un artista
- **WHEN** una persona filtra `/caminos` por un artista
- **THEN** ve solo las listas con al menos un álbum acreditado a ese artista

#### Scenario: Combinar filtro de género y artista
- **WHEN** una persona aplica un filtro de género y de artista a la vez
- **THEN** ve solo las listas que cumplen ambos filtros

### Requirement: Vitrina, no ranking
El sistema SHALL presentar `/caminos` como una vitrina de descubrimiento, mismo criterio que
"Populares" en `/lists`: cada tarjeta SHALL mostrar el conteo de trackeo ("N siguiendo su
progreso" o equivalente) sin número de posición ni distintivo de "top", y SHALL NOT introducir
ninguna comparación de velocidad o cantidad de trackeos entre usuarios individuales.

#### Scenario: Sin posiciones numeradas
- **WHEN** una persona ve la vitrina de `/caminos`
- **THEN** cada tarjeta muestra su conteo de trackeo sin número de posición ni insignia de "top"

### Requirement: Acceso desde Listas, no desde la barra general
El descubrimiento público `/caminos` SHALL titularse "Listas para completar" ("Lists to complete"
en inglés) y SHALL alcanzarse desde la superficie pública de listas (`/lists`), no desde la barra
general del Header. La vitrina de `/lists` SHALL incluir, como sección propia tras Destacadas, "Para completar"
con hasta 4 de las listas que muestra `/caminos`, en el mismo orden (conteo de trackeo activo) y con
el mismo tratamiento de vitrina (conteo sin posición ni insignia de "top"), y un enlace "Ver todas"
hacia `/caminos`. Cuando no hay ninguna lista con trackeo activo, la sección SHALL NOT renderizarse.
La ruta `/caminos`, sus filtros y su endpoint SHALL NOT cambiar.

#### Scenario: Sin enlace en la barra general
- **WHEN** se renderiza el Header, con o sin sesión
- **THEN** la barra general no muestra un enlace a `/caminos`

#### Scenario: Sección en la vitrina de Listas
- **WHEN** una persona abre `/lists` sin filtros y hay listas públicas con trackeo activo
- **THEN** ve la sección "Para completar" con hasta 4 de esas listas, cada una con la cantidad de personas que
  la están completando ("1 persona la está completando"), y un enlace "Ver todas" que lleva a `/caminos`

#### Scenario: Sección ausente sin trackeo
- **WHEN** ninguna lista pública tiene trackeo activo
- **THEN** la vitrina de `/lists` no muestra la sección "Para completar"

#### Scenario: Título de la página de descubrimiento
- **WHEN** una persona abre `/caminos`
- **THEN** el título de la página dice "Listas para completar" y no "Caminos populares"

