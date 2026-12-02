## ADDED Requirements

### Requirement: Riel con sesión nunca vacío

Con sesión, cuando la persona sigue a 3 o más usuarios, el riel de `/activity` SHALL mostrar «Gente que sigues» («People you follow»): hasta
6 de esas personas con su avatar y su nombre, cada una enlazada a su perfil, el total de personas seguidas y un enlace «Ver su actividad»
a la pestaña «Siguiendo» (`/activity?tab=following`). Con menos de 3 seguidos SHALL mostrarse «Sigue a más gente» en su lugar. Así, con
sesión, el riel SHALL tener siempre al menos un módulo, y por debajo de 1024px ese módulo SHALL mostrarse después de la lista.

Desde 1280px el riel SHALL medir 360px y la columna del feed SHALL poder crecer hasta 52rem.

#### Scenario: Sigue a muchas personas y no hay conversación

- **WHEN** una persona con sesión que sigue a 10 usuarios abre `/activity` y ningún disco tiene conversación esta semana
- **THEN** el riel muestra «Gente que sigues» con 6 personas, «10 personas» y «Ver su actividad» hacia `/activity?tab=following`

#### Scenario: Sigue a pocas personas

- **WHEN** una persona con sesión que sigue a 2 usuarios abre `/activity`
- **THEN** el riel muestra «Sigue a más gente» y no «Gente que sigues»

#### Scenario: Sin sesión

- **WHEN** una persona sin sesión abre `/activity`
- **THEN** el riel no muestra «Gente que sigues»
