## ADDED Requirements

### Requirement: Artista en los álbumes del género

Todo álbum mostrado en la página de género, en el Resumen y en la pestaña Álbumes, en cuadrícula o en lista, SHALL mostrar su artista principal. Los nombres SHALL resolverse en
lote. Un álbum sin artista principal SHALL mostrarse sin ese dato.

#### Scenario: Títulos iguales

- **WHEN** la pestaña Álbumes lista dos discos llamados «Splat!» de artistas distintos
- **THEN** cada tarjeta dice de quién es
