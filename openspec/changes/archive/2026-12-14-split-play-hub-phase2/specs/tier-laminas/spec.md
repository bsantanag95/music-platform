## MODIFIED Requirements

### Requirement: Tier list entre las Láminas
Una tier list SHALL listarse en Mis juegos (`/me/games`) junto a las Láminas Top N, con su tipo a la vista, y SHALL quedar fuera de las superficies de listas
como ellas. Una tier list nueva con al menos un disco en un nivel SHALL entrar al feed con la entrada de las Láminas, con su audiencia y sus
exclusiones. Su exportación, su moderación y el borrado con la cuenta SHALL seguir las reglas de las Láminas.

#### Scenario: Mis listas
- **WHEN** una persona con una tier list abre `/me/lists`
- **THEN** la tier list no aparece

#### Scenario: Feed
- **WHEN** una persona hace pública una tier list con discos en niveles
- **THEN** sus seguidores ven la entrada de la Lámina en el feed

#### Scenario: Solo bandeja
- **WHEN** una tier list pública tiene todos sus discos en la bandeja
- **THEN** no entra al feed
