## MODIFIED Requirements

### Requirement: Dónde el puntaje no lleva color
El puntaje SHALL mostrarse sin color por nivel en: el texto corrido (avisos de guardado, tooltips, notificaciones y
frases dentro de un párrafo, como el de la columna "Tú" de la discografía), las etiquetas accesibles y el texto
alternativo, y los controles para elegir un puntaje (el deslizador del diálogo y sus botones), que son opciones y no
notas; el valor ya elegido sí va en su ficha. La media de estrellas de la comunidad SHALL mostrarse con estrellas, sin ficha ni color; la nota de la comunidad en 1–100 va
en su propia insignia (`community-score-badge`), con el borde en el color de su nivel.

#### Scenario: Aviso de guardado
- **WHEN** una persona guarda 4,5 estrellas con puntaje 86 desde las acciones rápidas
- **THEN** el aviso dice «★ 86/100 · Título» en texto, sin ficha de color

#### Scenario: Selector del puntaje
- **WHEN** una persona abre el diálogo del puntaje
- **THEN** el deslizador y sus botones van sin color y el valor elegido se muestra en su ficha, que cambia de color al
  pasar de un nivel a otro

#### Scenario: Media de la comunidad
- **WHEN** la cabecera de un álbum muestra la media de estrellas de la comunidad
- **THEN** la muestra con estrellas, sin ficha ni color por valor; la nota 1–100 de la comunidad va aparte, en su insignia
