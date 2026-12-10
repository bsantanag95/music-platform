# artist-community-tier Specification

## Purpose
Vista «Tier» de la discografía de un artista: cada disco ubicado de S a F según la media de las valoraciones de la comunidad, solo con 5 o más valoraciones; los demás quedan en una franja aparte.
## Requirements
### Requirement: Nivel de la comunidad de un disco

El sistema SHALL calcular el nivel de la comunidad de cada disco de la discografía a partir de la misma media de
estrellas y el mismo conteo que muestra la columna Media: la media se lleva a la escala de la casa interpolando
linealmente entre el punto medio de la banda de cada valor de estrellas (½★ → 10,5, 1★ → 28, 1,5★ → 43,
2★ → 55,5, 2,5★ → 65,5, 3★ → 75,5, 3,5★ → 83, 4★ → 88, 4,5★ → 93, 5★ → 98), redondeada y acotada a 1–100, y el nivel es el tramo
de esa escala (S = 91–100, A = 81–90, B = 71–80, C = 61–70, D = 51–60, E = 21–50, F = 1–20; mismos índices que
`DEFAULT_TIER_LABELS`). Una media entera o de medio punto SHALL quedar así en el mismo nivel que una valoración con
esas estrellas. Un disco con menos de 5 valoraciones (`COMMUNITY_MIN_COUNT`) SHALL NOT tener nivel. El nivel SHALL
calcularse en cada carga, sin guardarse.

#### Scenario: Media alta

- **WHEN** un disco tiene 12 valoraciones con media 4,6 estrellas
- **THEN** su puntaje en la escala es 94 y su nivel es S

#### Scenario: Borde de tramo

- **WHEN** un disco tiene 8 valoraciones con media 4,3 estrellas
- **THEN** su puntaje en la escala es 91 y su nivel es S; con media 4,2 es 90 y su nivel es A

#### Scenario: Media intermedia

- **WHEN** un disco tiene 6 valoraciones con media 3,7 estrellas
- **THEN** su puntaje en la escala es 85 y su nivel es A

#### Scenario: Bajo el umbral

- **WHEN** un disco tiene 4 valoraciones
- **THEN** no tiene nivel de la comunidad

#### Scenario: Cambia con las notas

- **WHEN** nuevas valoraciones bajan la media de un disco de S a A
- **THEN** la próxima carga de la página lo muestra en A

### Requirement: Vista Tier de la discografía

El tier de la comunidad del artista SHALL mostrarse en la sección «Comunidad» (capacidad `artist-community-section`),
siempre a la vista, sin que haya que elegirlo, y SHALL NOT ser una vista de la discografía. Se arma con los discos de
Principal o, si Principal no tiene discos, con los de la primera sección que tenga. SHALL mostrar los siete niveles en
orden S a F, cada uno con su letra, su color de la escala de la casa y su rango como texto accesible (por ejemplo «S, 91
a 100»), y dentro de cada nivel sus discos, ordenados por puntaje descendente y luego por año ascendente. Los niveles
vacíos SHALL mostrarse como una franja angosta, para que la escala se lea completa. Cada disco SHALL mostrar su carátula
(o un cuadro con su título si no la tiene), como las tier lists de autor, y SHALL llevar a la página del disco; su
título, su media y su cantidad de valoraciones SHALL estar en el texto accesible y en el tooltip. Álbumes y EP SHALL
mezclarse en los mismos niveles, con la etiqueta «EP» en los EP. El tier SHALL llevar el encabezado «Tier de la
comunidad» y una línea que diga que se arma con la media de las valoraciones y cambia cuando cambian las notas, para no
confundirse con una tier list de autor.

#### Scenario: Discos en sus niveles

- **WHEN** una persona abre un artista cuyos discos de Principal tienen media 4,8, 4,2 y 3,1
- **THEN** en la sección Comunidad el primero está en S, el segundo en A, el tercero en C, y los niveles B, D, E y F
  aparecen vacíos

#### Scenario: Ir al disco

- **WHEN** una persona toca un disco del tier de la comunidad
- **THEN** abre la página de ese disco

#### Scenario: Diferenciada de una tier list de autor

- **WHEN** una persona mira el tier de la comunidad
- **THEN** ve el encabezado «Tier de la comunidad» y la aclaración de que se calcula con la media de las valoraciones

### Requirement: Discos sin votos suficientes

Los discos sin nivel de la comunidad SHALL aparecer después de los niveles en una franja «Sin votos suficientes»,
plegada por defecto, con su cantidad. Si ningún disco tiene nivel, el tier SHALL mostrar en lugar de los niveles un
mensaje que diga que todavía no hay votos suficientes para armar el tier de la comunidad, y la franja con los discos.
El tier SHALL NOT repetir la acción «Arma la tuya»: la ofrece el estante de tier lists, en la misma sección.

#### Scenario: Franja plegada

- **WHEN** Principal tiene 10 discos y 3 tienen menos de 5 valoraciones
- **THEN** debajo de los niveles aparece «Sin votos suficientes (3)» plegada, y al desplegarla se ven esos 3 discos

#### Scenario: Ningún disco con nivel

- **WHEN** ningún disco de Principal llega a 5 valoraciones
- **THEN** la sección Comunidad muestra el mensaje de votos insuficientes y la franja con los discos, y «Arma la tuya»
  aparece una sola vez, en el estante de tier lists

