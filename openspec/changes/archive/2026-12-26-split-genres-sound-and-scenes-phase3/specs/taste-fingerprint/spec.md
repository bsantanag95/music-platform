## MODIFIED Requirements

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
