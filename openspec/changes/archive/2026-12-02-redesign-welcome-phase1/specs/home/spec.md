## ADDED Requirements

### Requirement: Bienvenida pendiente en la cabecera de una cuenta con actividad

Para una persona con sesión que ya tiene actividad (la cabecera muestra el saludo y no la bienvenida de cuenta nueva) y cuyo onboarding está
pendiente (`onboarded_at` nula), la cabecera de Inicio SHALL mostrar una línea en prosa con un enlace a `/welcome` para completar su perfil
musical, dentro de la propia cabecera y sin caja ni bloque aparte. Una vez cerrado el onboarding, la línea SHALL desaparecer.

#### Scenario: Escucha registrada con la bienvenida a medias

- **WHEN** una persona registró una escucha desde la bienvenida, salió sin terminarla y abre Inicio
- **THEN** la cabecera muestra el saludo y una línea con un enlace a completar su perfil musical

#### Scenario: Bienvenida cerrada

- **WHEN** una persona con actividad que ya completó o saltó la bienvenida abre Inicio
- **THEN** la cabecera no muestra la línea ni el enlace a `/welcome`
