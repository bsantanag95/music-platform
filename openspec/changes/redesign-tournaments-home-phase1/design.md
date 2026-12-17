## Context

`getPlayHub` destaca el primer torneo en vivo abierto y el primer duelo de `listPopularDuels` (votos de 7 días, después totales). El duelo
se lee con `getDuel`, pensado para uno. Los cuadros se ordenan por `tournament.plays`, un total histórico. `DuelCard` es vertical y lo usan
la portada, la página del duelo e Inicio. `imageCredit` ya llega al cliente, pero solo lo dibuja la imagen para compartir.

En la base de desarrollo hay un duelo y un cuadro: la portada tiene que verse bien así y también con muchos.

## Goals / Non-Goals

**Goals:** invitar a votar y a jugar desde el primer vistazo; que lo destacado cambie; cumplir la atribución de las fotos.

**Non-Goals:** explorar mucha cantidad (fase 2); cambiar cómo se vota, el orden de las vistas o el duelo destacado de Inicio.

## Decisions

**D1 · La tanda se decide en el servidor y se recorre en el cliente.** Se cargan hasta 5 duelos completos; avanzar no pide nada y no
refresca la página. Sin sesión se recorre con «Siguiente duelo», sin guardar nada. Los 5 se leen con una función en lote nueva
(`getDuels`): llamar 5 veces a `getDuel` sumaría unas 15 consultas.

**D2 · `duel_skip (duel_id, user_id, created_at)` para lo descartado**, con PK compuesta y `CASCADE` con el duelo y la cuenta. Votar un
duelo borra su descarte. Solo afecta lo que se ofrece para votar (tanda y «Para jugar» de Inicio); el duelo sigue en las listas y en
su página. Alternativa descartada: `localStorage`, porque el servidor elige los 5 sin saberlo y la tanda quedaría incompleta, y no pasa
de un dispositivo a otro. El número de migración (hoy sería `0119`) se confirma al implementar.

**D3 · `DuelCard` gana una disposición ancha**, lado a lado desde `sm` y apilada en el teléfono, donde las fotos de bandas se ven enteras.
La página del duelo e Inicio siguen en vertical. En la ancha también votan ← y →. La tanda monta una tarjeta por duelo, con `key`, y le
pasa qué hacer al descartar y al seguir. El foco va al encabezado de la tanda al avanzar.

**D4 · El cuadro destacado.** Orden: más cuadros visibles creados en 7 días en ese torneo, de los que tienen página y sin los que ya jugó
quien mira. Si ninguno llega a 3 en la semana, rota: entre los 5 más jugados de siempre, el que toca según el día UTC. Si ya los jugó
todos, se usa la misma regla sin excluir y el botón dice «Ver el torneo». Se cuentan los mismos cuadros que cuentan como jugada
(visibles, de cuentas activas), sin revelar quién. La cifra semanal se muestra solo cuando fue el criterio.

**D5 · Vista previa ligera.** `getTournamentPage` lee hasta 60 cuadros con sus campeones, demasiado para la portada. Una función nueva lee
solo los participantes de los primeros 4 cruces y, desde 3 jugadas, quién pasó según la comunidad. En formato de grupos muestra los dos
primeros grupos. En el teléfono se ven 2 cruces, para que los estantes no queden tan abajo.

**D6 · Botón del cuadro.** Con sesión, `PlayTournamentButton`, que crea el cuadro y abre el editor. Sin sesión, enlace a la página del
torneo, donde se ve completo antes de pedir una cuenta.

**D7 · El torneo en vivo reemplaza al cuadro**, porque vence. Filas con los cruces abiertos de la ronda y un botón hacia `/live/<id>`. Votar
allí permite ver todos los cruces; repetir la votación en la portada competiría con la tanda de duelos. El cuadro que se habría destacado
queda en su estante.

**D8 · Estantes.** Excluyen los duelos de la tanda, el cuadro y el torneo en vivo destacados; si quedan vacíos, se omiten, porque las
pestañas ya llevan al listado completo. `SectionHeading` gana un tamaño menor (24 px). Las fichas siguen siendo solo texto: las miniaturas
llegan con la lista de la fase 2.

**D9 · Créditos.** Un componente con autor y licencia de cada foto, con enlace al archivo y a la licencia como en la página del artista;
`imageCredit` gana esos dos enlaces, que ya están en `artist`. En el duelo, una línea visible; en el cuadro y el
torneo en vivo, con muchas fotos chicas, un desplegable «Créditos de las fotos». Discos y canciones no llevan.

**D10 · Invitación duplicada.** `LaminaCta` trae su propio marco y título. Se separan sus acciones, y la página del torneo usa solo eso
dentro de la caja que ya tiene.

## Risks / Trade-offs

- [Se deja de votar el torneo en vivo en la portada] → queda a un toque y con el cierre a la vista. Es lo que muestra el mockup.
- [Se guarda un dato nuevo] → solo con sesión, privado, y se borra con la cuenta; la página de Privacidad lo dice.
- [Con un solo duelo, descartarlo deja la zona sin duelo] → un estado final con enlace a los enfrentamientos o a crear uno.
- [La rotación diaria cambia a medianoche UTC] → aceptado: es igual para todos y no necesita tareas programadas.

## Migration Plan

Migración aditiva, aplicada antes de desplegar. Volver atrás: el código anterior ignora la tabla.

## Fase 2 (referencia)

Lista única con búsqueda, filtros por estado y tipo, orden, páginas de 20 y contadores en las pestañas; miniaturas con créditos. El
filtro por género se decide entonces, porque hay que deducirlo de los participantes.
