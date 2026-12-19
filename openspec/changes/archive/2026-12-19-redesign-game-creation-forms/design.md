## Context

Los tres formularios repiten el mismo buscador, los mismos chips y las mismas clases, cada uno a su manera. La siembra de un cuadro la calcula el
servidor con las notas del dueño (`proposeSeeds`) y, desde una discografía, también decide los participantes: el cliente no conoce ninguna de las dos
cosas antes de crear. El buscador trae carátulas de discos, pero ni fotos de artistas ni carátulas de canciones sugeridas.

Las funciones que describen cada formato ya existen y son puras: `seedBracket`, `bracketRounds`, `fittingBracketSize`, `groupMembers`, `roundWindow`,
`matchdayCount`, `standingZone`, `validateLiveShape` y `validateLeagueShape`. Mockup de referencia: `mockups/create-games-2026-12/c-vista-previa.html`.

## Goals / Non-Goals

**Goals:** que se entienda qué se va a crear sin leer instrucciones; que lo que se ve antes de crear sea lo que queda creado; los mismos componentes en
los tres formularios.

**Non-Goals:** cambiar reglas, límites o pedidos de creación; guardar borradores; rediseñar los editores de tier list, Top y enfrentamientos.

## Decisions

**D1 · La vista previa usa las funciones del juego, no una copia.** Los cruces, pases directos, grupos, ventanas y zonas salen de las mismas funciones que
usa el servidor. Así la vista no puede prometer algo distinto. Cada formato tiene su componente: `BracketPreview` (eliminación, con fechas en vivo),
`GroupsPreview` y `LeaguePreview`, que reciben datos y no piden nada.

**D2 · `POST /api/me/game-entrants` resuelve a los participantes.** Con sesión, recibe `entityType` y, o bien `ids` (hasta 80), o bien `artistId` para su
discografía. Devuelve por participante: id, nombre, artista, imagen, crédito, iniciales, color y nota del dueño. Es `POST` por el largo de la lista, pero solo
lee. Reutiliza `resolveSides`, `scoresOf`, `discographyTargets` y `discographySongs`, en lote. El orden de una discografía es el de hoy. Alternativa
descartada: calcular la siembra solo en el servidor y devolverla ordenada; cada cambio de un participante exigiría otro pedido.

**D3 · La siembra se ordena en el cliente con la función del servidor.** `proposeSeeds` y `scoreValue` pasan a `src/lib/brackets/` como funciones
puras y las usan ambos lados. En un cuadro que no es de músicos, la vista ordena por nota; en vivo y en el de músicos, por el orden elegido. Un test compara la vista previa
con el cuadro creado para los mismos participantes.

**D4 · Desde una discografía se crea con `picked`.** Al elegir el artista se piden sus participantes y entran los 64 mejor valorados. Se pueden quitar y volver
a poner. Al crear se envían los elegidos. La fuente `discography` de la API se conserva porque es contrato vigente. Los discos se muestran como carátulas; las
canciones, como lista con alto máximo, porque un artista puede tener cientos. La primera vez, un artista sin sincronizar pasa por MusicBrainz igual
que hoy al crear: ahora esa espera ocurre al elegirlo, con un aviso, y si falla se puede reintentar o cambiar de fuente.

**D5 · Fotos en los resultados con un solo pedido por búsqueda.** Los resultados aparecen de inmediato con su texto, y sus imágenes llegan con un pedido de
D2 para todos los visibles que no la traen. Si falla, quedan las iniciales. Los elegidos conservan lo ya resuelto. Nunca se pide por fila.

**D6 · `HelpTip` propio.** Un botón «?» de 22 px con zona de toque de 44, nombre accesible «Ayuda: <campo>», `aria-expanded` y un panel que se lee
al abrirse. Clic, toque o Intro lo dejan fijo; pasar el puntero lo muestra sin fijarlo; Escape o tocar fuera lo cierra y el foco vuelve al botón. Se
recoloca para no salirse de la pantalla. Nunca contiene algo necesario para completar el campo sin error: eso lo dice la frase de estado. No hace falta una dependencia.

**D7 · El botón no se deshabilita por datos faltantes.** Queda atenuado pero activo: al tocarlo con algo pendiente mueve el foco al campo y lo resalta. Un botón
`disabled` no explica nada ni recibe foco. Durante el envío sí se deshabilita para evitar dobles envíos. La frase de estado es un `role="status"` y sale de
una función pura por formato, con tests.

**D8 · Qué queda siempre a la vista.** Cuadro: «Solo lo ves tú». En vivo: «Es público y no se edita después». Liga: «Es pública y empieza al crearla». Lo demás va en el
«?». Esconder un hecho irreversible en una ayuda sería un riesgo.

**D9 · Sugerencias.** `GET /api/me/game-entrants/suggestions?type=` devuelve hasta 12 del tipo pedido: primero los mejor valorados por la persona y después
sus favoritos, sin repetir y ya con imagen. Solo lee la base propia. Se muestran 6 de los que aún no están elegidos, con el título «De los tuyos»; sin datos no aparece la
fila. Para músicos siguen las sugerencias por instrumento, ahora debajo del buscador.

**D10 · Orden.** Lista numerada con flechas de subir y bajar, siempre visibles, y arrastre nativo con el puntero, como en `TierListEditor`. El cambio se anuncia
(«Ratt, puesto 2 de 8»). Donde el orden no influye, la lista no se numera ni ofrece mover.

**D11 · En pantallas angostas,** la vista previa va debajo de los campos y una barra fija abajo muestra el estado y el botón. Desde 960 px, la vista acompaña al
desplazarse y contiene ambos. El nombre se edita dentro de la vista, con etiqueta accesible. Hay un solo botón de crear en el documento: cambia de lugar con CSS, no se duplica.

**D12 · Nombre propuesto.** Se deriva del tipo y, en un cuadro, del artista o del instrumento. Cambia con las elecciones hasta que la persona lo edita. Vaciarlo
cuenta como dato faltante. En un torneo público, un nombre genérico es aceptable: se busca también por sus participantes.

**D13 · Fechas.** El calendario usa la zona horaria de la persona y `roundWindow`. Con «Ahora», las fechas se calculan en el cliente tras montar, para que no
difieran del HTML del servidor, y se presentan como estimadas hasta crear. Una fecha pasada o a más de 14 días es un dato pendiente y la frase lo dice.

**D14 · 32 y 64 participantes.** La vista muestra la primera ronda en una zona con desplazamiento propio y las columnas siguientes. No se achica el texto.

## Risks / Trade-offs

- [La vista previa difiere de lo creado] → mismas funciones (D1, D3) y un test que compara ambas.
- [Más consultas al escribir] → un pedido por búsqueda asentada, en lote, cancelable y solo a la base propia (D5); medir que no aparezca un aviso de N+1.
- [Elegir un artista sin sincronizar tarda] → aviso de espera y reintento (D4); pasa primero en la cola porque lo espera una persona.
- [Artistas sin foto libre] → iniciales sobre color, como en el juego; los créditos de las fotos quedan disponibles en la misma pantalla.
- [La ayuda escondida no se descubre] → el «?» es visible sin pasar el puntero y la información que bloquea nunca vive solo ahí (D6, D7).

## Migration Plan

Sin migraciones. Las direcciones no cambian. Se puede revertir con un solo commit: los pedidos nuevos son de lectura y los de creación son los de hoy.
