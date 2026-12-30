# Feature map: flujos críticos de la aplicación

Lista de los flujos que una persona hace en la aplicación, vistos desde fuera: ruta de entrada, pasos, cómo se localizan los
controles (rol y nombre accesible, en español) y qué debe pasar. Es la **rúbrica** de dos cosas:

- el skill `verify` (`.claude/skills/verify/SKILL.md`), cuando recorre la app en el navegador después de un cambio;
- la suite E2E de Playwright (`e2e/*.e2e.ts`, `pnpm run test:e2e`), que automatiza los flujos marcados como "E2E".

Si cambias uno de estos flujos (ruta, texto de un control, resultado), actualiza esta página y su test en el mismo cambio. Un flujo
nuevo y crítico entra aquí antes que en la suite. Decisión de fondo: ADR 0062; operación: `docs/06-operations/verification.md`.

## Convenciones de los E2E

- Idioma: español (`/es/...`). Los controles se buscan por **rol y nombre accesible** (`getByRole`, `getByLabel`); `data-testid`
  solo si no hay alternativa accesible (hoy ninguno).
- Datos: una BD de scratch sembrada por `e2e/lib/seed.ts` (artista, álbum de 4 canciones, lista y dos usuarios `e2e_*`), borrada al
  terminar. El catálogo es sintético (MBID `e2e00000-0000-4000-8000-*`) y está marcado como ya sincronizado.
- Red: el servidor de prueba arranca **sin** `MUSICBRAINZ_USER_AGENT`, `WIKIMEDIA_USER_AGENT` ni `LISTENBRAINZ_USER_AGENT`, así que esos
  clientes fallan cerrados y ningún test sale a internet. Las páginas muestran "MusicBrainz no respondió" donde corresponde.
- Sesión: los flujos F3 a F13 usan la sesión del usuario `e2e_tester` (creada por el setup global); F1 y el visitante de F5 usan una vacía.
- Accesibilidad: `e2e/a11y.e2e.ts` no sigue un flujo; abre las páginas y los menús y los revisa con axe (`docs/06-operations/accessibility.md`).
- Dispositivos: los flujos corren también en Android y iPhone simulados (`E2E_DEVICE`, `docs/06-operations/testing-strategy.md`). En pantallas
  angostas la navegación está dentro del menú: se usa con `goToSection` y `goToOwnPage` (`e2e/lib/main-nav.ts`).
- Sin reintentos automáticos: un test inestable se arregla en su causa o se elimina con su motivo.
- Hidratación: antes de interactuar con un control de cliente, el test espera a que React lo haya hidratado
  (`e2e/lib/hydration.ts`). Sin eso, un clic temprano envía el formulario como un GET nativo. Al escribir en un campo, además comprueba que
  React recibió el texto (`fillWhenHydrated`).

## Flujos

### F1 — Iniciar sesión

- **Entrada:** `/es/auth/login`. **E2E:** `e2e/login.e2e.ts`.
- **Pasos:** escribir usuario o email en «Email o nombre de usuario» y la contraseña en «Contraseña» → botón «Iniciar sesión».
- **Esperado:** sale de `/auth/login`; con sesión, volver a `/auth/login` redirige. Una contraseña incorrecta deja en la pantalla con un
  aviso (`role=alert`) y **nunca** deja la contraseña en la URL.

### F2 — Buscar y abrir un álbum

- **Entrada:** `/es/search?type=album`. **E2E:** `e2e/catalog.e2e.ts`.
- **Pasos:** escribir en el cuadro «Texto a buscar» → «Buscar» → abrir el álbum del resultado.
- **Esperado:** la ficha `/es/album/<slug>-<id>` muestra el título (h1), el artista y la región «Canciones» con sus pistas enlazadas. Una
  búsqueda sin coincidencias no rompe la página. Sin MusicBrainz, la búsqueda sigue mostrando lo que hay en el catálogo. Los filtros
  rápidos (categoría, década) cambian la página en cada clic (ADR 0107).

### F3 — Valorar un álbum

- **Entrada:** la ficha del álbum, con sesión. **E2E:** `e2e/rate.e2e.ts`.
- **Pasos:** en «Tu relación», grupo «Tu nota en estrellas» → marcar «4,0 estrellas».
- **Esperado:** la nota queda marcada, persiste al recargar y el álbum aparece en `/es/me/ratings`.

