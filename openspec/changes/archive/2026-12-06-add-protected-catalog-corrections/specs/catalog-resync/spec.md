## ADDED Requirements

### Requirement: La actualización respeta las correcciones

La actualización forzada SHALL conservar los datos corregidos, SHALL actualizar los demás y SHALL renovar lo último visto
en la fuente para cada dato corregido que la fuente devuelva. Su resumen SHALL NOT informar como cambiado un dato que no
cambió por estar corregido.

#### Scenario: Álbum con el título corregido

- **WHEN** quien cura actualiza desde la fuente un álbum cuyo título está corregido
- **THEN** la lista de canciones y los créditos se actualizan, el título corregido se conserva y el resumen no informa un
  cambio de título

#### Scenario: Artista con el nombre corregido

- **WHEN** quien cura actualiza un artista cuyo nombre está corregido
- **THEN** el nombre se conserva y queda visto el que devolvió la fuente
