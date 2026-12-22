## Why

Un cuadro entra a la actividad apenas se crea («Armó un cuadro»), antes de que nadie lo juegue, porque el código supone que «nace
completo». Desde que el cuadro tiene vista previa y se juega por rondas eso ya no es cierto: la actividad anuncia cuadros vacíos y no
dice cuándo alguien coronó a un campeón, que es el resultado que importa.

## What Changes

- Un cuadro entra a la actividad (Inicio, `/me/feed`, Recientes de `/activity` y la actividad propia) solo cuando tiene campeón, y la
  entrada dice a quién coronó: «Coronó a X campeón de un cuadro».
- Un cuadro sin terminar, o que vuelve a empezar, no aparece. La audiencia, la moderación y los bloqueos siguen igual.
- El diario de escucha (`/me/diary`) no cambia: registra escuchas de un disco, canción o artista con su contexto y reacción, y un cuadro
  no es una escucha. El resultado de un cuadro vive en el perfil (estante «Torneos»), «Juegos» y la actividad.
- El cuadro sigue naciendo privado; publicarlo sigue siendo un gesto explícito en la página del cuadro terminado.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `community-activity`: la fuente «Recientes» muestra un cuadro público solo con campeón y lo nombra.
- `activity-feed`: la Lámina del feed (propio y de seguidos) pide campeón en un cuadro y lo nombra.
