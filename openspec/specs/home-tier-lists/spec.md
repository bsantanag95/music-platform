# home-tier-lists Specification

## Purpose
Tier lists en Inicio con sesión: el estante de las de quienes sigue una persona (o las de la comunidad) y el aviso de la discografía que ya valoró casi entera y todavía no ordenó.
## Requirements
### Requirement: Tier lists en Inicio con sesión

Inicio con sesión SHALL mostrar, después de «Para jugar», hasta 3 tier lists de cuentas que sigue quien mira, las actualizadas más recientemente
primero. Si no hay ninguna visible, MUST mostrar en su lugar las más recientes de la comunidad, y el título MUST decir de cuáles se trata. El estante
MUST usar la visibilidad de la pestaña «Tier lists y Tops» de Listas, MUST NOT incluir Tops ni tier lists propias y MUST enlazar a esa pestaña. Sin
tier lists que mostrar, el estante MUST omitirse.

#### Scenario: Alguien a quien sigue publicó una
- **WHEN** una cuenta seguida tiene una tier list pública con discos ubicados
- **THEN** Inicio la muestra bajo un título que nombra a quienes sigue, sin mezclar otras de la comunidad

#### Scenario: Nadie de quienes sigue
- **WHEN** ninguna cuenta seguida tiene tier lists visibles y la comunidad sí
- **THEN** Inicio muestra las más recientes de la comunidad, con un título que lo dice y sin las propias

#### Scenario: Oculta por moderación
- **WHEN** la única tier list de quienes sigue fue ocultada por moderación
- **THEN** no aparece

### Requirement: Aviso de discografía casi valorada

Inicio con sesión SHALL avisar, como máximo de un artista, cuando quien mira valoró al menos 5 discos de su discografía principal y el 80 % o más de
ella, puso la última de esas notas en los últimos 30 días y no tiene ninguna tier list de ese artista. Si hay varios, MUST elegir el de la nota más
reciente. El aviso MUST decir cuántos discos valoró y de cuántos, y MUST ofrecer armar la tier list en un toque: nace privada, con cada disco en el
nivel de su nota. Solo MUST contar artistas con la discografía ya sincronizada. El aviso MUST verse aunque no haya estante de tier lists.

#### Scenario: Casi completa
- **WHEN** alguien valoró 11 de los 13 discos principales de un artista, el último ayer, y no lo ordenó
- **THEN** Inicio dice que valoró 11 de 13 y el botón crea la tier list y abre su editor

#### Scenario: Por debajo del umbral
- **WHEN** valoró 4 de 4 discos de un artista, o 7 de 10 de otro
- **THEN** no hay aviso para ninguno de los dos

#### Scenario: Ya la armó
- **WHEN** tiene una tier list de ese artista, aunque sea privada
- **THEN** no hay aviso de ese artista

#### Scenario: Notas viejas
- **WHEN** la última nota a un disco de ese artista es de hace más de 30 días
- **THEN** no hay aviso de ese artista

