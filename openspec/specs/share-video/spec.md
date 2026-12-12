# share-video Specification

## Purpose
Video corto vertical de un cuadro con campeón, grabado en el navegador desde la hoja de compartir.
## Requirements
### Requirement: Video del cuadro
La hoja de compartir de un cuadro personal o de un torneo en vivo con campeón SHALL ofrecer crear un video vertical de 1080×1920 y unos 10
segundos: título, rondas en orden con quién avanza, y campeón, con la marca y la dirección del sitio en todo momento. SHALL llevar solo texto.

#### Scenario: Cuadro terminado
- **WHEN** quien tiene un cuadro con campeón abre la hoja y crea el video
- **THEN** obtiene un archivo para descargar o compartir

#### Scenario: Cuadro en juego
- **WHEN** el cuadro no tiene campeón
- **THEN** la hoja no ofrece el video

### Requirement: Generación en el navegador
El video SHALL generarse en el navegador y no subirse ni guardarse en el servidor. Si el navegador no puede grabar, la hoja SHALL NOT ofrecerlo. Si la
pestaña se oculta durante la grabación, SHALL cancelarse con un aviso.

#### Scenario: Navegador sin soporte
- **WHEN** el navegador no tiene `MediaRecorder` o no graba ningún formato de video
- **THEN** la hoja no muestra la opción de video

### Requirement: Visibilidad del video
El video de un cuadro propio no público SHALL ofrecerse solo a su dueño, como su imagen.

#### Scenario: Cuadro privado
- **WHEN** alguien sin acceso pide los datos para compartir un cuadro privado
- **THEN** recibe `404`