### F4 — Añadir un álbum a una lista

- **Entrada:** la ficha del álbum, con sesión. **E2E:** `e2e/lists.e2e.ts`.
- **Pasos:** «Tu relación» → «Elegir listas» → marcar la lista → «Listo».
- **Esperado:** el panel dice que está en una de tus listas, y la lista, abierta desde el menú de usuario → «Listas», contiene el álbum.

### F5 — Perfil propio y de otra persona

- **Entrada:** `/es/users/<usuario>`. **E2E:** `e2e/profile.e2e.ts`.
- **Pasos:** abrir el propio perfil; abrir el de otra persona pública y pulsar «Seguir»; abrir el mismo perfil sin sesión.
- **Esperado:** el propio perfil muestra el nombre (h1), «Editar perfil», «Ver como visitante» y sus listas; seguir a otra persona cambia el
  botón a su estado de seguida; un visitante ve el perfil público y «Iniciar sesión para seguir».

### F6 — Enfrentar dos canciones, votar y comentar

- **Entrada:** la ficha de una canción, con sesión. **E2E:** `e2e/duels.e2e.ts`.
- **Pasos:** «Enfrentar con…» → buscar otra canción en «Buscar una canción» → elegirla; en el duelo, «Votar por <canción>»; tocar la pregunta «¿Quién gana: …?» y escribir en
  «Comentario» → «Publicar».
- **Esperado:** el duelo `/es/duels/<id>` muestra «Todavía sin votos»; tras votar, el lado elegido queda marcado con su porcentaje; el
  comentario aparece con «votó por <canción>»; voto y comentario persisten al recargar.

### F7 — Armar un cuadro, jugarlo y publicarlo

- **Entrada:** `/es/me/games`, con sesión. **E2E:** `e2e/brackets.e2e.ts`.
- **Pasos:** «Crear» → «Cuadro»; en «Crea un cuadro», «Canciones» y «Los elijo yo»; buscar cuatro canciones en «Buscar una canción» y elegirlas (la frase dice «Cuadro de 4, completo»
  y la vista previa muestra los cruces; cambio `redesign-game-creation-forms`) → «Crear cuadro»;
  «Empezar torneo»; en el juego, «Elige a <canción>», «Cruce anterior» y dejar la misma; recargar y volver «Atrás»; «Continuar torneo» → vista «Cuadro» →
  «Resolver la ronda por mis notas» → vista «Duelo» → elegir en la final; «Ordénalos en una tier list» y volver; «Todos» → «Guardar» → «Ver página»
  (cambio `redesign-bracket-play`).
- **Esperado:** `/es/me/cards/<id>` abre en «Así quedará el cuadro»; jugar es otra pantalla (`?view=play`) que sigue al recargar; al salir dice «Así va
  el cuadro» y «1 de 3 cruces»; al elegir la final se cierra y la página muestra al campeón y «Así terminó el cuadro», también al recargar;
  «Ordénalos en una tier list» abre el editor de una tier list nueva con las cuatro canciones (`split-play-hub-phase3`);
  la página pública `/es/users/<usuario>/cards/<id>` muestra a la campeona elegida y «Así terminó el cuadro».

### F8 — Jugar el cuadro de otra persona y ver el torneo

- **Entrada:** el cuadro público sembrado de `e2e_vecina`, con sesión. **E2E:** `e2e/brackets.e2e.ts` (cambio `add-tournaments-phase2`).
- **Pasos:** en la página del cuadro, «Arma la tuya» → en la página del cuadro propio, «Empezar torneo» → «Elige a <canción>»; volver al cuadro de la otra persona →
  «Ver el torneo».
- **Esperado:** «Arma la tuya» lleva a `/es/me/cards/<id>` con los mismos participantes y la misma siembra; de vuelta, el cuadro ajeno ofrece «Tu
  cuadro en este torneo»; la página `/es/tournaments/<id>` muestra el título del cuadro original, «2 jugadas», que falta 1 para el cuadro de la
  comunidad y solo el cuadro público entre «Cuadros de quienes lo jugaron».

### F9 — Torneos, tier lists e Inicio

