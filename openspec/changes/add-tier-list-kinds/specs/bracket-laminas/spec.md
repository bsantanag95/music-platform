## MODIFIED Requirements

### Requirement: De un cuadro completo a una tier list

Al completar un cuadro, su editor SHALL ofrecer ordenar a los mismos participantes en una tier list. Aceptar MUST crear una tier list privada de ese
tipo con el título del cuadro y abrir su editor: de discos, de canciones o de artistas, y desde un cuadro de músicos, una tier list de músicos del mismo
instrumento. Cada participante MUST ir al nivel de la nota de su dueño y los que no tienen nota, a la bandeja; los músicos, que no se ubican por nota,
MUST ir todos a la bandeja. El resultado del cuadro MUST NOT decidir los niveles, y el cuadro MUST NOT cambiar. El ofrecimiento MUST NOT aparecer en
uno con más participantes de los que admite una tier list (50) ni antes de tener campeón.

#### Scenario: Cuadro de discos completo
- **WHEN** se elige al campeón de un cuadro de 8 discos, 6 de ellos valorados
- **THEN** el cierre ofrece ordenarlos y, al aceptar, se abre una tier list privada con 6 ubicados y 2 en la bandeja

#### Scenario: Cuadro de artistas
- **WHEN** se completa un cuadro de 8 artistas, 3 de ellos valorados
- **THEN** el cierre ofrece ordenarlos y, al aceptar, se abre una tier list de artistas privada con 3 ubicados y 5 en la bandeja

#### Scenario: Cuadro de músicos
- **WHEN** se completa un cuadro de 8 bateristas
- **THEN** el cierre ofrece ordenarlos y, al aceptar, se abre una tier list de músicos de batería privada con los 8 en la bandeja

#### Scenario: Cuadro de 64
- **WHEN** se completa un cuadro de 64 canciones
- **THEN** no se ofrece la tier list

#### Scenario: Falla al crear
- **WHEN** la tier list no se puede crear
- **THEN** se avisa del error en el mismo lugar y el cuadro sigue completo
