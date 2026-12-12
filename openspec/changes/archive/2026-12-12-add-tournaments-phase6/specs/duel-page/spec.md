## ADDED Requirements

### Requirement: Duelos de un torneo en vivo
Un duelo de un torneo en vivo SHALL mostrar la miga de su torneo, su ronda y su ventana de voto. Al cerrar SHALL mostrar el reparto congelado y
quién avanza, con el criterio si fue un desempate.

#### Scenario: Duelo cerrado por desempate
- **WHEN** se abre un duelo en vivo cerrado con igualdad de votos
- **THEN** se ve quién avanzó y con qué criterio
