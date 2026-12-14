## MODIFIED Requirements

### Requirement: Imágenes y tamaño de las tarjetas de listas

El mosaico de una tarjeta de lista SHALL usar tantas imágenes como tenga la lista, hasta cuatro, sin rellenar huecos con
siluetas de disco ni recortar una imagen fuera del cuadrado: una sola imagen SHALL ocupar la caja, dos SHALL dividirla en
mitades y tres SHALL ocupar tres celdas de una grilla de 2×2, con la cuarta como una celda neutra que muestra los ítems
restantes ("+N") o, si no hay más, el tipo de la lista. Sin ninguna, SHALL mostrarse una única silueta de disco. Las
imágenes SHALL ser la carátula del álbum, la de un álbum representativo de una canción y, en una lista de artistas, la foto
del artista si no fue retirada, recortada en círculo dentro de su celda, salvo en `/me/lists`, donde es cuadrada. La primera de "Destacadas" SHALL
presentarse como exhibidor, con sus carátulas en abanico en lugar del mosaico (ver "Destacadas como exhibidor").

#### Scenario: Lista con dos imágenes

- **WHEN** una lista tiene dos álbumes con carátula
- **THEN** su mosaico muestra las dos carátulas en mitades, sin discos vacíos

#### Scenario: Lista de artistas

- **WHEN** una lista de artistas tiene artistas con foto
- **THEN** su mosaico muestra esas fotos, en círculo fuera de `/me/lists` y cuadradas en `/me/lists`

#### Scenario: Una sola destacada

- **WHEN** "Destacadas" tiene una sola lista
- **THEN** se presenta como exhibidor a todo el ancho, con sus carátulas en abanico en lugar del mosaico

#### Scenario: Lista con tres imágenes

- **WHEN** una lista de cinco álbumes tiene carátula solo en tres
- **THEN** su mosaico muestra las tres carátulas cuadradas y una cuarta celda con "+2", sin recortar ninguna
