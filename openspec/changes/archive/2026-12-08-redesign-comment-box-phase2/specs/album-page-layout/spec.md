## MODIFIED Requirements

### Requirement: Comentarios sin sesión en una frase

Sin sesión, la sección de comentarios SHALL invitar a comentar una sola vez, con el bloque «Únete a la
conversación» de `comment-box` («Iniciar sesión» y «Crear cuenta»). Sin comentarios, ese bloque SHALL
decir también que todavía no hay comentarios y SHALL ser lo único que muestra la sección bajo el
título; con comentarios, SHALL ir arriba de la lista. El mismo comportamiento SHALL aplicarse en las
páginas de álbum, artista y canción, que comparten la sección.

#### Scenario: Álbum sin comentarios

- **WHEN** una persona sin sesión abre un álbum sin comentarios
- **THEN** ve un solo bloque que dice que todavía no hay comentarios, con «Iniciar sesión» y «Crear
  cuenta», y ningún otro estado vacío

#### Scenario: Con comentarios

- **WHEN** una persona sin sesión abre un álbum con comentarios
- **THEN** ve el bloque «Únete a la conversación» arriba de la lista
