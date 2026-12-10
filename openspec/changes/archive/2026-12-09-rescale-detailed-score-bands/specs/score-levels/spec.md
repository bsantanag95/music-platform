## MODIFIED Requirements

### Requirement: Siete niveles del puntaje alineados con las estrellas
El sistema SHALL definir en un único módulo una escala de siete niveles para el puntaje 1–100: Muy alto 91–100,
Alto 81–90, Medio alto 71–80, Medio 61–70, Medio bajo 51–60, Bajo 21–50 y Muy bajo 1–20. Los rangos SHALL cubrir
1–100 sin huecos ni solapes, y la banda de cada valor de estrellas (`detailed-score`: ½★ = 1–20 … 5★ = 96–100)
SHALL caer entera en un único nivel. Los nombres de los niveles SHALL traducirse por idioma y describir el puntaje
propio, no la obra.

#### Scenario: Nivel de un puntaje
- **WHEN** se pide el nivel del puntaje 86
- **THEN** el nivel es Alto (81–90)

#### Scenario: Extremos de los niveles
- **WHEN** se piden los niveles de 1, 20, 21, 50, 51, 60, 61, 70, 71, 80, 81, 90, 91 y 100
- **THEN** son Muy bajo, Muy bajo, Bajo, Bajo, Medio bajo, Medio bajo, Medio, Medio, Medio alto, Medio alto, Alto,
  Alto, Muy alto y Muy alto

#### Scenario: Cada banda de estrellas en un solo nivel
- **WHEN** se recorren los diez valores de estrellas de ½ a 5
- **THEN** todos los puntajes de la banda de cada valor caen en el mismo nivel: 4,5★ y 5★ en Muy alto, 3,5★ y 4★ en
  Alto, 3★ en Medio alto, 2,5★ en Medio, 2★ en Medio bajo, 1★ y 1,5★ en Bajo y ½★ en Muy bajo
