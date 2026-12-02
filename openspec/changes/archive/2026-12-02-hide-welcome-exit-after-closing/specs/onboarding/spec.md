## MODIFIED Requirements

### Requirement: La bienvenida se muestra con navegación reducida

La ruta `/[locale]/welcome` SHALL mostrarse como pantalla de foco: el Header SHALL reducirse al logo (enlazado a Inicio), a una salida **«Terminar más tarde»** que lleva a Inicio sin cerrar el onboarding y al selector de idioma, y el pie SHALL reducirse a la atribución de fuentes de datos y a los enlaces legales. «Terminar más tarde» SHALL ofrecerse solo mientras el onboarding siga abierto: una vez cerrado, en el resumen, el Header SHALL quedar en el logo y el selector de idioma. La bienvenida SHALL NOT mostrar el buscador, la navegación general, las acciones rápidas, el menú de usuario ni los grupos de navegación, cuenta, recursos y redes del pie.

#### Scenario: Navegación reducida

- **WHEN** una persona abre `/welcome`
- **THEN** el Header solo tiene el logo, «Terminar más tarde» y el selector de idioma, y el pie solo tiene la atribución de fuentes y los enlaces legales

#### Scenario: Salida a Inicio

- **WHEN** la persona toca el logo desde la bienvenida
- **THEN** va a Inicio, el onboarding sigue pendiente y Inicio ofrece el enlace para retomarlo

#### Scenario: Terminar más tarde

- **WHEN** la persona eligió dos álbumes y toca «Terminar más tarde»
- **THEN** va a Inicio, los dos álbumes siguen siendo favoritos, el onboarding sigue pendiente e Inicio ofrece retomarlo

#### Scenario: Sin «Terminar más tarde» en el resumen

- **WHEN** la persona toca «Terminar» en el último paso y ve el resumen «Todo listo»
- **THEN** el Header ya no ofrece «Terminar más tarde»: solo el logo y el selector de idioma

#### Scenario: Idioma

- **WHEN** la persona cambia de idioma desde el Header de la bienvenida
- **THEN** sigue en `/welcome` en el idioma elegido

#### Scenario: Al terminar, el sitio completo

- **WHEN** la persona cierra el onboarding y va a Inicio
- **THEN** el Header y el pie completos vuelven a mostrarse
