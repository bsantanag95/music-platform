# taste-fingerprint Specification

## Purpose
Retrato de gusto del perfil filtrado por audiencia: distribución de valoraciones, décadas y géneros presentes, y reparto por tipo de entidad, con equivalente textual accesible. Fase 5, cambio redesign-user-profile.
## Requirements
### Requirement: Huella de gusto filtrada por audiencia

El sistema SHALL calcular una huella de gusto para cada perfil a partir únicamente de las
actividades del dueño visibles para el visitante, aplicando las mismas reglas de visibilidad
que el resto de superficies sociales. Las valoraciones —que no tienen audiencia propia—
SHALL ser visibles solo para el dueño y para seguidores en relación aceptada, igual que en
el feed. Las escuchas, favoritos, listas y colección SHALL filtrarse por su audiencia
respecto de la relación del visitante. Un visitante público, un seguidor aprobado y el
dueño SHALL poder ver huellas distintas del mismo perfil según lo que cada uno tiene
permitido ver. El cálculo SHALL hacerse bajo demanda, sin tabla materializada.

#### Scenario: El seguidor ve la curva de valoraciones y el visitante público no

- **WHEN** un perfil público con valoraciones lo abre un seguidor aprobado y, por otro
  lado, un visitante sin relación
- **THEN** el seguidor ve la curva de valoraciones y el visitante sin relación no la ve

#### Scenario: El seguidor ve más escuchas que el visitante público

- **WHEN** un perfil tiene escuchas con audiencia `followers` y otras con audiencia
  `public`
- **THEN** un seguidor aprobado ve las crestas calculadas con ambos conjuntos y un
  visitante público solo con las de audiencia `public`

#### Scenario: Perfil privado sin autorización

- **WHEN** un visitante no autorizado abre un perfil privado
- **THEN** no se calcula ni se muestra ninguna huella de gusto

### Requirement: Curva de valoraciones

La huella SHALL incluir la distribución de las valoraciones vigentes del dueño por número de
estrellas (de 0,5 a 5 en pasos de media estrella), cuando el visitante tiene permitido ver
las valoraciones (dueño o seguidor aprobado). La distribución SHALL presentarse como la
forma del conjunto, no como una puntuación agregada ni como un promedio destacado.

#### Scenario: Distribución con datos

- **WHEN** un seguidor aprobado abre un perfil cuyo dueño tiene valoraciones repartidas
  entre 3, 3,5 y 4 estrellas
- **THEN** la curva muestra una barra por cada valor de estrella con su cantidad relativa

#### Scenario: Sin valoraciones visibles

- **WHEN** el visitante no tiene permitido ver las valoraciones del dueño, o el dueño no
  tiene valoraciones
- **THEN** la curva no se muestra y en su lugar aparece una línea breve indicando que
  todavía no hay datos

### Requirement: Crestas de décadas y géneros

La huella SHALL incluir una cresta de las décadas más presentes en las valoraciones y
escuchas visibles del dueño, derivada de las fechas de publicación del catálogo, y una
cresta de los géneros más presentes, agrupados por **familia** de géneros (las 8 familias de sonido
u otras formas con más álbumes visibles; un álbum suma una vez a cada familia de sus géneros
efectivos, incluidos los heredados de su artista). Las **escenas** SHALL ir en una cresta propia, con
las 4 más presentes, en la misma escala que la de géneros; sin escenas, esa cresta SHALL omitirse. Un
género que pertenece a una escena SHALL sumar solo a la primera de sus familias de sonido, además de
a sus escenas. Cada familia de la cresta SHALL nombrar sus 2 o 3 géneros de estilo
más presentes. La cresta de décadas SHALL degradarse de forma
legible cuando haya pocas fechas disponibles. La cresta de géneros SHALL mostrar un estado
"sin datos de género todavía" cuando no haya datos de género para las entidades
implicadas.

#### Scenario: Cresta de décadas

- **WHEN** las entidades valoradas y escuchadas visibles del dueño tienen fechas de
  publicación concentradas en los años 70 y 90
- **THEN** la cresta de décadas destaca esas dos décadas

#### Scenario: Sin datos de género

- **WHEN** ninguna de las entidades implicadas tiene datos de género
- **THEN** la cresta de géneros muestra el estado "sin datos de género todavía" y el resto
  de la huella se renderiza con normalidad

