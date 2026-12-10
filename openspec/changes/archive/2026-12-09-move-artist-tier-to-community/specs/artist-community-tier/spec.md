## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Tier con filtro y búsqueda

**Reason**: el tier de la comunidad deja de ser una vista de la discografía; el filtro personal y el buscador son de la
discografía y no lo alcanzan.
**Migration**: ninguna; el tier se ve completo en la sección Comunidad.
