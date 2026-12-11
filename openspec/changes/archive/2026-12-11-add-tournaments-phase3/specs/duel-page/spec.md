## ADDED Requirements

### Requirement: Compartir el voto propio

Después de votar, el duelo SHALL ofrecer "Compartir mi voto", que abre la hoja de compartir con la imagen "Mi voto" del lado
votado. Sin voto MUST NOT aparecer.

#### Scenario: Tras votar
- **WHEN** quien tiene sesión vota el lado B
- **THEN** aparece "Compartir mi voto" y la hoja usa la referencia `<id>.b`