- **Entrada:** Inicio, con sesión y sin ella. **E2E:** `e2e/play.e2e.ts` (cambios `add-tournaments-phase3` y `split-play-hub-phase1` y `-phase3`).
- **Pasos:** con sesión, en la portada de Torneos, «No conozco a ninguno» hasta terminar la tanda de duelos (cambio
  `redesign-tournaments-home-phase1`); «Torneos» en la barra → pestaña «Enfrentamientos» → pestaña «Cuadros» → el torneo de `e2e_vecina`; en `/es/tournaments?state=all`, buscar el
  título de ese torneo → pestaña «Enfrentamientos» → «Quitar filtros» (cambio `redesign-tournaments-home-phase2`); abrir `/play`; en Listas, pestaña «Tier lists y
  Tops» → «Arma tu tier list»; en Inicio, «Para jugar» y «Tier lists de la comunidad» → la de `e2e_vecina`. Sin sesión, en Inicio, tocar un lado del «Duelo del momento».
- **Esperado:** `/es/duels` lista el duelo de la tercera y la cuarta canción; `/es/tournaments/brackets` lista el torneo
  sembrado, que abre `/es/tournaments/<id>`; la búsqueda deja el torneo y oculta el duelo, sigue puesta al pasar a
  «Enfrentamientos» (sin resultados) y al quitarla el duelo vuelve; `/es/play` redirige a Torneos; «Arma tu tier list» abre `/es/tier-lists/new` con solo ese formulario;
  `/es/me/cards` redirige a Mis juegos y `/es/me/cards?nueva=cuadro|top` a `/es/brackets/new` y `/es/tops/new`; «Enfrentamiento» de «Crear» abre `/es/duels/new` (tipo y primer lado), no la búsqueda; la tanda termina con «Ver todos los enfrentamientos» o «Enfrenta a otros dos» y, al recargar, sigue
  terminada; «Para jugar» ofrece ese duelo (sin votar); sin seguir a nadie, Inicio
  muestra las tier lists de la comunidad, que abren su página pública; sin sesión, el toque muestra «Entra para votar por <lado>» con «Crear cuenta» y no vota.

### F10 — Jugar un cuadro de grupos

- **Entrada:** Mis juegos (`/me/games`), el cuadro sembrado «Grupos E2E de prueba» (ocho artistas, grupos + eliminación, sin elecciones).
  **E2E:** `e2e/brackets.e2e.ts` (cambios `add-tournaments-phase4` y `split-play-hub-phase2`).
- **Pasos:** pestaña «Cuadros» → su tarjeta, con los cruces que faltan; «Empezar torneo» → vista «Cuadro» → «Resolver el grupo por mis notas» en el grupo A y en el
  B → «Resolver la ronda por mis notas» en semifinales → vista «Duelo» → elegir en la final.
- **Esperado:** el juego va de un grupo a la vez; tras los grupos aparecen las semifinales (primero contra segundo de otro grupo); el cuadro
  queda completo; la tabla del grupo A marca a sus dos clasificados con «Pasa».

### F11 — Crear una liga y votar su jornada

- **Entrada:** `/tournaments` → «Crear» → «Liga» (sesión del usuario de prueba, los ocho solistas sembrados). **E2E:** `e2e/leagues.e2e.ts`
  (cambio `add-tournaments-phase5`).
- **Pasos:** nombre, «Diarias», cuatro solistas con el buscador («3 jornadas, lista para empezar») → «Publicar liga» → un duelo de la jornada 1 → votar un lado →
  volver a la liga por la miga. Luego, en «Enlaces para escuchar», pegar un enlace de YouTube en un participante → «Guardar»; con otra cuenta, o sin
  sesión, abrir su duelo → «Escuchar» (cambio `add-tournament-listen-links`).
- **Esperado:** la liga abre en la jornada 1 de 3 con su tabla y 2 duelos; el duelo muestra «Temporada 1 · Primera · Jornada 1» y su
  cierre; tras votar se ve el reparto, y la liga marca ese duelo como votado. Quien no creó la liga
  no ve «Enlaces para escuchar», y en el menú «Escuchar» del duelo ve primero ese enlace y después las dos búsquedas, sin votar. El cierre y los puntos los cubre el smoke test `leagues`.

### F12 — Crear un torneo en vivo y votar un cruce

- **Entrada:** `/tournaments` → «Crear» → «Torneo en vivo» (sesión del usuario de prueba, con 60 días de antigüedad, y cuatro solistas sembrados).
  **E2E:** `e2e/live.e2e.ts` (cambio `add-tournaments-phase6`).
