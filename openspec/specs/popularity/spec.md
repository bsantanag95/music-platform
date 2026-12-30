# popularity Specification

## Purpose
Puntuación de popularidad de álbumes, artistas y canciones: suma personas distintas con un peso por tipo de gesto y un tope por persona, respeta lo privado y las cuentas desactivadas, y calcula "ahora" con una ventana que se agranda cuando hay pocos datos (ADR 0041). La usan la sección Popular ahora de Explorar, el orden "Populares" de los listados y la colección mensual.
## Requirements
### Requirement: Puntuación de popularidad por personas distintas

El sistema SHALL calcular la popularidad de un álbum, un artista o una canción como la suma, sobre las **personas distintas**
que interactuaron con él, de los pesos de los **tipos de gesto** distintos que cada una hizo sobre ese objetivo, con un tope de 4 por
persona y objetivo. Los pesos SHALL ser: favorito 3; reseña 2; seguir al artista 2 (solo artistas); escucha registrada en el
diario, valoración, añadirlo a una lista y tenerlo en la colección 1; pendiente por escuchar y "en búsqueda" 0,5. Un mismo tipo de
gesto repetido por la misma persona sobre el mismo objetivo SHALL contar una sola vez. El valor de una valoración (sus estrellas)
SHALL NOT influir en la popularidad. A igualdad de puntuación SHALL ordenar por número de personas distintas, luego por la
actividad más reciente y luego por el identificador. Los pesos y el tope SHALL vivir en constantes del servicio.

#### Scenario: Diez escuchas de una persona

- **WHEN** una persona registra diez escuchas del mismo disco y nadie más interactúa con él
- **THEN** su puntuación es 1, no 10

#### Scenario: Varias personas pesan más que una muy activa

- **WHEN** una persona escucha, valora, reseña y marca favorito un disco A, y tres personas escuchan un disco B
- **THEN** A suma 4 (el tope) y B suma 3, y un cuarto oyente de B lo pondría por delante

#### Scenario: Las estrellas no cuentan como nota

- **WHEN** dos discos reciben cada uno una valoración de personas distintas, uno con 5 estrellas y otro con 1
- **THEN** ambos suman lo mismo por esa valoración

### Requirement: Qué gestos cuenta cada objetivo

Un **álbum** SHALL sumar los gestos hechos sobre ese álbum. Una **canción** SHALL sumar los gestos hechos sobre esa canción
(valoración, favorito, escucha y lista). Un **artista** SHALL sumar los gestos hechos directamente sobre él (seguirlo, favorito,
valoración, escucha, pendiente y lista) y los hechos sobre sus álbumes, atribuidos al artista principal del álbum (el primero
acreditado); el tope por persona SHALL aplicarse al artista en conjunto.

#### Scenario: Artista por sus discos

- **WHEN** una persona escucha dos discos de un artista sin seguirlo
- **THEN** el artista suma por esa persona, una sola vez y como mucho el tope

#### Scenario: Canción

- **WHEN** tres personas valoran una canción
- **THEN** la canción suma 3 y puede aparecer entre las canciones populares

### Requirement: Privacidad de la popularidad

La popularidad SHALL contar solo cuentas activas (no desactivadas). SHALL NOT contar los favoritos, escuchas del diario y discos de la
colección con audiencia `private`, ni los ítems de listas privadas, ni las reseñas ocultas por moderación. SHALL NOT exponer quién
interactuó. La cifra de personas de un objetivo SHALL mostrarse solo cuando alcanza 5; por debajo el objetivo SHALL aparecer sin
cifra.

#### Scenario: Escucha privada

- **WHEN** una persona registra una escucha con audiencia privada
- **THEN** esa escucha no suma a la popularidad del disco

#### Scenario: Cuenta desactivada

- **WHEN** una cuenta se desactiva
- **THEN** sus gestos dejan de contar en la popularidad

#### Scenario: Cifra con pocas personas

- **WHEN** un disco popular tiene 3 personas detrás
- **THEN** aparece en la sección sin mostrar "3 personas"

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

