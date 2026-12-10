## MODIFIED Requirements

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