- **Pasos:** nombre, rondas de 1 hora, cuatro solistas con el buscador (la vista previa dice cuándo cierra cada ronda) → «Publicar torneo» → votar en la primera semifinal → recargar →
  «Comentar» (cruces en cartel desde `redesign-live-page`).
- **Esperado:** el torneo abre en semifinales con su cuenta regresiva y 2 cruces; al votar aparece el reparto, la barra pasa a «Te falta 1 de 2» y sigue tras recargar; el duelo
  muestra «Torneo en vivo · Semifinales» y su cierre. Las rondas y los desempates los cubre el smoke test `live`. El video corto se graba al final
  de F7, desde la hoja de compartir del cuadro.

### F13 — Armar y jugar un cuadro de músicos

- **Entrada:** `/es/brackets/new`, con sesión. **E2E:** `e2e/brackets.e2e.ts` (cambio `add-musician-tournaments`).
- **Pasos:** «Músicos» → «Guitarra» → elegir la primera sugerencia de «Guitarristas del catálogo» → buscar y elegir tres solistas →
  «Crear cuadro» → «Empezar torneo» → elegir hasta el campeón.
- **Esperado:** sin instrumento no hay buscador; el nombre propuesto es «Mi cuadro de guitarristas»; el cuadro dice «4 guitarristas» y siembra en el
  orden elegido; en el juego se ve la banda y no existe «Resolver por mis notas»; al final, la persona elegida es la campeona.

### F14 — Jugar un torneo sin cuenta y guardarlo

- **Entrada:** la página del torneo del cuadro de `e2e_vecina`, sin sesión. **E2E:** `e2e/brackets.e2e.ts` (cambio `add-anonymous-tournament-play`).
- **Pasos:** «Jugar» → elegir hasta el campeón → recargar → «Ya tengo cuenta» → iniciar sesión como `e2e_invitada`.
- **Esperado:** sin sesión se juega en la misma pantalla de juego y se ve «Tu campeón: …»; el torneo sigue con sus jugadas (nada llegó al servidor) y
  recargar conserva lo jugado. Al iniciar sesión vuelve al torneo y llega a `/es/me/cards/<id>` con el cuadro terminado; el torneo suma una
  jugada, ofrece «Tu cuadro en este torneo» y la copia del navegador (`tournament-play:<id>`) ya no está.
- **Desde el cuadro compartido** (`add-anonymous-play-from-shared-bracket`): en el cuadro público de `e2e_vecina`, sin sesión, «Jugar» abre la
  misma partida con la siembra del torneo; lo jugado ahí se ve al abrir la página del torneo («Ver tu cuadro», «Tu campeón: …»).

### F15 — Crear y jugar «El que gana sigue»

- **Entrada:** `/es/winner-stays/new`, con sesión. **E2E:** `e2e/winner-stays.e2e.ts` (cambio `add-winner-stays-format`).
- **Pasos:** «Canciones» → «Los elijo yo» → elegir cuatro → «A mano» → «Crear partida» → «Empezar» → elegir en los tres duelos → «Cambiar un duelo» →
  «Duelo anterior» dos veces → elegir a la otra → confirmar el aviso → terminar; publicar; en el torneo, sin sesión, «Jugar» hasta el final.
- **Esperado:** la página no dice el orden de entrada; quien gana sigue en el duelo siguiente contra quien entra; cambiar el primero avisa que se
  borran 2 duelos y sigue desde el segundo; al terminar, quién quedó en pie y la cadena. Sin cuenta se juega lo mismo y el torneo sigue con sus jugadas.

### F16 — Enfrentar dos discos «Canción por canción»

- **Entrada:** ficha de un disco → «Enfrentar con…» → otro disco → «Canción por canción» (`/es/versus/new?mode=albumSongs&a=…&b=…`), con sesión. **E2E:**
  `e2e/versus.e2e.ts` (cambio `add-versus-albums`).
- **Pasos:** ver que la intro quedó fuera → intercambiar dos canciones → «Crear duelo» → «Jugar» → repartir los cruces hasta empatar → decir con cuál se
  queda; publicar; en el torneo, sin sesión, «Jugar» hasta el final.
- **Esperado:** los cruces son los armados; al empatar pregunta con cuál se queda y el resultado dice empate; la página del torneo no muestra el resultado
  de la gente con una sola jugada y dice cuántas faltan. Sin cuenta se juega lo mismo y el torneo sigue con sus jugadas.
