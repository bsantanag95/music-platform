## Why

Para crear un cuadro, un torneo en vivo o una liga hay que leer antes de entender. El formulario del cuadro abre con 4 notas entre los campos y unas
100 palabras de explicación (6 notas con «Músicos»); nada muestra lo que se va a crear; el botón apagado no dice qué falta; y en un teléfono de 390 px
el alta de la liga se sale 67 px y los botones del cuadro se montan entre sí. La auditoría y los mockups están en `mockups/create-games-2026-12/`; se
eligió la propuesta C, «Vista previa».

## What Changes

- **Vista previa en vivo.** Junto a los campos se ve lo que se está armando: el cuadro con sus cruces y pases directos, los grupos, el calendario de
  rondas del torneo en vivo o las tablas de la liga con quién sube y quién baja. En pantallas angostas queda debajo de los campos.
- **Las explicaciones pasan a un «?» visible** junto a la etiqueta del campo que lo necesita. Se abre con clic, toque, teclado o puntero. No queda
  ninguna nota fija entre los campos; un campo que se entiende solo no lleva «?».
- **Lo irreversible sigue a la vista**, en pocas palabras junto al botón: quién lo ve, si se puede editar y cuándo empieza.
- **Una frase de estado** dice qué falta o qué queda («Faltan 2 participantes», «Cuadro de 8: 2 pasan directo»). El botón siempre responde: si falta algo,
  lleva al campo pendiente en vez de quedar apagado.
- **Elegir participantes** es igual en los tres: buscador primero, resultados con foto o carátula y sugerencias de lo que la persona ya valoró o marcó.
- **El orden se cambia** con flechas o arrastrando en el torneo en vivo y en el cuadro de músicos, donde el orden es la siembra.
- **De un artista:** al elegirlo se ven sus discos o canciones y se pueden quitar antes de crear. Hoy se crea a ciegas.
- **Nombre propuesto** en los tres formatos, editable en la vista previa.
- **Mismo esquema, título y ruta** en las tres páginas, sin desbordes a 390 px.
- Un pedido de lectura nuevo entrega los participantes con su imagen, créditos y nota, y otro, las sugerencias. No cambian las reglas, los límites ni los pedidos de creación.

## Capabilities

### New Capabilities

- `game-creation-forms`: cómo se presentan las altas de cuadro, torneo en vivo y liga: ayuda, estado, vista previa, selector de participantes y orden.

### Modified Capabilities

- `game-editors`: la página del cuadro vuelve a Torneos y no a Mis juegos; los editores de tier list y Top no cambian.
- `live-tournament-page`: el alta permite reordenar, propone el nombre y muestra el calendario antes de crear.
- `league-page`: el alta muestra las tablas, las jornadas y las zonas de ascenso y descenso antes de crear.
- `bracket-laminas`: armar desde una discografía permite quitar participantes y ver la siembra propuesta antes de crear.

## Impact

- **Código:** `BracketCreateForm`, `LiveCreateForm`, `LeagueCreateForm` y sus páginas; componentes nuevos compartidos (`HelpTip`, selector, lista ordenable,
  vistas previas, marco del alta); `use-target-search` sin cambios.
- **API:** `POST /api/me/game-entrants` y `GET /api/me/game-entrants/suggestions`, con su contrato en `docs/04-api/contracts.md`.
- **Datos:** sin migraciones ni dependencias nuevas.
- **Pruebas:** tests de los tres formularios, E2E F7, F11 y F12, y accesibilidad de la ayuda.
- **Documentación:** `tournaments.md`, `feature-map.md`, `contracts.md` y la Ayuda si describe los pasos de creación.
- **Fuera de alcance:** tier list, Top, enfrentamientos, y la pantalla de juego.
