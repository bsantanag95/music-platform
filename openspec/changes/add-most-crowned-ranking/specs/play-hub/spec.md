## ADDED Requirements

### Requirement: Los más coronados
La vista Cuadros de Torneos SHALL mostrar, sin filtros ni búsqueda activos, el bloque «Los más coronados»: por tipo de participante
(artistas, discos, canciones), los que más veces fueron campeones en los cuadros terminados de los torneos con página y al menos 3
jugadas, con sus veces campeón, finales y torneos, y un enlace a su ficha. Solo SHALL entrar quien aparece en al menos 2 de esos torneos y
fue campeón al menos una vez. El orden SHALL ser veces campeón, luego finales, luego porcentaje de cruces ganados. Las cifras SHALL contar
los cuadros de cualquier audiencia, sin nombres, y SHALL NOT decir quién coronó a nadie. «Ver todo» SHALL llevar a una página con los 50
primeros del tipo elegido. Sin nadie que pase el umbral, el bloque SHALL NOT mostrarse.

#### Scenario: Ranking por títulos
- **WHEN** un disco fue campeón 7 veces en 3 torneos y otro 5 veces en 2
- **THEN** el primero aparece antes, con «7 veces campeón» y «en 3 torneos»

#### Scenario: Un solo torneo
- **WHEN** una canción ganó 20 cuadros de un único torneo
- **THEN** no aparece en el ranking

#### Scenario: Elegir el tipo
- **WHEN** alguien elige «Canciones» en el bloque
- **THEN** ve el ranking de canciones y «Ver todo» lleva a la página completa de canciones

#### Scenario: Con filtros
- **WHEN** la lista de Cuadros tiene una búsqueda o un filtro activo
- **THEN** el bloque no se muestra
