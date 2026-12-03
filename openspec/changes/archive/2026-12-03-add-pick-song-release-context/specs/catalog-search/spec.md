## MODIFIED Requirements

### Requirement: Modo de elección en Canciones

`GET /api/catalog/search?type=song` SHALL aceptar el parámetro opcional `purpose`. Con `purpose=pick` (usado
por los buscadores que eligen un objetivo, como el diálogo de acciones rápidas), la búsqueda de Canciones SHALL
seguir la misma detección de interpretación, filtro de relevancia, agrupación por (canción, artista) y orden que
sin el parámetro, pero:

- SHALL NOT browséar apariciones ni hacer otras solicitudes a MusicBrainz para dar contexto. Un grupo con grabación
  local SHALL devolver en `albums` las apariciones que el catálogo ya conoce. Un grupo resuelto desde MusicBrainz
  SHALL tomar el contexto de las ediciones que ya trae la respuesta de la búsqueda de recordings: el primer release-group
  en el orden de las apariciones (estudio, single/EP, recopilatorio, en vivo/otros; dentro de cada categoría, el año
  más antiguo); si ese release-group ya existe en el catálogo SHALL
  devolverlo en `albums`, y si no SHALL devolver `releaseContext` con su título y año, sin crear stubs ni escribir
  en la base. Resolver qué release-groups existen SHALL hacerse en una sola consulta local para todos los grupos;
- **cada** grupo devuelto SHALL tener grabación identidad (`recordingId` y `mbid` no nulos): la contribución
  local con más apariciones si el grupo tiene alguna; si no, la primera grabación de MusicBrainz del grupo en
  orden de score que no tenga `disambiguation` (versión de estudio) y, si todas la tienen, la primera;
- las grabaciones identidad que no existan en la base SHALL registrarse con sus créditos a partir de los datos
  de la búsqueda de recordings, sin solicitudes adicionales a MusicBrainz;
- la respuesta SHALL incluir como máximo 10 grupos, sin `nextOffset`.

Sin `purpose`, o con otro valor, el comportamiento SHALL ser el descrito en "Resolución de canciones hacia
álbumes que las contienen". El parámetro SHALL ignorarse en Artistas y Álbumes.

#### Scenario: Varias canciones elegibles

- **WHEN** se busca `megadeth` en Canciones con `purpose=pick` y MusicBrainz devuelve grabaciones de cinco
  canciones distintas de Megadeth
- **THEN** la respuesta tiene cinco grupos, todos con `recordingId` no nulo, sin que se browséen apariciones

#### Scenario: Prefiere la versión de estudio

- **WHEN** un grupo tiene, en orden de score, una grabación con `disambiguation` "live" y luego una sin
  `disambiguation`
- **THEN** la identidad del grupo es la grabación sin `disambiguation`

#### Scenario: Prefiere la grabación local

- **WHEN** un grupo tiene una grabación local con apariciones ingeridas
- **THEN** su identidad es esa grabación local, `albums` trae esas apariciones y no se registra ninguna grabación nueva para el grupo

#### Scenario: Contexto de texto de una canción solo remota

- **WHEN** un grupo se resuelve desde MusicBrainz y sus ediciones incluyen el álbum de estudio «After Hours» (2020), que no está en el catálogo
- **THEN** el grupo devuelve `albums: []` y `releaseContext: { title: "After Hours", year: 2020 }`, y no se crea ningún release-group

#### Scenario: Álbum de contexto ya en el catálogo

- **WHEN** el álbum de estudio de las ediciones de un grupo remoto ya existe en el catálogo
- **THEN** el grupo lo devuelve en `albums`, con su carátula, y sin `releaseContext`

#### Scenario: Sin purpose no cambia /search

- **WHEN** se busca `megadeth` en Canciones sin `purpose`
- **THEN** solo el primer grupo tiene `recordingId` y sus álbumes, como antes
