## Context

La página es de servidor y se refresca sola cada 30 s (`LiveClock`, ADR 0086 D5). Cada cruce es un duelo y `LiveMatchCard` lo vota. `getLivePage` ya devuelve
`imageUrl`, `imageCredit`, `initials` y `color` por lado, además de `viewerSide`, `winnerSide` y `decidedBy`. El cambio es de presentación. Referencia visual:
`mockups/live-2026-12/b-cartel.html`.

## Goals / Non-Goals

**Goals:** votar una ronda sin salir y sin explicación; saber qué falta y qué viene; un final a la altura; que funcione de 4 a 64 participantes, con artistas,
discos y canciones, en teléfono y escritorio.

**Non-Goals:** cambiar reglas, API o el resultado compartido; avisos fuera de la página; comentarios dentro de la página (siguen en la del duelo);
`/tournaments/[id]`, que sigue con `BracketRoundsView`; «Arma tu propio cuadro» desde un torneo en vivo, que aparecía en el mockup y necesita que el alta de
cuadros acepte participantes ya elegidos.

## Decisions

### D1. La ronda es un componente cliente; el resto sigue en el servidor

`LiveRound` recibe los cruces de la ronda y contiene el encabezado fijo, la grilla y el aviso final. Guarda los votos recién emitidos por `duelId`, para que
la cuenta baje al instante y no al llegar el refresco. Cuando llegan los datos nuevos, mandan ellos. `LiveMatchCard` avisa con `onVoted`.

*Alternativa:* contar en el servidor tras `router.refresh()`. Se descarta: entre el voto y la respuesta la barra diría que falta uno ya votado.

### D2. El lado del cruce

Cada lado es un botón con la imagen de fondo y el nombre abajo. `SideImage` sale de `DuelCard` a un archivo propio con el tamaño como parámetro: foto a lo
ancho para artistas; carátula de 250 px como máximo sobre su color para discos y canciones; iniciales sin imagen. El `sizes` de las fotos sigue el ancho real
de la columna para no bajar de más.

Tras votar: porcentaje, barra, borde ámbar y «Tu voto» en el elegido, y el otro atenuado. El color no es la única señal. La siembra deja de verse en el cruce:
queda en el cuadro. La señal de voto inflado, solo para quien modera, va bajo el cruce con el nombre del lado.

### D3. «Escuchar» sobre la imagen, sin quedar recortado

`ListenMenu` va en la esquina de cada lado, como hermano del botón de voto y no dentro, para que nunca vote. El recorte de esquinas redondeadas se aplica a la
capa de la imagen y no al contenedor, porque el menú sobresale del cruce; el cruce con el menú abierto queda por encima de los demás.

### D4. Barra de rondas

`liveSchedule(startsAt, roundLength, size)` es una función pura en `src/lib/live/rules.ts` sobre `roundWindow`, y da apertura y cierre de cada ronda. La barra
dice «cerrada», «se vota hasta…» o «cierra…» con día y hora, en la zona horaria de la página. En el teléfono se desplaza sola hasta la ronda en curso, sin mover
la página. La ronda actual lleva `aria-current="step"`.

### D5. Rondas largas

Con 32 o 64 participantes hay 16 o 32 cruces. No se cambia de disposición: el encabezado fijo dice cuántos faltan y, con más de 2 cruces, «Siguiente sin votar»
lleva al próximo pendiente después del último votado (y vuelve al principio) y le da el foco. Desde 9 cruces las tarjetas son más bajas en el teléfono. Los
cruces no se reordenan al votar.

*Alternativa:* un cruce a la vez en el teléfono, como la propuesta A. Se descarta por ahora: serían dos formas de votar que mantener, y el salto resuelve lo
mismo. Se revisa con las medidas de 64 en la verificación.

### D6. Sin sesión

Los cruces se ven igual y tocar un lado abre la invitación de siempre bajo ese cruce. No se muestra avance: solo cuántos cruces se votan.

### D7. Cambio de ronda

`LiveRound` recuerda la ronda anterior. Si el refresco trae otra, muestra «Pasaron…» en un `role="status"`; con más de 4 clasificados dice cuántos. No mueve el
scroll ni el foco, salvo que el foco estuviera en un cruce que ya no existe: entonces va al título de la ronda. Al recargar no aparece.

### D8. El cuadro con `BracketBoard`

`BracketBoard` suma `results`, opcional y serializable: por cruce, porcentajes de cada lado, si se vota ahora, el lado votado por quien mira y una nota (votos y
desempate). Con porcentaje se ve en lugar de la siembra. Los porcentajes salen de `getLivePage`, que solo los trae si se pueden ver: el cuadro no puede filtrar el
reparto de un cruce sin votar. Sin `results`, los cuadros personales no cambian. `BracketRoundsView` queda solo para el torneo de la comunidad.

### D9. Campeón compartido

`BracketChampion` pasa a recibir el campeón, el título y los rivales ya resueltos, con una nota por rival (en vivo: «56 % a 44 %» o cómo se desempató), en
vez del cuadro personal entero. Las dos páginas de cuadros le pasan lo mismo que calcula hoy. En vivo, quien votó ve «Votaste al que avanzó en 5 de 7 cruces»,
contando solo los cruces en que votó.

### D10. Enlaces para escuchar en un diálogo

El contenido de `ListenLinksEditor` se separa de su `<details>`. En vivo se abre con un botón junto a «Compartir», en un `Dialog`; el cuadro y la liga siguen
con el plegable. Los participantes se piden al abrir, como hoy. Terminado el torneo, el botón sigue.

### D11. Créditos

Las fotos exigen autor y licencia donde se ven: `BoardCredits` al pie de la página, plegado, con todos los participantes con foto, y el crédito visible bajo la
foto del campeón. El campeón enlaza a su ficha; el cuadro no lleva enlaces (como hoy) y en el cruce, tocar es votar.

## Risks / Trade-offs

- **Más imágenes en la página** (hasta 64) → `AppImage` con carga diferida fuera de la primera pantalla y miniaturas en el cuadro; se mide el peso.
- **El refresco cada 30 s cae mientras se vota** → el voto local manda hasta que el dato nuevo lo incluye; se prueba con un refresco anterior al voto.
- **Tocar la foto por error al desplazarse** → un toque con desplazamiento no hace clic, y el voto se puede cambiar hasta el cierre.
- **Texto sobre fotos claras** → degradado fijo; contraste revisado con una foto clara.
- **El encabezado fijo tapa el cruce al saltar** → `scroll-margin-top` con la altura de la cabecera del sitio y la suya.

## Migration Plan

Sin migraciones ni cambios de datos. Los torneos en curso y terminados se ven con la página nueva. Volver atrás es revertir el commit.

## Open Questions

Ninguna.
