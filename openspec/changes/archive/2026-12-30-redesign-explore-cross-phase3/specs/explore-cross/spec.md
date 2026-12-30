## MODIFIED Requirements

### Requirement: Cruce de género y década

La portada de `/{locale}/explore` SHALL abrir con un **cruce** (ancla `generos`): un selector con todas las familias de sonido que tienen álbumes, en
el orden de la taxonomía y con la foto de un artista y su nombre escrito; un selector de épocas con "Todas" y cada década desde la más reciente hasta
1950; y hasta cinco discos del cruce elegido. El título principal de la página SHALL nombrar el cruce ("Explora Rock de los años 70", "Explora Jazz de
todas las épocas"). Elegir un sonido o una época SHALL cambiar los discos y el título sin salir de la página, y el cambio SHALL anunciarse a los
lectores de pantalla. Bajo los discos SHALL haber un enlace al listado completo del cruce y otro a la página de géneros de la A a la Z (capacidad `genre-index`) y, al final del selector de épocas, un desplegable "Antes de
1950" con un enlace al listado de cada década anterior con álbumes. El cruce SHALL NOT mostrar cifras de álbumes. Los créditos de las fotos mostradas
SHALL ofrecerse en un desplegable, con autor, licencia y enlace al archivo. Si los cruces no están disponibles, la portada SHALL omitirlo, SHALL
titularse "Explorar", SHALL conservar el enlace a la página de géneros y SHALL mostrar el resto de sus secciones.

#### Scenario: Elegir género y década

- **WHEN** una persona elige Metal y luego 1980s
- **THEN** ve hasta cinco discos de metal de los años 80 y el título "Explora Metal de los años 80", sin salir de la página

#### Scenario: Listado completo

- **WHEN** el cruce es Metal y 1980s y la persona activa "Ver todos los discos de Metal de los años 80"
- **THEN** llega a `/explore?familia=metal&decada=1980`

#### Scenario: Listado de todas las épocas

- **WHEN** el cruce es Jazz y "Todas" y la persona activa el enlace al listado
- **THEN** llega a `/explore?familia=jazz`

#### Scenario: Décadas anteriores a 1950

- **WHEN** hay álbumes de los años 30 y 40 y la persona abre "Antes de 1950"
- **THEN** ve un enlace a cada una de esas décadas, sin cifras

#### Scenario: Cruces no disponibles

- **WHEN** falla la lectura de los cruces
- **THEN** la portada se titula "Explorar" y muestra las demás secciones, y la visita siguiente vuelve a intentarlo

#### Scenario: Teléfono

- **WHEN** se abre la portada a 390 px
- **THEN** los selectores se desplazan en horizontal con la opción elegida a la vista, y la página no se desborda

#### Scenario: Género que no es un sonido del cruce

- **WHEN** una persona busca krautrock y activa «Géneros de la A a la Z» bajo los discos
- **THEN** llega a `/genres`, donde puede buscarlo por su nombre