#### Scenario: Cresta por familias con sus géneros

- **WHEN** el dueño valoró tres álbumes de "shoegaze", uno de "post-punk" y uno de "trap latino"
- **THEN** la cresta de géneros muestra Rock con 4 (sobre todo shoegaze y post-punk) y Hip hop con 1, y la
  de escenas, Latina con 1, con sus nombres localizados

#### Scenario: Frase de resumen

- **WHEN** la familia más presente del dueño es Rock y su género más presente dentro de ella es
  shoegaze
- **THEN** el resumen de la huella dice que su familia más presente es Rock, sobre todo shoegaze

#### Scenario: Solo k-pop

- **WHEN** todo lo que valoró el dueño son 6 álbumes de "k-pop"
- **THEN** la cresta de géneros muestra solo Pop con 6 y la de escenas, K-pop y Corea con 6

#### Scenario: Resumen sin sonidos

- **WHEN** el dueño solo tiene géneros de una escena que no pertenecen a ningún sonido
- **THEN** la frase de resumen nombra esa escena

### Requirement: Reparto por tipo

La huella SHALL incluir lecturas del reparto de la actividad visible del dueño: cantidad de
artistas, álbumes y canciones valorados, entradas de colección física y listas visibles.
Estas lecturas SHALL presentarse como retrato de actividad y SHALL NOT presentarse como
progreso hacia una meta, pendientes ni completitud.

#### Scenario: Reparto visible

- **WHEN** un visitante autorizado abre un perfil con valoraciones, colección y listas
  visibles
- **THEN** ve las lecturas de reparto correspondientes a lo que tiene permitido ver

### Requirement: Equivalente textual accesible de la huella

La huella SHALL exponer un equivalente textual accesible de su contenido (por ejemplo, una
tabla o un resumen para lector de pantalla), de modo que su información no dependa
únicamente de la representación gráfica ni del color.

#### Scenario: Lector de pantalla

- **WHEN** una persona navega la huella con un lector de pantalla
- **THEN** obtiene los valores de la distribución de valoraciones, las décadas y los
  géneros en forma de texto

### Requirement: Resumen cualitativo para los niveles 1 y 2

El sistema SHALL derivar de la huella de gusto un resumen cualitativo de hasta 3 frases
breves (por ejemplo, la década o el género predominante, o el patrón general de valoración)
para mostrarse en los niveles 1 y 2 del perfil (ver `social-profiles`, "Composición del
perfil por nivel de acceso"), sin gráficos ni cifras. El resumen SHALL respetar las mismas
reglas de audiencia que el resto de la huella: SHALL calcularse solo sobre lo visible para
el visitante, y SHALL NOT mostrarse cuando no hay datos suficientes.

#### Scenario: Resumen con datos suficientes

- **WHEN** un seguidor aprobado abre un perfil cuyo dueño tiene valoraciones y escuchas
  suficientes para calcular la huella
- **THEN** ve hasta 3 frases breves derivadas de la huella en el nivel 1 o 2 del perfil, sin
  ningún gráfico

#### Scenario: Sin datos suficientes

- **WHEN** el visitante no tiene permitido ver la actividad del dueño, o el dueño no tiene
  suficiente actividad
- **THEN** no se muestra ningún resumen cualitativo en los niveles 1 o 2

### Requirement: Géneros declarados frente a los reales

Cuando el perfil es accesible y el dueño declaró géneros en "Géneros que me mueven", las crestas de géneros y de escenas SHALL marcar las
familias que contienen algún género declarado (con la misma regla: un género de escena cuenta para su primer sonido y sus escenas), con un texto accesible equivalente, y SHALL nombrar aparte las familias
declaradas que no aparecen en ninguna de las dos. Sin géneros declarados no SHALL haber marcas ni línea adicional.

#### Scenario: Familia declarada presente

- **WHEN** el dueño declaró "shoegaze" y la familia Rock figura en su cresta
- **THEN** la fila de Rock lleva la marca de declarado

#### Scenario: Familia declarada ausente

- **WHEN** el dueño declaró "jazz" y Jazz no figura en su cresta
- **THEN** la huella nombra Jazz como declarada sin presencia en lo que valora

#### Scenario: Sin géneros declarados

- **WHEN** el dueño no declaró géneros
- **THEN** la cresta no muestra marcas ni línea adicional

