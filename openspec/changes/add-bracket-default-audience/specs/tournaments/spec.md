## MODIFIED Requirements

### Requirement: Arma la tuya sobre un cuadro
Quien puede ver un cuadro o la página de su torneo SHALL poder armar el suyo en ese torneo: un cuadro propio nuevo con
los mismos participantes y la misma siembra, sin elecciones, que nace con la audiencia por defecto de la cuenta (capability
`default-audience`; sin preferencia, la de las listas). Cada cuenta SHALL tener a lo sumo un
cuadro por torneo (índice único en la base); si ya tiene uno, "Arma la tuya" SHALL llevarla al suyo, sin cambiar su audiencia. Sin sesión, en la
página del torneo SHALL poder jugarlo entero en el navegador sin escribir nada en el servidor; lo jugado SHALL guardarse
solo en ese navegador y SHALL no contar en el resultado de la comunidad. Al registrarse o iniciar sesión desde ahí, SHALL
volver a la página del torneo y crear su cuadro con esas elecciones, validadas con las mismas reglas que el editor; si ya
tenía un cuadro en ese torneo, SHALL conservarse el suyo. En el cuadro compartido de otra persona, sin sesión SHALL poder
jugarlo igual, con la siembra del torneo y no la del cuadro compartido, y guardarlo de la misma forma; si el torneo no
tiene página, SHALL usarse la intención de Lámina existente. El dueño del cuadro copiado SHALL poder cambiar su propia
siembra, no los participantes. El cuadro con el que alguien crea un torneo SHALL seguir naciendo "Solo yo".

#### Scenario: Jugar el torneo de otra persona
- **WHEN** alguien con sesión y sin audiencia por defecto toca "Arma la tuya" en el cuadro público de Ana
- **THEN** se crea su cuadro para seguidores en el mismo torneo, con los mismos participantes y sin elecciones, y llega a su editor

#### Scenario: Con audiencia por defecto
- **WHEN** alguien con audiencia por defecto "Privado" toca "Arma la tuya"
- **THEN** su cuadro nace "Solo yo"

#### Scenario: Crear un torneo
- **WHEN** alguien con audiencia por defecto "Público" arma un cuadro nuevo desde una discografía
- **THEN** el cuadro nace "Solo yo" y el torneo no tiene página hasta que lo publique

#### Scenario: Ya lo jugó
- **WHEN** alguien que ya tiene un cuadro en ese torneo toca "Arma la tuya"
- **THEN** llega a su cuadro existente, con la audiencia que tenía, y no se crea otro

#### Scenario: Sin sesión
- **WHEN** un visitante sin cuenta abre el cuadro compartido de Ana, cuyo torneo tiene página, y toca «Jugar»
- **THEN** juega ahí mismo con la siembra del torneo, aunque Ana haya cambiado la suya, sin crear nada en el servidor

#### Scenario: Sin sesión y sin página del torneo
- **WHEN** un visitante sin cuenta abre un cuadro cuyo torneo no tiene página
- **THEN** va al registro con la intención de Lámina y, al volver con sesión, ve el mismo cuadro con el botón listo

#### Scenario: Jugar sin cuenta
- **WHEN** un visitante sin cuenta toca «Jugar» en la página de un torneo y elige ganadores hasta el campeón
- **THEN** ve su campeón sin haber creado nada en el servidor, y el resultado de la comunidad no cambia

#### Scenario: Guardar al registrarse
- **WHEN** ese visitante toca «Guarda tu cuadro», crea su cuenta y vuelve
- **THEN** tiene su cuadro en ese torneo, con su audiencia por defecto y las mismas elecciones, y sus elecciones a mano empiezan a contar

#### Scenario: Ya tenía cuadro
- **WHEN** alguien juega sin sesión un torneo que ya jugó con su cuenta e inicia sesión para guardar
- **THEN** se conserva su cuadro de antes, no se pisa, y se le avisa

#### Scenario: El torneo cambió
- **WHEN** las elecciones guardadas en el navegador ya no encajan con los participantes del torneo
- **THEN** se crea su cuadro sin elecciones y se le avisa que las tendrá que volver a hacer
