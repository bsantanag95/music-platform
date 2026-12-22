## Context

`TournamentsRail` lee `listProfileBrackets`: hasta 6 cuadros personales visibles para quien mira, con su campeón. «Mis juegos» (`/me/games`,
`services/play/my-games.ts`) ya reúne lo que una persona creó de cada tipo con su estado, pero solo para la dueña y sin imágenes de participantes.
El perfil respeta su propia visibilidad con `audiencesForProfile`: un perfil privado no deja ver nada, uno para seguidores solo a quien lo sigue.
Mockup de referencia: `mockups/profile-tournaments-2026-12/a.html` (A · Vitrina).

## Goals / Non-Goals

**Goals:** mostrar en el perfil todo lo creado (cuadros, en vivo, ligas, duelos) con imagen y estado, con un enlace por tarjeta; una página pública con todos;
mejoras para la dueña.

**Non-Goals:** tier lists y Tops en el perfil; mostrar lo votado; cambiar reglas, audiencias o la API; una vista del cuadro dentro del perfil.

## Decisions

### D1. Una sola fuente con «Mis juegos»

Las consultas de `my-games.ts` se reutilizan: `sourcesFor` recibe un filtro de visibilidad y el detalle de cada tipo (`laminaGames`, `liveGames`,
`leagueGames`, `duelGames`) es el mismo. Un `listProfileGames(username, viewerId, { tab, limit, offset })` y un `countProfileGames` envuelven eso para el
perfil. Así el estado de cada juego se calcula igual en los dos lugares. Pestañas del perfil: `brackets`, `live`, `leagues`, `duels` (sin `rankings`).

Alternativa descartada: ampliar `listProfileBrackets` con los otros tipos. Duplicaría el estado de ligas y torneos en vivo, que ya está en `my-games.ts`.

### D2. Visibilidad

- Nada si quien mira no puede ver el perfil (`audiencesForProfile` vacío), igual que hoy.
- Cuadros: según su audiencia, como hoy.
- Torneos en vivo, ligas y duelos son públicos por naturaleza: se muestran a quien puede ver el perfil.
- Lo oculto por moderación solo lo ve la dueña, marcado. Para ella la tarjeta lleva al mismo destino que en «Mis juegos» (el editor si no se puede abrir).
- Un duelo con un lado que ya no existe no se muestra (como en «Mis juegos»).

Autoría: hoy un duelo no dice quién lo abrió, y un torneo en vivo o una liga solo se anuncia a los seguidores. Con este cambio, quien puede ver el perfil sabe
qué creó la persona. Se dice en Privacidad («Quién ve tus datos»). No hace falta una opción para ocultarlo: un perfil privado o para seguidores ya lo limita.

### D3. Las caras de cada tarjeta

Cada juego trae `faces`: hasta 4 lados (`DuelSideView`) de sus participantes por orden de siembra o posición. Cuadro: los ítems de la lista; en vivo:
`live_entry`; liga: `league_entry` de la temporada más nueva. Se resuelven por lote con `sidesOf` (una consulta por tipo de entidad), sin consultas por
juego. «Mis juegos» no las usa; solo se piden desde el perfil.

La imagen: con campeón, su foto o portada sola; un duelo, sus dos lados con «VS»; lo demás, hasta 4 caras en mosaico (2 caras en dos mitades). Sin foto libre
quedan las iniciales sobre su color, como en el resto del sitio.

### D4. Estado sobre la imagen

- Campeón: «♛ Nombre».
- Torneo en vivo abierto o liga con jornada abierta: «Se vota ahora». Torneo en vivo por empezar: «Empieza el …». Temporada terminada: «Temporada N terminó».
- Cuadro sin terminar: «Faltan N cruces».
- Duelo: sin chip; los votos van en la línea de datos.

Debajo: tipo («Cuadro», «Torneo en vivo», «Liga», «Duelo») y, para la dueña, la audiencia de un cuadro; el título (dos líneas como máximo); una línea de datos
(participantes y tipo de entidad, ronda o jornada, votos). Los textos de estado reutilizan los de `duels.games.status` donde coinciden.

### D5. Un enlace por tarjeta

Cuadro: `/users/<nombre>/cards/<id>` (desde ahí se llega al torneo compartido). Torneo en vivo: `/live/<id>`. Liga: `/leagues/<id>`. Duelo: `/duels/<id>`.
Toda la tarjeta es el enlace; su nombre accesible es el título más el estado.

### D6. La sección y la página

- Sección: hasta 6 tarjetas, el total junto al título y «Ver todo» a `/users/<nombre>/games`. Tres columnas desde `lg`, dos desde `sm`, y en el teléfono una
  tira con desplazamiento horizontal (tarjetas al 78 % del ancho).
- Página `/users/<nombre>/games`: miga Inicio / persona / Torneos, pestañas Todos, Cuadros, Torneos en vivo, Ligas y Duelos con su cuenta (las vacías no se
  muestran), grilla de la misma tarjeta, `PageNav` con `LISTING_PAGE_SIZE`. Mismo trato que `/users/<nombre>/lists` para perfiles que no se pueden ver.
- Dueña: «Crear» junto al título (el `CreateMenu` de Torneos con las opciones de cuadro, en vivo, liga y duelo). Vacía: el aviso de las demás secciones
  vacías con ese mismo «Crear». Una visita a un perfil sin juegos visibles no ve la sección.

### D7. Créditos

Las fotos de artista llevan autor y licencia donde se ven: un desplegable «Créditos de las fotos» bajo la sección y bajo la grilla de la página, con las caras
que se muestran (el mismo patrón que `BoardCredits` / `PhotoCredits`).

## Risks / Trade-offs

- **Más consultas en el perfil**: cuatro fuentes y las caras. Se acotan con el `UNION ALL` ya usado en «Mis juegos», detalle por lote y 6 juegos; el contador
  de consultas de `next dev` debe quedar sin avisos nuevos.
- **Autoría visible**: ver D2. Se documenta en Privacidad; no se añade una opción nueva.
- **Sección más alta** en escritorio (unos 700 px con 6). Se acepta: es la que más imagen aporta al perfil.

## Migration Plan

Sin migración. Se despliega con el código; `listProfileBrackets` se elimina si queda sin uso.
