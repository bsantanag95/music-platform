# artist-community-tier Specification

## Purpose
Tier de la comunidad en la sección Comunidad del artista: cada disco ubicado de S a F según su nota de la comunidad 1–100, solo con 5 o más valoraciones; los demás se ven debajo, con cuántas llevan y su menú para valorarlos.
## Requirements
### Requirement: Nivel de la comunidad de un disco

El sistema SHALL calcular el nivel de la comunidad de cada disco de la discografía a partir de su nota de la comunidad
en 1–100 (capacidad `community-score-badge`), la misma que muestra la insignia del álbum: el nivel es el tramo de la
escala que contiene esa nota (S = 91–100, A = 81–90, B = 71–80, C = 61–70, D = 51–60, E = 21–50, F = 1–20; mismos índices
que `DEFAULT_TIER_LABELS`). Un disco con menos de 5 valoraciones (`COMMUNITY_MIN_COUNT`) no tiene nota y SHALL NOT tener
nivel. El nivel SHALL calcularse en cada carga, sin guardarse.

#### Scenario: Media alta

- **WHEN** un disco tiene 12 valoraciones y nota de la comunidad 94
- **THEN** su nivel es S

#### Scenario: Borde de tramo

- **WHEN** un disco tiene 8 valoraciones y nota 91
- **THEN** su nivel es S; con nota 90 su nivel es A

#### Scenario: Media intermedia

- **WHEN** un disco tiene media 3,2 estrellas y nota de la comunidad 74
- **THEN** su nivel es B y la nota que muestra es 74, igual que la insignia de su página

#### Scenario: Bajo el umbral

- **WHEN** un disco tiene 4 valoraciones
- **THEN** no tiene nivel de la comunidad

#### Scenario: Cambia con las notas

- **WHEN** nuevas valoraciones bajan la nota de un disco de S a A
- **THEN** la próxima carga de la página lo muestra en A

### Requirement: Vista Tier de la discografía

El tier de la comunidad del artista SHALL mostrarse en la sección «Comunidad» (capacidad `artist-community-section`),
siempre a la vista, sin que haya que elegirlo, y SHALL NOT ser una vista de la discografía. Se arma con los discos de
Principal o, si Principal no tiene discos, con los de la primera sección que tenga. SHALL mostrar los niveles en orden
S a F, cada uno con su letra, su color de la escala de la casa y su rango como texto accesible (por ejemplo «S, 91 a
100»), y dentro de cada nivel sus discos, ordenados por nota descendente y luego por año ascendente. Los niveles vacíos
por debajo del último nivel con discos SHALL juntarse en una sola línea que diga que no tienen discos; los demás niveles
vacíos SHALL mostrarse como una franja angosta. Cada disco SHALL mostrar su carátula (o un cuadro con su título si no la
tiene) y su nota de la comunidad con el color de su nivel, y SHALL llevar a la página del disco; su título, su nota y su
cantidad de valoraciones SHALL estar en el texto accesible y en el tooltip. Álbumes y EP SHALL mezclarse en los mismos
niveles, con la etiqueta «EP» en los EP. La sección SHALL decir cuántos discos tienen nivel sobre el total. El tier SHALL
llevar un encabezado que lo atribuya a la comunidad y una línea que diga que se arma con las notas a partir de 5
valoraciones, para no confundirse con una tier list de autor.

#### Scenario: Discos en sus niveles

- **WHEN** una persona abre un artista cuyos discos de Principal tienen notas 95, 87 y 64
- **THEN** en la sección Comunidad el primero está en S, el segundo en A y el tercero en C, cada uno con su nota; B
  aparece como franja vacía, y D, E y F en una sola línea sin discos

#### Scenario: Ir al disco

- **WHEN** una persona toca la carátula de un disco del tier de la comunidad
- **THEN** abre la página de ese disco

#### Scenario: Diferenciada de una tier list de autor

- **WHEN** una persona mira el tier de la comunidad
- **THEN** ve que es de la comunidad y que se calcula con las notas a partir de 5 valoraciones

### Requirement: Discos sin votos suficientes

Los discos sin nivel de la comunidad SHALL aparecer a la vista después de los niveles, cada uno con su carátula y
cuántas valoraciones lleva de las 5 necesarias, también como texto y no solo como dibujo. SHALL ordenarse por cantidad de
valoraciones descendente y, a igualdad, del más reciente al más antiguo, con los que no tienen año al final. Con más de
12, los demás SHALL quedar en un desplegable con su cantidad. Cada uno SHALL llevar a su página y ofrecer el menú de
acciones del disco (capacidad `album-quick-actions`), desde donde se valora sin salir del artista; tras cambiar una
valoración, la sección SHALL mostrar el conteo y el nivel actualizados sin recargar a mano. Si ningún disco tiene nivel,
el tier SHALL mostrar, en lugar de los niveles, estos discos con su título y una frase que diga que el tier se arma con
las valoraciones y cuántas hacen falta. El tier SHALL NOT repetir la acción de armar la tier list propia.

#### Scenario: Franja plegada

- **WHEN** Principal tiene 20 discos y 15 tienen menos de 5 valoraciones
- **THEN** debajo de los niveles se ven 12 de esos discos con sus valoraciones y un desplegable con los 3 restantes

#### Scenario: Ningún disco con nivel

- **WHEN** Sabrina Carpenter tiene 9 discos en Principal y el más valorado lleva 2 valoraciones
- **THEN** la sección muestra los 9 con su carátula, su título y su conteo, ese disco primero con «2 de 5», y la
  invitación a armar la tier list propia aparece una sola vez

#### Scenario: Valorar desde la sección

- **WHEN** una persona con sesión valora desde el menú un disco que llevaba 4 valoraciones y cierra el menú
- **THEN** el disco pasa a su nivel con su nota, sin recargar la página a mano

#### Scenario: Valorar sin sesión

- **WHEN** una persona sin sesión abre el menú de un disco sin nivel
- **THEN** ve la misma invitación a iniciar sesión que en la discografía

