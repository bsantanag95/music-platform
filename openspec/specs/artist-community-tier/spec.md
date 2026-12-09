# artist-community-tier Specification

## Purpose
Vista «Tier» de la discografía de un artista: cada disco ubicado de S a F según la media de las valoraciones de la comunidad, solo con 5 o más valoraciones; los demás quedan en una franja aparte.
## Requirements
### Requirement: Nivel de la comunidad de un disco

El sistema SHALL calcular el nivel de la comunidad de cada disco de la discografía a partir de la misma media de
estrellas y el mismo conteo que muestra la columna Media: la media se lleva a la escala de la casa como
`round(media × 20)`, acotada a 1–100, y el nivel es el tramo de esa escala (S = 91–100, A = 81–90, B = 71–80,
C = 61–70, D = 41–60, E = 21–40, F = 1–20; mismos índices que `DEFAULT_TIER_LABELS`). Un disco con menos de
5 valoraciones (`COMMUNITY_MIN_COUNT`) SHALL NOT tener nivel. El nivel SHALL calcularse en cada carga, sin
guardarse.

#### Scenario: Media alta

- **WHEN** un disco tiene 12 valoraciones con media 4,6 estrellas
- **THEN** su puntaje en la escala es 92 y su nivel es S

#### Scenario: Borde de tramo

- **WHEN** un disco tiene 8 valoraciones con media 4,5 estrellas
- **THEN** su puntaje en la escala es 90 y su nivel es A

#### Scenario: Bajo el umbral

- **WHEN** un disco tiene 4 valoraciones
- **THEN** no tiene nivel de la comunidad

#### Scenario: Cambia con las notas

- **WHEN** nuevas valoraciones bajan la media de un disco de S a A
- **THEN** la próxima carga de la página lo muestra en A

### Requirement: Vista Tier de la discografía

La vista «Tier» de una sección SHALL mostrar los siete niveles en orden S a F, cada uno con su letra, su color de
la escala de la casa y su rango como texto accesible (por ejemplo «S, 91 a 100»), y dentro de cada nivel los discos
de la sección con nivel, ordenados por puntaje descendente y luego por año ascendente. Los niveles vacíos SHALL
mostrarse como una franja angosta, para que la escala se lea completa. Cada disco SHALL mostrar su carátula
(o un cuadro con su título si no la tiene), como las tier lists de autor, y SHALL llevar a la página del disco; su
título, su media y su cantidad de valoraciones SHALL estar en el texto accesible y en el tooltip. En Principal, la vista SHALL mezclar álbumes y EP en
los mismos niveles, con la etiqueta «EP» en los EP. La vista SHALL llevar el encabezado «Tier de la comunidad» y una
línea que diga que se arma con la media de las valoraciones y cambia cuando cambian las notas, para no confundirse
con una tier list de autor.

#### Scenario: Discos en sus niveles

- **WHEN** una persona elige «Tier» en Principal de un artista con discos de media 4,8, 4,2 y 3,1
- **THEN** el primero está en S, el segundo en A, el tercero en C, y los niveles B, D, E y F aparecen vacíos

#### Scenario: Ir al disco

- **WHEN** una persona toca un disco en la vista Tier
- **THEN** abre la página de ese disco

#### Scenario: Diferenciada de una tier list de autor

- **WHEN** una persona abre la vista Tier
- **THEN** ve el encabezado «Tier de la comunidad» y la aclaración de que se calcula con la media de las valoraciones

### Requirement: Discos sin votos suficientes

Los discos de la sección sin nivel de la comunidad SHALL aparecer después de los niveles en una franja «Sin votos
suficientes», plegada por defecto, con su cantidad. Si ningún disco de la sección tiene nivel, la vista SHALL
mostrar en lugar de los niveles un mensaje que diga que todavía no hay votos suficientes para armar el tier de la
comunidad, y la franja con los discos. La vista SHALL NOT repetir la acción «Arma la tuya»: la ofrece el estante de
tier lists del artista, justo debajo de la discografía (capacidad `artist-tier-lists`).

#### Scenario: Franja plegada

- **WHEN** una sección tiene 10 discos y 3 tienen menos de 5 valoraciones
- **THEN** debajo de los niveles aparece «Sin votos suficientes (3)» plegada, y al desplegarla se ven esos 3 discos

#### Scenario: Ningún disco con nivel

- **WHEN** ningún disco de En vivo llega a 5 valoraciones y una persona elige «Tier» allí
- **THEN** ve el mensaje de votos insuficientes y la franja con los discos, y «Arma la tuya» aparece una sola vez en la página, en el
  estante de tier lists

### Requirement: Tier con filtro y búsqueda

El filtro personal de la discografía («Sin valorar» / «Tuyos») SHALL aplicarse también a la vista Tier igual que en
grilla y tabla: atenúa los discos sin esconderlos ni moverlos de nivel. Mientras se busca, la discografía SHALL mostrar los resultados como hasta ahora
(grupos en formato tabla), sin importar que la sección esté en «Tier». La vista Tier SHALL NOT usar la agrupación
por décadas.

#### Scenario: Filtro aplicado

- **WHEN** un usuario que valoró 2 discos de Principal elige «Sin valorar» en la vista Tier
- **THEN** esos 2 discos quedan atenuados en su nivel y el resto se ve igual

#### Scenario: Búsqueda en Tier

- **WHEN** una persona con la sección en «Tier» escribe en el buscador de la discografía
- **THEN** ve los resultados agrupados en tabla, y al vaciar el buscador vuelve a la vista Tier

