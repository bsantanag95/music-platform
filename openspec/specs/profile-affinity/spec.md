# profile-affinity Specification

## Purpose
Coincidencias entre el visitante autenticado y el dueño del perfil: favoritos en común, entidades que ambos puntúan alto, y seguidores en común. Fase 5, cambio redesign-user-profile.
## Requirements
### Requirement: Coincidencias entre visitante y dueño

El sistema SHALL calcular, para un visitante autenticado que no es el dueño y que puede
acceder al contenido del perfil, un bloque de coincidencias con el dueño: favoritos en
común, entidades que ambos valoran con 4 estrellas o más, **artistas que ambos siguen**, y
seguidores en común. El cálculo SHALL respetar el bloqueo y la audiencia de cada elemento,
y SHALL hacerse bajo demanda. El bloque SHALL ocultarse solo cuando **todos** esos términos
están vacíos.

#### Scenario: Favoritos y valoraciones en común

- **WHEN** un visitante autenticado abre el perfil accesible de otra persona con la que
  comparte 3 favoritos y 2 entidades valoradas con 4+ estrellas
- **THEN** el bloque de afinidad muestra esos favoritos y esas valoraciones en común

#### Scenario: Artistas que ambos siguen

- **WHEN** el visitante y el dueño siguen a los mismos 2 artistas
- **THEN** el bloque de afinidad muestra esos artistas como coincidencia

#### Scenario: Seguidores en común

- **WHEN** el visitante y el dueño tienen 4 seguidores en común
- **THEN** el bloque de afinidad indica la cantidad de seguidores en común

#### Scenario: Sin coincidencias

- **WHEN** un visitante autenticado abre un perfil accesible con el que no comparte
  favoritos, valoraciones altas, artistas seguidos ni seguidores
- **THEN** el bloque de afinidad no se muestra

#### Scenario: Visitante anónimo o dueño

- **WHEN** el perfil lo abre un visitante sin sesión o su propio dueño
- **THEN** no se calcula ni se muestra el bloque de afinidad

#### Scenario: Relación de bloqueo

- **WHEN** existe una relación de bloqueo entre el visitante y el dueño
- **THEN** no se calcula ni se muestra el bloque de afinidad

### Requirement: Imagen de los artistas en común

Un artista de las coincidencias (por ejemplo, un artista seguido por ambos) SHALL mostrar su foto en círculo y, sin foto
o con la foto retirada a pedido, la carátula del disco que lo representa (`add-artist-portrait-fallback`, resuelta en
lote), cuadrada y no estirada a círculo. Sin ninguna carátula, la miniatura queda vacía como hasta ahora.

#### Scenario: Artista en común sin foto
- **WHEN** un artista seguido por ambos no tiene foto pero sí un disco con carátula
- **THEN** su miniatura es esa carátula, cuadrada

### Requirement: Seguidores en común en el aviso de perfil privado

El aviso de perfil privado mostrado a un visitante autenticado no autorizado SHALL indicar,
cuando exista, cuántos de los seguidores aprobados del dueño son personas que el visitante
sigue, como señal para decidir seguir. Esta indicación SHALL NOT revelar la identidad de
esos seguidores si el listado de seguidores del dueño no es accesible para el visitante.

#### Scenario: Hint de seguidores en común

- **WHEN** un visitante autenticado no autorizado abre un perfil privado y sigue a 3
  personas que a su vez siguen al dueño
- **THEN** el aviso de perfil privado indica que 3 personas que sigue también siguen a esta
  cuenta

#### Scenario: Sin seguidores en común

- **WHEN** un visitante autenticado no autorizado abre un perfil privado y no sigue a nadie
  que siga al dueño
- **THEN** el aviso de perfil privado no muestra la indicación de seguidores en común

### Requirement: Indicadores de afinidad en "Exploración"

Cuando el bloque de afinidad ya calculado (ver "Coincidencias entre visitante y dueño")
incluye artistas que ambos siguen, la sección de artistas seguidos del perfil («Artistas
seguidos», antes «Exploración», en la franja de identidad) SHALL indicar, sobre cada artista
seguido por el dueño que el visitante también sigue, una insignia discreta que señale la
coincidencia. La insignia SHALL reutilizar el mismo cálculo del bloque de afinidad, sin una
consulta adicional independiente, y SHALL respetar las mismas condiciones que el resto del
bloque (visitante autenticado que no es el dueño, sin bloqueo entre ambos).

#### Scenario: Artista en común marcado en Exploración

- **WHEN** un visitante autenticado que sigue a un artista abre el perfil de otra persona
  que también sigue a ese artista
- **THEN** ese artista, en «Artistas seguidos» del dueño, muestra la insignia de coincidencia

#### Scenario: Sin sesión, sin insignia

- **WHEN** un visitante sin sesión abre «Artistas seguidos» de un perfil
- **THEN** ningún artista muestra la insignia de coincidencia

#### Scenario: Dueño viendo su propio perfil

- **WHEN** el dueño ve sus propios «Artistas seguidos»
- **THEN** ningún artista muestra la insignia de coincidencia

#### Scenario: Relación de bloqueo

- **WHEN** existe una relación de bloqueo entre el visitante y el dueño
- **THEN** ningún artista de «Artistas seguidos» muestra la insignia de coincidencia

