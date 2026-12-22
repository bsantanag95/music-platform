# musician-tournaments Specification

## Purpose
Cuadros y torneos de músicos por instrumento: quién puede participar, cómo se sugieren y cómo se siembran, sin usar las notas de artista.
## Requirements
### Requirement: Instrumento del torneo de músicos
Un torneo de músicos SHALL enfrentar a personas en un solo instrumento: guitarra, bajo, batería, teclados o voz. El instrumento MUST elegirse al crear el
cuadro y MUST NOT cambiar después. La base MUST rechazar un instrumento fuera de esa lista y un instrumento en un torneo de discos o de canciones.

#### Scenario: Crear sin instrumento
- **WHEN** alguien elige «Músicos» y no elige instrumento
- **THEN** no puede crear el cuadro y el formulario pide elegirlo

#### Scenario: Instrumento en un cuadro de discos
- **WHEN** la API recibe un cuadro de discos con `instrument: "guitar"`
- **THEN** responde 400 y no crea nada

#### Scenario: El mismo músico en dos instrumentos
- **WHEN** se crea un cuadro de bateristas y otro de guitarristas, los dos con Dave Grohl
- **THEN** son dos torneos distintos y los votos de uno no cuentan en el otro

### Requirement: Quién puede participar
Un cuadro de músicos SHALL admitir artistas del catálogo que sean personas o cuyo tipo todavía no se conoce, y MUST rechazar grupos y «varios artistas».
MUST NOT exigir que el catálogo tenga registrado ese instrumento para el músico.

#### Scenario: Músico sin datos
- **WHEN** alguien agrega con el buscador a Jimi Hendrix, que no tiene instrumentos registrados, a un cuadro de guitarristas
- **THEN** queda como participante

#### Scenario: Un grupo
- **WHEN** la API recibe un cuadro de músicos que incluye a Radiohead
- **THEN** responde 400 y no crea nada

### Requirement: Sugerencias por instrumento
Al elegir un instrumento, el formulario SHALL sugerir músicos que lo tocan según las formaciones y los músicos de apoyo del catálogo, con sus bandas, y
SHALL presentarlos como sugerencias, sin afirmar que la lista es completa ni un ranking. Los nombres de instrumentos de MusicBrainz MUST asignarse con una
tabla explícita. Los coros MUST NOT contar como voz. Los créditos de discos MUST NOT generar sugerencias. El buscador MUST estar disponible siempre,
también sin sugerencias. Pedir sugerencias MUST NOT salir a ningún proveedor externo.

#### Scenario: Guitarra
- **WHEN** alguien elige guitarra y el catálogo tiene a Brian May como guitarrista de Queen
- **THEN** Brian May aparece entre las sugerencias posibles con «Queen»

#### Scenario: Nombre parecido
- **WHEN** un músico solo tiene registrado `bassoon`
- **THEN** no aparece al elegir bajo

#### Scenario: Solo coros
- **WHEN** un músico solo tiene registrado `background vocals`
- **THEN** no aparece al elegir voz

#### Scenario: Sin sugerencias
- **WHEN** el catálogo no tiene músicos del instrumento elegido
- **THEN** el formulario lo dice y permite agregarlos con el buscador

#### Scenario: Cambiar de instrumento
- **WHEN** alguien ya eligió participantes y cambia el instrumento
- **THEN** las sugerencias cambian y los participantes elegidos se conservan

### Requirement: Bandas de cada músico
En un torneo de músicos, cada participante SHALL mostrar hasta dos bandas donde toca el instrumento del torneo, al armar, al jugar y en la lista de
participantes. Sin ese dato MUST NOT mostrarse un texto de relleno.

#### Scenario: Con bandas
- **WHEN** Jonny Greenwood aparece en un cruce de un cuadro de guitarristas
- **THEN** bajo su nombre se lee «Radiohead»

#### Scenario: Solista
- **WHEN** un participante no tiene bandas registradas
- **THEN** solo se ve su nombre

### Requirement: Fotos de los músicos
Las fotos SHALL cumplir las mismas reglas de licencia y crédito que las de cualquier artista. Al crear un cuadro de músicos, la ficha de los participantes
sin foto y con la ficha vencida SHALL pedirse en segundo plano, sin demorar la creación y pudiendo descartarse bajo carga. Sin foto disponible MUST verse
la carátula que representa su retrato (artist-header) o, sin carátulas, las iniciales.

#### Scenario: Sin foto libre
- **WHEN** un participante no tiene una foto con licencia libre y ningún disco propio con carátula
- **THEN** se ven sus iniciales y el cuadro se juega igual

#### Scenario: Proveedor caído
- **WHEN** MusicBrainz no responde al crear el cuadro
- **THEN** el cuadro se crea y se puede jugar

