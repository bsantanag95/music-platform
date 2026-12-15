## MODIFIED Requirements

### Requirement: Pronombres

Los pronombres SHALL ser opcionales y estar **apagados por defecto**: el editor SHALL mostrar un
interruptor «Mostrar mis pronombres en el perfil» apagado y, mientras lo esté, ni la lista ni el
ejemplo. Al encenderlo SHALL aparecer la lista cerrada (`he`, `she`, `they`) más «Otro» (un texto libre
de hasta 40 caracteres), sin ninguna opción elegida; encendido sin elegir no hay nada que guardar y el
perfil no muestra pronombres. Las claves SHALL mostrarse localizadas en el idioma de quien mira el
perfil: «él», «ella» y «elle» en español, «he/him», «she/her» y «they/them» en inglés. Una persona
SHALL tener a lo sumo una de las tres formas (de la lista, «Otro» o ninguna): elegir una SHALL
reemplazar a la anterior. Apagar el interruptor y guardar SHALL borrar los pronombres. El sistema SHALL
rechazar una clave fuera de la lista, un «Otro» vacío o de más de 40 caracteres, o una combinación de
lista y texto libre, con un error de validación localizado y sin modificar los datos. Los pronombres
escritos como texto libre antes de este cambio SHALL conservarse y tratarse como «Otro» con el
interruptor encendido.

#### Scenario: Apagados por defecto

- **WHEN** una persona sin pronombres abre Ajustes → Perfil
- **THEN** ve el interruptor apagado, sin lista de pronombres ni ejemplo, y el perfil no muestra pronombres

#### Scenario: Encender sin elegir

- **WHEN** la persona enciende el interruptor y no elige ninguna opción
- **THEN** el editor muestra la lista sin opción elegida y una indicación para elegir, no habilita guardar
  por ese motivo y el perfil no muestra pronombres

#### Scenario: Elegir de la lista

- **WHEN** el dueño enciende el interruptor, elige «Ella» y guarda
- **THEN** el perfil guarda la clave `she`, borra cualquier texto libre anterior y muestra «ella» a
  quien lo abre en español y «she/her» a quien lo abre en inglés

#### Scenario: Escribir otros

- **WHEN** el dueño enciende el interruptor, elige «Otro», escribe "ellx" y guarda
- **THEN** el perfil guarda el texto, deja la lista sin valor y muestra «ellx»

#### Scenario: Otro vacío

- **WHEN** un cliente envía «Otro» sin texto
- **THEN** la API responde con un error de validación y los pronombres anteriores no cambian

#### Scenario: Clave desconocida

- **WHEN** un cliente envía `xe` como pronombre de la lista
- **THEN** la API responde con un error de validación

#### Scenario: Quitar los pronombres

- **WHEN** el dueño apaga el interruptor y guarda
- **THEN** el perfil no muestra pronombres, ni de la lista ni libres

#### Scenario: Pronombres ya guardados

- **WHEN** una persona con pronombres guardados abre Ajustes → Perfil
- **THEN** el interruptor está encendido y muestra su elección

#### Scenario: Pronombres libres anteriores

- **WHEN** se aplica este cambio sobre un perfil cuyos pronombres eran el texto "she/they"
- **THEN** el texto se conserva, el interruptor arranca encendido, el editor lo muestra como «Otro» y el
  perfil lo sigue mostrando igual

### Requirement: Ejemplo de los pronombres en el editor

Con el interruptor de pronombres encendido y una opción elegida, el editor SHALL mostrar, junto al
selector, una frase de ejemplo rotulada «Ejemplo» que cambia en vivo con la opción elegida y usa el
nombre visible de la persona. En inglés la frase SHALL usar el posesivo que corresponde (*his*, *her* o
*their*); en español, donde el posesivo no varía, SHALL usar el sujeto que corresponde (él, ella o elle).
Con «Otro» SHALL usar la forma neutra. Sin interruptor encendido o sin opción elegida no SHALL mostrarse
el ejemplo. El ejemplo es una ilustración y SHALL NOT alterar los textos de la interfaz.

#### Scenario: El ejemplo cambia con la opción

- **WHEN** el dueño, con la interfaz en inglés, alterna entre «She / her» y «They / their»
- **THEN** el ejemplo pasa de «Ana added Pride to her want-to-listen list» a «Ana added Pride to their
  want-to-listen list»

#### Scenario: Ejemplo en español

- **WHEN** el dueño, con la interfaz en español, elige «Ella»
- **THEN** el ejemplo muestra el sujeto «Ella» en la frase

#### Scenario: Con «Otro»

- **WHEN** el dueño elige «Otro»
- **THEN** el ejemplo usa la forma neutra y lo indica

#### Scenario: Sin pronombres

- **WHEN** el interruptor está apagado o no se ha elegido ninguna opción
- **THEN** el editor no muestra el ejemplo

#### Scenario: Los textos de la interfaz no cambian

- **WHEN** una persona elige «Ella» como pronombres
- **THEN** los textos de la interfaz que hablan de ella siguen siendo los mismos que para cualquier otra
  persona
