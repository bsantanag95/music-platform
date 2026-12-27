## REMOVED Requirements

### Requirement: Me mueve

**Reason**: el botón solo guardaba el género en el perfil, su nombre no lo explicaba y el perfil ya tiene un editor para eso.

**Migration**: «Géneros que me mueven» se edita desde el perfil, con el mismo tope de 5. Se retiran `PUT` y `DELETE /api/me/profile/genres/{slug}` y el código `MUSIC_IDENTITY_GENRES_FULL`; los géneros ya elegidos no cambian.

### Requirement: Personas a las que les mueve el género

**Reason**: acompañaba al botón «Me mueve» en la cabecera.

**Migration**: ninguna; la cifra no se muestra en otro lugar.

## MODIFIED Requirements

### Requirement: Tu huella en el género

Con sesión, el Resumen SHALL mostrar la sección "Tu huella en este género", calculada solo con los datos del propio
lector sobre los álbumes del género o de sus subgéneros: cantidad de álbumes que valoró, su media de estrellas, sus 3
álbumes mejor valorados (a igualdad, el más reciente primero) y cantidad de álbumes del género en su lista Pendiente.
Una persona sin sesión SHALL NOT ver la sección ni provocar su cálculo. Si no tiene actividad en el género, la sección
SHALL mostrar una invitación a «Por dónde empezar» o, si esa sección no se muestra con ese título, a la pestaña Álbumes. La huella de
una persona SHALL NOT mostrarse a terceros.

#### Scenario: Lector con actividad

- **WHEN** una persona que valoró 7 álbumes del género abre la página
- **THEN** ve "7 álbumes valorados", su media y sus 3 favoritos del género

#### Scenario: Lector sin actividad

- **WHEN** una persona sin valoraciones ni pendientes del género abre la página
- **THEN** ve la invitación a empezar y ninguna cifra en cero

#### Scenario: Visitante anónimo

- **WHEN** una persona sin sesión abre la página
- **THEN** no ve la sección
