## MODIFIED Requirements

### Requirement: Ventana que se agranda con pocos datos

La popularidad "ahora" SHALL calcularse por separado para álbumes, artistas y canciones sobre los gestos de los últimos 30 días.
Si así no hay al menos el mínimo del tipo (6 álbumes, contados después de dejar uno por artista, 5 artistas o 5 canciones) con 2 personas o más, SHALL probar con 90 días y
luego con todos los gestos, y en ese último paso SHALL aceptar objetivos con 1 persona. SHALL usar el primer escalón que alcance el
mínimo e informar cuál fue (últimos 30 días, últimos 3 meses o de siempre). Si ningún escalón lo alcanza, el tipo SHALL quedar sin
resultado. La fecha de un gesto SHALL ser la de su creación; la de una valoración, la de su última modificación.

#### Scenario: Mes con actividad suficiente

- **WHEN** en los últimos 30 días hay 8 discos de 8 artistas distintos con al menos 2 personas
- **THEN** los álbumes populares son los de esos 30 días y la ventana informada es "últimos 30 días"

#### Scenario: Pocos datos

- **WHEN** en 30 y en 90 días no se llega al mínimo, pero desde siempre hay 10 discos con al menos 1 persona
- **THEN** se muestran esos discos y la ventana informada es "de siempre"

#### Scenario: Sin datos

- **WHEN** no hay ningún gesto sobre canciones
- **THEN** el tipo canciones queda sin resultado

## ADDED Requirements

### Requirement: Un disco por artista en los álbumes populares de ahora

Los álbumes de la popularidad "ahora" SHALL incluir como máximo **un disco por artista**: el de mayor puntuación de su primer artista principal. Los discos de
"Various Artists" y los que no tienen artista principal SHALL NOT agruparse entre sí. El límite SHALL aplicarse antes de comprobar el mínimo de la ventana y antes del
tope de resultados. SHALL NOT aplicarse a las canciones, al orden "Populares" de los listados ni a la colección "Lo más popular del mes", que usan la misma
puntuación sin este límite.

#### Scenario: Un artista con muchos discos

- **WHEN** los nueve discos más populares de los últimos 30 días son del mismo artista y hay otros ocho artistas con un disco que cumple
- **THEN** el resultado tiene nueve discos, uno por artista, en orden de puntuación

#### Scenario: La ventana se agranda por falta de artistas

- **WHEN** en 30 días hay diez discos de dos artistas, en 90 días trece discos de cinco artistas y desde siempre más de seis artistas
- **THEN** se usan todos los gestos y la ventana informada es "de siempre"

#### Scenario: Recopilatorios de varios artistas

- **WHEN** dos recopilatorios de "Various Artists" están entre los más populares
- **THEN** los dos pueden aparecer

#### Scenario: El orden Populares no cambia

- **WHEN** una persona ordena por "Populares" un listado con tres discos populares del mismo artista
- **THEN** los tres aparecen, en su orden
