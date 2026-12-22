## Why

Un torneo oficial (fase 1) se arma a mano: el admin busca participantes uno por uno o toma la discografía de un artista. Lo que se
quería desde el principio es partir del catálogo que ya tenemos: «Nominados a Álbum del año, Grammy 2026», «Ganadores de Álbum del año
de los últimos años» o una lista editorial. Hoy eso obliga a escribir 5 a 30 nombres, con riesgo de dejar a alguien fuera.

## What Changes

- El editor de cuadros suma dos fuentes de participantes, **para cualquier persona** (son datos públicos del catálogo, igual que la
  discografía): **«Un premio»** y **«Una lista oficial»**.
- **Un premio:** se elige premio, ceremonia y categoría y se cargan sus nominados (o, con «Ganadores», los ganadores de esa categoría
  en todas las ceremonias). El tipo de participante lo fija la categoría (disco, canción o artista). Solo entran los nominados
  resueltos contra el catálogo y solo se ofrecen categorías con 4 o más.
- **Una lista oficial:** los ítems de una lista editorial publicada (`@exploracion`) del tipo elegido, en su orden.
- Los participantes cargados quedan editables como siempre (quitar, agregar, reordenar) antes de crear. El nombre se propone según
  la fuente («Nominados a Álbum del año · Grammy 2026»).
- En un torneo oficial las dos fuentes se ofrecen junto a la discografía y el buscador; las de datos privados (valoraciones,
  favoritos, mis listas) siguen sin ofrecerse.
- Sin migración. Los criterios por género o década no son fuente propia: ya existen como listas editoriales generadas, que entran por
  «Una lista oficial».

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `tournaments`: nuevas fuentes de participantes del editor de cuadros (premio y lista oficial).
