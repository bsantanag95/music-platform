## ADDED Requirements

### Requirement: Desempate por difusión en la búsqueda de recordings por título

Cuando la búsqueda de Canciones consulta recordings **sin artista** (la consulta completa como
título, en texto libre o como frase exacta), la consulta a MusicBrainz SHALL llevar una cláusula
opcional que suma puntaje a las grabaciones con ediciones físicas (CD, vinilo, casete) o publicadas en
mercados grandes (US, GB, JP, DE, FR, Europa), con la forma `(T) OR ((T) AND <difusión>)`. Esa forma
SHALL coincidir exactamente con las mismas grabaciones que `T` (mismo `count`, misma paginación) y solo
reordenar los empates: un título popular coincide con cientos de grabaciones que MusicBrainz puntúa
igual y ordena de forma arbitraria, y sin el desempate la versión canónica puede no estar en la
primera página. La cláusula SHALL NOT filtrar (las canciones solo digitales siguen apareciendo) y
SHALL NOT añadir solicitudes a MusicBrainz. Las búsquedas con artista (cláusula `rgid` o
`artist:"…"`) no la llevan: ya están acotadas al artista.

#### Scenario: Original ausente de la primera página
- **WHEN** una persona busca `blinding lights` en Canciones, con o sin `purpose=pick`
- **THEN** la búsqueda de recordings por título lleva el desempate por difusión, la grabación de The
  Weeknd (115 ediciones) llega en la primera página y su grupo aparece primero

#### Scenario: Canción solo digital
- **WHEN** la única grabación con el título buscado solo tiene ediciones digitales
- **THEN** sigue apareciendo: el desempate suma puntaje, no filtra, y el `total` no cambia
