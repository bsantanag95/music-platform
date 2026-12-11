## ADDED Requirements

### Requirement: Imagen del torneo
La imagen de un torneo SHALL ser tipográfica, sin carátulas ni fotos, en Publicación (1080×1350), Historia (1080×1920) y
Enlace (1200×630): título, campeón de la comunidad (o "En juego" antes de 3 jugadas), número de jugadas y las rondas
desde la final, con la dirección impresa. Sin página del torneo, SHALL generarse la imagen genérica.

#### Scenario: Torneo sin página
- **WHEN** se pide la imagen de un torneo cuyos cuadros son todos privados
- **THEN** se genera la imagen genérica, sin título ni participantes
