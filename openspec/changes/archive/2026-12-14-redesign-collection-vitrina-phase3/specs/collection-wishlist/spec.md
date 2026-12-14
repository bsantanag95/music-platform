## MODIFIED Requirements

### Requirement: Lo buscado como silueta
En Vitrina y en Lomos, cada entrada de deseo SHALL dibujarse como la silueta de su formato: la misma
forma que una copia, en línea discontinua, con la carátula atenuada, y sin apoyarse en la repisa.
"Cualquier formato" SHALL usar una funda neutra. Al pie SHALL ir el título (enlace al álbum), el
artista con el año y el formato, o "Ya tienes: …" si hay copias de ese álbum, además de "Lo
conseguí". La silueta SHALL NOT ser la única forma de saber que falta: la sección y el texto lo
dicen. En Lista, las entradas SHALL mostrarse como filas compactas.

#### Scenario: Silueta de un CD
- **WHEN** el dueño busca un álbum en CD
- **THEN** la sección muestra la caja del CD en línea discontinua con la carátula atenuada

#### Scenario: Cambiar a Lista
- **WHEN** el dueño elige Lista
- **THEN** sus copias y lo que busca se muestran como filas

#### Scenario: Lo buscado en Lomos
- **WHEN** el dueño elige Lomos
- **THEN** lo que busca sigue como siluetas bajo las repisas, con "Lo conseguí" a la vista
