## MODIFIED Requirements

### Requirement: Lista de listas propias
El sistema SHALL permitir al usuario autenticado listar sus propias listas con paginación,
incluyendo por cada lista su título, descripción, tipo de entidad, audiencia, **cantidad de
ítems (`itemCount`) y las primeras carátulas disponibles de sus ítems (`coverThumbs`, hasta
un máximo fijo)** para la representación visual de la tarjeta. La respuesta SHALL aceptar
parámetros opcionales de **búsqueda por texto sobre el título de la lista (`q`), filtro por
tipo de entidad (`entityType`), filtro por tema (`theme`, uno del vocabulario o `none` para
las listas sin tema) y orden (`sort`, entre recencia y alfabético)**, combinables y
aplicados en el servidor sobre el conjunto completo de listas propias, no solo sobre la página
cargada. Las **listas fijadas** por el propietario SHALL aparecer primero, y dentro de cada
grupo (fijadas y no fijadas) el orden SHALL respetar el `sort` solicitado. Sin ningún
parámetro, el comportamiento SHALL ser equivalente al listado paginado por recencia previo,
ampliado con `itemCount` y `coverThumbs`. En `/me/lists`, la búsqueda, el tipo, el tema y el orden elegidos SHALL reflejarse
en la URL (`q`, `type`, `theme`, `sort`, solo cuando difieren del valor por defecto y sin crear entradas de historial) y la página
SHALL abrirse con esos filtros; un valor inválido SHALL ignorarse. Cada acción de una tarjeta propia SHALL nombrar la
lista en su nombre accesible. La respuesta SHALL incluir `counts`, cuántas listas propias hay de cada tipo de entidad
contadas sin `q`, `entityType` ni `theme`, que la página usa como cifras de los segmentos de tipo y como total de la pestaña.

#### Scenario: Listar listas propias
- **WHEN** un usuario autenticado abre su página de listas
- **THEN** ve sus listas paginadas, con las fijadas primero y el resto ordenado por la más
  reciente, cada una con su conteo de ítems y sus carátulas disponibles

#### Scenario: Sin listas
- **WHEN** un usuario sin listas abre su página de listas
- **THEN** ve un estado vacío localizado y no un error técnico

#### Scenario: Buscar entre las listas propias
- **WHEN** el usuario filtra sus listas con `q` coincidiendo parcialmente con el título de
  alguna
- **THEN** solo aparecen sus listas cuyo título coincide, sin distinguir mayúsculas ni acentos
  exactos, con paginación válida

#### Scenario: Filtrar y ordenar las listas propias
- **WHEN** el usuario filtra por `entityType=release-group` y pide `sort=alpha`
- **THEN** solo aparecen sus listas de álbumes, ordenadas alfabéticamente, con las fijadas
  primero

#### Scenario: Conteo y carátulas de una lista sin ítems
- **WHEN** una lista propia no tiene ítems
- **THEN** su `itemCount` es `0` y su `coverThumbs` es una colección vacía, sin error

#### Scenario: Parámetros inválidos
- **WHEN** el usuario envía un `entityType` o un `sort` fuera de los valores permitidos, o una
  paginación fuera de rango
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no ejecuta la lectura

#### Scenario: Filtros que sobreviven a la recarga
- **WHEN** el usuario busca "aor", elige Canciones y recarga la página
- **THEN** la URL lleva `?q=aor&type=recording` y la página abre con esos filtros aplicados

#### Scenario: Cifras por tipo sin filtros
- **WHEN** el usuario tiene 7 listas de álbumes, 4 de artistas y 3 de canciones y busca "aor"
- **THEN** la respuesta trae `counts` 7 / 4 / 3 y la pestaña "Mis listas" muestra 14

#### Scenario: Filtrar por tema
- **WHEN** el usuario elige "Ranking personal" en el filtro de tema de "Mis listas" y recarga la página
- **THEN** la URL lleva `?theme=personal_ranking` y solo aparecen sus listas con ese tema

#### Scenario: Filtrar las listas sin tema
- **WHEN** el usuario abre `/me/lists?theme=none`
- **THEN** solo aparecen sus listas sin tema; si no hay ninguna, la página dice que todas tienen tema