- **Entre artistas** (cambio `add-versus-artists`): ficha de un artista → «Enfrentar con…» → otro artista → «Canción por canción»; quitar una canción
  propuesta y volver a agregarla desde su disco, crear y jugar. Gana el artista. Con un solo disco cada uno, «Disco por disco» dice cuántos faltan.
- **En vivo** (cambio `add-versus-live`): `/live/new` → «Arma un «Canción por canción» en vivo» → dos discos → «1 hora» → «Publicar duelo» → votar un cruce →
  «Siguiente sin votar» → votar los demás. El marcador sigue tapado, el reparto se ve al votar y la barra cuenta los que faltan; sin sesión, tocar una canción
  invita a entrar. El cierre y el resultado los cubre el smoke test `live-versus`.

### F17 — Explorar cruzando un género con una década

- **Entrada:** `/es/explore`, sin sesión. **E2E:** `e2e/explore.e2e.ts` (cambio `redesign-explore-cross-phase1`).
- **Pasos:** abrir `?cruce=metal-1950` (con discos sembrados) → «Punk y hardcore» → abrir el primer disco → Atrás → «Ver todos los discos de Punk y hardcore de los años 50».
- **Esperado:** el título, los discos y la dirección cambian sin recargar y conservan la década; al volver sigue el mismo cruce; el listado combina
  familia y década. Una década con menos de tres discos sale apagada. Sin JavaScript cada opción es un enlace que lleva al mismo resultado.

### F18 — Encontrar un género por su nombre

- **Entrada:** `/es/explore`, sin sesión. **E2E:** `e2e/genres.e2e.ts` (cambio `redesign-explore-cross-phase3`).
- **Pasos:** «Géneros de la A a la Z» bajo los discos del cruce → buscar «E2E METAL» con la familia Metal → abrir el género → Atrás.
- **Esperado:** la lista agrupa por letra los géneros con música; la búsqueda queda en la dirección y sigue al volver. Un género de la taxonomía sin
  música se encuentra y lo dice. Sin JavaScript funciona igual.

## Flujos solo manuales (aún sin E2E)

Se recorren con `verify` cuando el cambio los toca. Candidatos a E2E cuando haya motivo (un incidente o un cambio frecuente).

| Flujo | Entrada | Por qué no está automatizado |
|---|---|---|
| Registro con email y casilla de Términos | `/es/auth/register` | Crea cuentas; cubierto por `smoke-test-*` de auth y tests de componente. |
| Inicio de sesión con Google | `/es/auth/login` | Depende de un proveedor externo; cubierto por `smoke-test-google-oauth.ts`. |
| Escribir una reseña | álbum → «Escribir reseña» | Editor largo, con selector de idioma; cubierto por tests de componente. |
| Registrar una escucha y ver el diario | álbum → «+ Registrar»; `/es/me/diary` | Depende de la zona horaria; cubierto por `smoke-test-diary.ts`. |
| Colección física y lista de deseos | álbum → «Colección» | Varios formatos y estados. |
| Ingesta bajo demanda desde MusicBrainz | cualquier artista nuevo | Requiere red real; cubierto por `smoke-test-ingestion.ts` con `fetch` mockeado. |
| Compartir y Láminas | «Compartir» | Genera imágenes; cubierto por los `smoke-test-*laminas.ts`. |
| Tier de la comunidad y tier lists del artista | artista → sección «Comunidad» (tier con notas, discos sin votos con su menú, tu tier list, las de otras personas, duelos y torneos); `/es/artist/<id>/tier-lists` | Necesita valoraciones de varias personas y tier lists de otras cuentas; cubierto por tests de componente y de página y por `smoke-test-artist-tier-lists.ts` (pertenencia y visibilidad contra Postgres). |
| Tier lists de artistas, músicos y personalizadas | `/es/tier-lists/new` → tipo → fuente; en el editor de una personalizada, agregar un elemento, «Editar…» (texto e imagen); su página → tocar un elemento → «Reportar» | Sube imágenes y necesita integrantes y seguidos en el catálogo; cubierto por tests de componente y de ruta y por `smoke-test-tier-list-kinds.ts` (`CHECK`, fuentes, imágenes, tope, compartir, «Arma la tuya» y moderación contra Postgres; add-tier-list-kinds). |
| Notificaciones y correos | `/es/notifications` | Dependen de eventos de otros usuarios y de correo. |
