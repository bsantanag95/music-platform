## Why

La portada de Torneos parece un directorio vacío: el duelo ocupa una columna de 400 px junto a un hueco, se repite más abajo si es el
único, y un cuadro no muestra ni un participante. Lo destacado tampoco rota: si ya votaste el duelo del momento, te sigue saliendo.
Además, las fotos de los duelos son de Commons con licencias que exigen nombrar al autor, y la página no lo hace.

Dirección elegida: mockup D · Combinada (`mockups/tournaments-2026-12/d-combinada.html`). Esta es la fase 1 de 2: la portada. La fase 2
(lista única con búsqueda y filtros) irá en su propio cambio.

## What Changes

- **Tanda de hasta 5 duelos**, de a uno, con las fotos lado a lado. Al votar se ve el reparto y se pasa al siguiente. Con sesión, sin
  los ya votados ni los descartados.
- **«No conozco a ninguno» se recuerda** con sesión: ese duelo no vuelve a destacarse. Tabla nueva y ruta nueva.
- **Un cuadro destacado, dibujado** con sus primeros cruces: el más jugado de la semana, o uno que cambia cada día si hubo poca actividad.
- **Un torneo en vivo abierto ocupa el lugar del cuadro**, con sus cruces, su cierre y un enlace para votar. **BREAKING** (solo visible):
  los cruces ya no se votan dentro de la portada, sino en la página del torneo.
- **Estantes sin repetir** lo destacado, con encabezados más chicos.
- **Formatos sin contenido:** si no hay torneos en vivo o ligas, una línea lo dice y explica cómo crear cada formato.
- **Crédito de las fotos** en el duelo (aquí, en Inicio y en su página) y en lo destacado.
- **Página de un cuadro sin sesión:** «Juega este torneo» deja de aparecer dos veces.

Fuera de alcance: búsqueda, filtros, orden, contadores en las pestañas y género del torneo (fase 2); selección manual de destacados.

## Capabilities

### New Capabilities
Ninguna.

### Modified Capabilities
- `play-hub`: qué se destaca, cómo se elige, estantes y formatos sin contenido.
- `duels`: descartar un duelo.
- `duel-page`: crédito de las fotos.
- `tournament-page`: una sola invitación a jugar.

## Impact

- Componentes: portada de Torneos, `DuelCard`, `SectionHeading`, `LaminaCta`; nuevos: tanda de duelos, vista del cuadro destacado,
  torneo en vivo destacado y línea de créditos.
- Servicios: `getPlayHub`, `listPopularDuels`, lectura de varios duelos en lote y vista previa ligera de un cuadro.
- Base de datos: una migración (`duel_skip`). API: `POST /api/duels/[id]/skip`.
- Privacidad y Ayuda (es/en), porque se guarda un dato nuevo de la cuenta.
- Docs: `sql-model.md`, `contracts.md`, `tournaments.md`, `feature-map.md`, `data-licensing.md`. Sin dependencias ni cookies nuevas.
