# Torneos y enfrentamientos directos

**Estado:** ✅ Fase 1 implementada (2026-12-10) en `add-tournaments-phase1`: tramo A (duelos y enfrentamientos directos) y tramo B (torneo personal como Lámina del cuadro, con su imagen tipográfica). ✅ Fase 2 implementada (2026-12-11) en `add-tournaments-phase2` (ADR 0083): torneo compartido, «Arma la tuya», cuadro de la comunidad, página del torneo, sección «Torneos» en artista, disco y canción, y cuadros en el perfil. ✅ Fase 4 implementada (2026-12-11) en `add-tournaments-phase4`: formato grupos + eliminación. ✅ Fase 5 implementada (2026-12-11) en `add-tournaments-phase5` (ADR 0085): ligas comunitarias por jornadas, con temporadas, divisiones, y ascenso y descenso. ✅ Fase 3 implementada (2026-12-11) en `add-tournaments-phase3`: hub «Jugar» (`/play`), duelo destacado en Inicio sin sesión, «Para jugar» con sesión y la imagen «Mi voto». ✅ Fase 6 implementada (2026-12-12) en `add-tournaments-phase6` (ADR 0086): torneos en vivo por rondas y video corto del cuadro. El hub «Jugar» se separó en «Torneos» (`/tournaments`) y la pestaña «Tier lists y Tops» de Listas en `split-play-hub-phase1` (2026-12-12). Propuesta original 2026-12-09. Documento de dirección: reúne la idea completa antes de abrir cualquier cambio de
OpenSpec, para que cada cambio posterior parta del mismo contexto. Lo implementado está en el estado de arriba; el resto sigue siendo dirección. Las decisiones de la §11 que
figuran como **adoptadas** salen de la conversación con el dueño del producto; las **abiertas** se resuelven en la
auditoría y los mockups, o en el cambio que las implementa, que actualiza esta tabla en el mismo cambio.

Siguiendo la regla de esta carpeta, el documento fija la dirección y las reglas que no se pueden romper. No es un
spec detallado: las pantallas, los contratos y el modelo de datos se escriben en cada cambio.

**En una línea:** la gente enfrenta artistas, discos y canciones en duelos que se votan. Los duelos sueltos son
**enfrentamientos directos**; ordenados en cuadros, grupos o ligas, son **torneos**. Cada duelo tiene su propia página,
con comentarios y un enlace para compartir, y TikTok y X son el canal principal de llegada.

---

## 1. Por qué y desde qué principios

Los "mundiales" de Twitter (un cuadro de 16, 32 o 64 elementos que se eliminan uno a uno por encuesta hasta la final)
son uno de los formatos de música más compartidos en redes. Encajan con lo que ya funciona en la plataforma: la tier
list y las Láminas ([`sharing.md`](./sharing.md)) mostraron que el gusto convertido en un formato visual y discutible se
comparte. Un torneo suma lo que a la tier list le falta: **continuidad** (pasa de ronda en ronda, hay que volver) y
**conflicto** (cada duelo obliga a elegir y genera discusión).

Principios que este feature no puede romper:

1. **Solo música, solo catálogo.** Los participantes son artistas, discos o canciones del catálogo. Nunca un nombre con
   foto subida por el usuario (§10). Así cada participante enlaza a su página y cada duelo suma a su historial.
2. **Funciona con pocos usuarios.** Ningún formato puede depender de tener miles de votantes a la vez para producir un
   resultado. Primero el modo personal; el resultado comunitario se arma juntando las jugadas (§5).
3. **El duelo es la unidad.** Todo, suelto o dentro de un torneo, es un duelo entre dos lados. Un mismo par se enfrenta
   muchas veces y acumula historial, como en el deporte.
4. **Compartir no es un añadido.** Cada duelo, ronda y resultado se diseña para verse bien fuera de la plataforma,
   sobre todo en TikTok y X (§8). Quien llega por un enlace vota sin muros.
5. **El voto se protege en la base.** Un voto por cuenta y duelo, impuesto con un índice único y no solo en la
   aplicación (regla de AGENTS.md). Los resultados se ven después de votar, para no arrastrar el voto.
6. **Sin presión.** Igual que en compartir: nada de rachas obligatorias ni de "vota para desbloquear". Las jornadas
   invitan a volver; no castigan a quien no vuelve.
7. **El duelo no escribe valoraciones.** Votar por un disco en un duelo no cambia la nota de nadie (igual que la tier
   list, `sharing.md` D8). El duelo produce su propio dato: el historial de enfrentamientos.

---

## 2. Qué existe hoy

- **Tier list y Top N** (`user_list` con `kind = 'tier'` y `'top'`, `sharing.md` §4): formatos de autor con origen de
  ítems (discografía, lista, favoritos), audiencia, Lámina y **"Arma la tuya"**, que parte de la de otra persona.
- **Tier list comunitaria de artista** (`add-artist-community-tiers`, en curso): vista agregada y estantería de tier
  lists en la página del artista. Es el patrón más cercano para la sección "Torneos" del artista.
- **Base de compartir** (`add-share-foundation`): imagen del enlace (OG), Historia 1080×1920, hoja de Compartir,
  `share_event` y `?via=<canal>`.
- **Comentarios** con respuestas de un nivel en álbum y canción (ADR 0077), likes y moderación.
- **Escala de la casa** y notas medias por objeto, útiles para sembrar cuadros y desempatar.
- **Premios** (Grammy, Mercury, Brit, Latin Grammy, Lo Nuestro): listas de nominados listas para convertirse en cuadros.

---

## 3. Conceptos

| Concepto | Qué es |
|---|---|
| **Lado** | Uno o más participantes del mismo tipo: un artista, o "los 3 primeros discos de Radiohead". |
| **Duelo** | Dos lados que se enfrentan. Se vota por un lado completo. |
| **Enfrentamiento directo** | Un duelo suelto, creado por una persona, fuera de cualquier torneo. |
| **Torneo** | Duelos organizados en un formato (§4), con un creador, un título, participantes y un calendario. |
| **Liga** | Un torneo de todos contra todos con tabla de puntos. Puede tener varias **divisiones** y **temporadas**. |
| **Jornada** | Un lote de duelos de una liga o una ronda que se abre a la vez. |
| **Historial cara a cara** | El acumulado de todos los duelos entre los mismos dos participantes, en cualquier contexto. |

Reglas de forma:

- Los dos lados son del **mismo tipo** de entidad (artista contra artista, disco contra disco, canción contra
  canción). Un disco contra un artista no se puede comparar.
- **Un solo enfrentamiento directo por par.** Si alguien crea "Taylor Swift vs Olivia Rodrigo" y ya existe, se le lleva
  al existente; los votos y los comentarios se juntan en un único lugar. El par no tiene orden: A vs B es B vs A.
- En grupo contra grupo, la identidad del duelo es el conjunto de cada lado, también sin orden.
- Un duelo de torneo es un duelo propio (sus votos deciden ese torneo), pero **suma al historial cara a cara** del par.

---

## 4. Formatos

Todos usan el mismo motor de duelos; cambia cómo se ordenan.

| Formato | Cómo funciona | Duelos con N participantes |
|---|---|---|
| **Eliminación directa** | Cuadro de 4, 8, 16, 32, 64 o 128 (potencias de 2); con menos participantes, pases directos | N − 1 (64 → 63; 13 en un cuadro de 16 → 12) |
| **Grupos + eliminación** | Grupos de 4, todos contra todos; pasan los 2 primeros a un cuadro | 32 → 48 de grupos + 15 de cuadro |
| **Liga** | Todos contra todos, tabla de puntos | N·(N−1)/2 (20 → 190) |
| **Liga con ascenso y descenso** | Varias divisiones; al cerrar la temporada, los últimos bajan y los primeros suben | Una liga por división y temporada |

Ejemplo de liga con divisiones: "Liga Pop", con Taylor Swift, Sabrina Carpenter y Olivia Rodrigo en Primera, y
Slayyyter y Adela en Segunda. Que alguien suba de división es en sí una noticia para compartir.

**Siembra** (eliminación y grupos): por nota del creador, por nota de la casa, por orden manual o al azar. Con siembra,
los favoritos no se cruzan en la primera ronda.

**Volumen:** 128 participantes son 127 duelos y una liga de 20 son 190. Para eso hay **jornadas** (una ronda o un lote
de duelos por día o por semana) y el progreso personal se guarda y se retoma. En el modo personal, un atajo
"resolver por mis notas" decide los cruces obvios.

**Empates:** no existen en la eliminación (desempata el historial cara a cara y, si tampoco hay, la nota de la casa).
En la liga, cada partido reparte puntos según el margen (decidido, §11 T7): con 55 % o más, 3 y 0; con menos, 2 y 1; con igualdad, 1 y 1.

---

## 5. Cómo se vota: tres capas

### 5.1 Modo personal

La persona juega sola el torneo completo, duelo a duelo, y obtiene su campeón y su Lámina. Funciona desde el primer
usuario, como la tier list. Es una foto: no cambia si después cambian sus notas.

### 5.2 Resultado comunitario agregado

Cada persona que juega el mismo torneo (lo crea o entra con "Arma la tuya") aporta sus duelos como votos.

- **Primera ronda:** todos jugaron los mismos cruces; es una votación directa.
- **Rondas siguientes:** cada cuadro personal tiene cruces distintos. Cada duelo jugado se guarda como una preferencia
  por pares ("A le ganó a B"). El cuadro comunitario resuelve cada cruce con los votos directos entre esos dos; si no
  hay, con un modelo de comparación por pares (Bradley-Terry) que usa todos los duelos del torneo; si tampoco alcanza, con
  la nota media de la casa. La vista dice siempre cuántos votos respaldan cada cruce.
- **Liga:** es una colección de comparaciones por pares, así que el agregado encaja de forma natural: la tabla se
  llena a medida que la gente vota, sin esperar a nadie.

Con tres jugadores ya hay un "cuadro de la comunidad", y mejora con cada jugada.

### 5.3 Modo en vivo

Rondas con apertura y cierre programados, al estilo de las encuestas de X: todos votan el mismo cruce en la misma
ventana de tiempo. Es la capa que necesita masa crítica, así que va al final (§12). La crean el equipo editorial o
cuentas con antigüedad.

### 5.4 Reglas del voto

- Un voto por cuenta y duelo, con un índice único en SQL. Se puede cambiar mientras el duelo está abierto.
- **"No conozco a ninguno" / "No escuché alguno":** se puede pasar un duelo sin votar. En el modo personal, el cuadro
  avanza con el de mejor nota propia o al azar, y ese duelo no cuenta como voto comunitario.
- Los porcentajes se muestran **después** de votar o al cerrar el duelo.
- El voto sin cuenta (quien llega desde TikTok o X) está abierto (§11 T5): contarlo aparte, con tope, o confirmarlo al
  registrarse. Nunca puede inflar un resultado sin control.
- El historial de votos de una persona respeta su audiencia: un perfil privado vota, pero su voto no aparece con
  nombre en ninguna lista.

---

## 6. La página del duelo

Todo duelo, suelto o de torneo, tiene una dirección propia, pública y compartible.

- Los dos lados en grande (carátulas o fotos con licencia; sin foto, el `CoverTile` tipográfico), y votar con un toque o
  con las flechas del teclado.
- El resultado después de votar: porcentajes y número de votos.
- **Historial cara a cara:** "Se enfrentaron en 7 torneos: 5–2", con cada encuentro enlazado.
- "Aparece en estos torneos", y si el duelo es de un torneo, la migaja ("Liga Pop 2026 › Primera › Jornada 4").
- Comentarios con el sistema que ya existe (respuestas, likes, moderación).
- Botón Compartir con los formatos de la §8.
- Para quien llega sin cuenta: vota, ve el resultado y recibe la invitación a "Arma tu torneo con ellos".

El torneo tiene su propia página con el cuadro, los grupos o la tabla, y cada duelo enlaza a la suya.

---

## 7. Dónde aparece

| Superficie | Qué muestra |
|---|---|
| **Artista, disco y canción** | Sección "Torneos": palmarés (🏆 campeón, finalista), torneos en curso con "Vota ahora", división actual en las ligas ("Primera · Liga Pop · 3.º") e historial cara a cara destacado. |
| **Perfil** | Sección «Torneos»: lo que la persona creó (cuadros, torneos en vivo, ligas, enfrentamientos) con imagen y estado, y `/users/<nombre>/games` con todo (`redesign-profile-tournaments`). Lo jugado y el "olfato" siguen por definir. Respeta la audiencia. |
| **Header** | **Torneos** (`/tournaments`): portada con lo que se vota ahora y una vista por tipo (Cuadros, En vivo, Enfrentamientos, Ligas). Las tier lists y los Tops viven en Listas (§11 T9). |
| **Inicio sin sesión** | Un duelo destacado que se vota de inmediato, sin cuenta: el gancho de entrada más directo de la página. |
| **Inicio con sesión** | "Tus duelos de hoy" (jornadas de las ligas y torneos que sigues) y los torneos de la gente que sigues. |
| **Actividad y notificaciones** | "X terminó su mundial: ganó *OK Computer*", "Empieza la jornada 5", "Tu torneo ya tiene 10 jugadas". |

De la fila de actividad solo está hecho el anuncio al crear (`add-games-to-activity`): quien te sigue ve que abriste un torneo en vivo o una liga. Resultados, jornadas y cuentas de jugadas siguen pendientes.

---

## 8. Compartir: TikTok y X como motor

Compartir se diseña desde el primer cambio, sobre la base existente (`sharing.md`): mismo renderizador, mismo marco,
misma escala de color.

**TikTok no tiene enlaces clicables** ni en el video ni en la descripción. Por eso toda imagen y todo video llevan la
marca y una **dirección corta y legible impresa** (un slug del duelo o del torneo), además del enlace normal donde sí se
puede.

| Pieza | Formato | Para qué |
|---|---|---|
| Imagen del enlace del duelo | 1200×630 | La tarjeta al pegar el enlace en X o WhatsApp: los dos lados, "¿Quién gana?" o el resultado si ya cerró. |
| Duelo vertical | 1080×1920 | Historias y TikTok: el duelo con la dirección impresa. |
| **"Mi voto"** | 1080×1920 y 1080×1350 | "Voté por Sabrina en la semifinal": compartir la postura genera discusión. |
| Cuadro / tabla | 1080×1920 y 1080×1350 | La ronda actual, el cuadro completo o la tabla de la liga. |
| Campeón | Todos | La imagen de cierre del torneo, la pieza estrella. |
| Video corto | 9:16, ~10 s | El cuadro avanzando ronda a ronda. Fase posterior. |

**Límite de carátulas:** el criterio de licencia admite hasta 4 carátulas de ≤250 px en una imagen compuesta, y hasta 10
en una Lámina armada por una persona (ADR 0049, 0051). Un duelo de 1 contra 1 está dentro. **Un cuadro de 16 a 128 no**:
o se dibuja con fichas tipográficas a partir de cierta ronda (por ejemplo, carátulas solo desde los cuartos de final), o
hace falta un ADR nuevo que lo justifique (§11 T11). Las fotos de artista salen solo de Commons con licencia libre.

Bucle viral:

1. Ana comparte en TikTok la semifinal de su "Mundial del pop 2000s" con la dirección impresa.
2. Leo la escribe en el navegador, vota sin cuenta y ve los porcentajes.
3. Llamado principal: **"Arma tu torneo con ellos"**: registro y el mismo torneo preseleccionado para jugarlo él
   (la intención es el id del torneo, nunca una URL, como en ADR 0052).
4. Su cuadro suma al resultado comunitario y Leo comparte su campeón.

La medición reutiliza `share_event` y `?via=`, con los duelos y torneos como objetos nuevos.

---

## 9. Moderación e integridad

- Los títulos de torneo y los comentarios son texto de usuario: los mismos reportes y la misma moderación que las
  listas y los comentarios. Un título ofensivo se oculta igual que una lista.
- Los participantes vienen del catálogo, así que no hay imágenes subidas que moderar (§10).
- Señales de voto inflado (muchas cuentas nuevas votando el mismo lado en minutos) quedan para la capa en vivo; el
  límite de entrada compartido (ADR 0067) cubre la parte básica.
- Cuando se implemente, las páginas informativas que lo describan (Ayuda, Directrices, y Privacidad si los votos son
  datos personales visibles) se actualizan en el mismo cambio (ADR 0060).

---

## 10. Alcance: solo música en esta plataforma

**Adoptado (§11 T1):** esta plataforma solo tiene torneos de música con participantes del catálogo. Una versión
genérica ("Arma tu torneo" de cualquier tema, con nombre y foto subidos: videojuegos, cocina…) se evalúa como
**producto aparte, con su propio sitio y su propia marca**.

Por qué no aquí: diluye la identidad de biblioteca musical ([`../00-product/product_philosophy.md`](../00-product/product_philosophy.md));
las fotos subidas exigen moderación de imágenes y traen problemas de derechos (la regla de fotos solo de Commons
dejaría de valer); y sin entidades del catálogo no hay palmarés en las páginas ni historial cara a cara.

Para no cerrar esa puerta, el motor (formatos, agregación, jornadas) se construye **separado del catálogo**: recibe
participantes con un identificador y un nombre, y el catálogo solo los provee. Así se puede reutilizar en otro sitio.
Separar sitios no impide que alguien copie los formatos (no son protegibles); lo que protege la idea es salir primero,
la comunidad acumulada y la marca.

---

## 11. Decisiones

| # | Decisión | Opciones | Estado |
|---|---|---|---|
| T1 | Alcance temático | Solo música · cualquier tema | ✅ **Solo música aquí**; lo genérico, sitio aparte (§10) |
| T2 | Formatos | Solo eliminación · + grupos · + ligas · + ascenso y descenso | ✅ **Todos**, en ese orden de construcción (§12) |
| T3 | Enfrentamientos directos | Sí · no | ✅ **Sí**, 1 contra 1 y grupo contra grupo, un solo duelo por par |
| T4 | Página propia por duelo | Sí · solo dentro del torneo | ✅ **Sí**, con comentarios y enlace para compartir, también los duelos de torneo |
| T5 | Voto sin cuenta | No se permite · aparte · con tope · confirmado al registrarse | ✅ **Confirmado al registrarse** (fase 1): sin cuenta no se vota; el toque guarda la intención (`?duelo=<id>:<lado>`) y el voto se emite al volver con sesión |
| T6 | Tipos de participante | Artista, disco, canción · + géneros · + premios | ✅ **Artista, disco y canción**; otros más adelante |
| T6b | Músicos por instrumento | Tipo nuevo · artista con instrumento | ✅ **Artista con instrumento** (`add-musician-tournaments`, ADR 0090): «Músicos» al armar un cuadro, con guitarra, bajo, batería, teclados o voz. Sin instrumento todavía: tier lists, ligas, torneos en vivo y enfrentamientos directos |
| T7 | Empate en liga | No existe · por umbral de votos · por diferencia mínima | ✅ **Puntos por margen**: 55 % o más, 3 y 0; de 51 a 54 %, 2 y 1; empate (también 0–0), 1 y 1 (ADR 0085) |
| T8 | Quién crea torneos en vivo | Equipo editorial · cuentas con antigüedad · cualquiera | ✅ **Equipo editorial, y cuentas con 30 días o más** con un torneo en vivo a la vez (ADR 0086) |
| T9 | Navegación | Pestaña propia en el header · hub "Jugar" con tier lists y Top N | ✅ **"Torneos" en la barra general** (`split-play-hub-phase1`, 2026-12-12), que reemplaza al hub "Jugar" de la fase 3: mezclaba competir con ordenar el gusto propio. Las tier lists y los Tops pasan a una pestaña de Listas; `/play` redirige. "Láminas" deja el menú: en su lugar, **"Juegos" → Mis juegos** (`/me/games`, `split-play-hub-phase2`, 2026-12-13) reúne lo creado de cada tipo con su estado y ofrece seguir lo último a medias. **Inicio** (`split-play-hub-phase3`, 2026-12-13) suma a «Para jugar» el torneo en vivo en curso y tiene aparte las tier lists de quienes sigue y el aviso de discografía casi valorada; un cuadro completo de discos o canciones ofrece ordenar a sus participantes en una tier list |
| T10 | ¿El duelo muestra su dato en el catálogo? | Solo historial cara a cara · además "% de duelos ganados" en la ficha | ✅ **Sin "% de duelos ganados"** (fase 2): la ficha muestra palmarés y duelos |
| T11 | Carátulas en cuadros grandes | Fichas tipográficas en rondas tempranas · ADR nuevo | ✅ **Lámina del cuadro solo con texto** (mockup D); caras solo en las imágenes de un duelo |
| T12 | Nombre visible | Torneos · Mundiales · Copas · Duelos | ⏳ Abierta (se decide junto con el nombre de la plataforma) |
| T13 | Persistencia | `user_list` con `kind` nuevo · tablas propias | ✅ **Tablas propias** `duel` y `duel_vote` (migración `0112`, ADR 0082); el cuadro personal, `user_list` con `kind = 'bracket'` y `bracket_pick` (migración `0113`) |

---

## 12. Plan por fases (propuesto)

**Auditoría y mockups hechos (2026-12-10)** en `mockups/torneos-2026-12/` (`index.html`): tres direcciones (A Estadio,
B Fixture, C Cara a cara) y la elegida, **D · Combinada** (`d-combinada.html`):

- **Duelo (de C):** arriba contra abajo, un toque o clic para votar, siguiente duelo al votar. En escritorio, la columna
  de B al lado (rondas, cara a cara, comentarios); en el teléfono, una hoja inferior.
- **Disco contra disco:** la carátula a su tamaño real (≤250 px, sin ampliar) sobre el color de su mitad; con artistas,
  la mitad se llena con la foto de Commons; sin foto, el artista se muestra con la carátula que representa su retrato (la misma regla que su página, `add-artist-portrait-fallback`: Principal y, sin carátulas allí, Sencillos, En vivo, Recopilatorios u Otros; nunca Apariciones) a su tamaño de miniatura, y sin carátulas, con las iniciales.
- **Jugar:** pila de duelos en el teléfono, quiniela por ronda en escritorio, "Resolver por mis notas" en ambas. *(Reemplazado por
  `redesign-bracket-play`: ver «La página y el juego de un cuadro».)*
- **Torneo y liga (de B):** planilla por rondas y tabla con zonas; el cuadro en espejo (de A) como vista "Cuadro".
- **Compartir:** historia del duelo y "Mi voto" con caras (dentro del tope de imágenes); Lámina del cuadro y tabla de la
  liga solo con texto, lo que resuelve T11 sin un ADR nuevo. El video, en una fase posterior.

1. **Motor de duelos + eliminación directa en modo personal + enfrentamientos directos.** Página del duelo con
   comentarios, Lámina del cuadro e imagen del enlace. Funciona sin comunidad.
2. **Resultado comunitario agregado + "Arma la tuya"** y secciones en artista, disco, canción y perfil. ✅ Hecha (ADR 0083): el
   resultado suma las jugadas personales sin fecha de cierre; las elecciones automáticas no votan.
3. **Hub "Jugar" y presencia en Inicio** (con y sin sesión); voto sin cuenta según T5; formatos verticales y "Mi voto". ✅ Hecha: el voto
   sin cuenta sigue siendo la intención de T5 (también desde Inicio); los formatos verticales del duelo y del cuadro ya existían, y "Mi
   voto" suma Historia, Publicación y Enlace sin quién vota.
4. **Fase de grupos.** ✅ Hecha (ADR 0084): grupos de 4 desde la siembra por bombos, 6 duelos por grupo, pasan los dos primeros
   (desempate: duelo entre ellos; entre tres o más, victorias entre ellos y siembra) y la eliminación empieza con todos los grupos
   decididos. Las elecciones de grupo son la ronda 0 de `bracket_pick`: votan, se resuelven por notas y suman a la comunidad como un cruce.
5. **Ligas con jornadas, temporadas, y ascenso y descenso.** ✅ Hecha (ADR 0085): ligas comunitarias que crea cualquier cuenta (hasta 3
   en curso), de 1 a 4 divisiones de 4 a 20, jornadas diarias o semanales. Cada partido es un duelo que se vota con su jornada abierta;
   al cerrar reparte puntos (T7) y la tabla se arma sola. El dueño empieza la temporada siguiente con ascenso y descenso. Pendiente:
   avisos de jornada, "Tus duelos de hoy" y la división en la ficha del catálogo.
6. **Modo en vivo** y video corto. ✅ Hecha (ADR 0086): eliminación directa de 4 a 64 con rondas de 1 hora, 1 día o 3 días que votan todos a la
   vez; avanza el más votado (empate: cara a cara, nota de la casa, siembra). El video de unos 10 s se graba en el navegador, para cuadros y
   torneos en vivo con campeón. Pendiente: avisos de ronda, grupos en vivo, editar o cancelar un torneo, el palmarés en vivo en la ficha del
   catálogo y audio en el video.

## La página y el juego de un cuadro (`redesign-bracket-play`, 2026-12-17)

Mockups en `mockups/bracket-play-2026-12/`; elegida la A, «Escenario». Jugar es una pantalla aparte, no una pestaña.

- **El alta** tiene su propio editor, `/brackets/new` (`separate-game-editors`, ADR 0092); «Arma la tuya» de un torneo ajeno abre `/brackets/new?from=<id>`.
- **La página** `/me/cards/<id>` (`BracketWorkspace`) tiene tres momentos. Sin jugar: «Así quedará el cuadro», «Empezar torneo» y «Cambiar la
  siembra», que intercambia dos participantes y se guarda de una vez. A medias: «Así va el cuadro», cuántos cruces van y «Continuar torneo». Completo:
  el campeón con los rivales que venció, «Compartir», quién lo ve (solo cambia con «Guardar») y «Así terminó el cuadro», con «Cambiar un
  resultado» y «Volver a empezar». La siembra solo se cambia sin elecciones; para hacerlo después hay que volver a empezar.
- **Quién lo ve, siempre** (`show-bracket-audience-always`, decisión del 2026-12-24): en los tres momentos, no solo completo, en todo cuadro no
  oficial; cambia solo con «Guardar». Así un cuadro privado se puede abrir a los seguidores a medias, como uno que nace público por la audiencia
  por defecto. «Compartir» sigue solo con campeón.
- **El juego** (`BracketPlay`) es la misma ruta con `?view=play`, a pantalla completa y sin cabecera ni pie: «Atrás» sale y recargar vuelve a él. Un
  duelo a la vez; entre rondas se ve quiénes pasan; al decidir la final vuelve a la página. «Cruce anterior» (tecla Z) muestra el cruce con su ganador y
  no borra nada: solo elegir al otro lo cambia, con aviso si hay elecciones que dependían de él.
- **El cuadro** (`BracketBoard`) es el mismo en la página, en la pública y como segunda vista del juego («Cuadro»), donde se toca al ganador de cualquier cruce definido
  o se resuelve la ronda o el grupo por notas. Va en espejo con 4 a 16 en eliminación y 1340 px o más; en lo demás, una ronda a la vez.
- La página de un torneo en vivo usa el mismo cuadro con los resultados de cada cruce (`results`; ver «La página de un torneo en vivo»). El torneo de la comunidad
  sigue con la planilla por rondas (`BracketRoundsView`).

## Pases directos y participantes antes de jugar (`add-bracket-byes`, 2026-12-18)

- **Sin elegir tamaño.** El cuadro personal de eliminación directa es la menor potencia de 2 que contiene a los participantes, de 4 a 64
  (13 → 16, 22 → 32). Antes había que elegir el tamaño y, si faltaba uno, el cuadro bajaba a la mitad (63 → 32).
- **Pases directos (byes, como en el tenis).** Las siembras que faltan no existen: quien les toca en primera ronda pasa sin jugar, y
  con la siembra estándar siempre son las mejores (con 13 de 16, las siembras 1, 2 y 3). No se guardan: se deducen del número de
  participantes (`bye` en `BracketMatch`, `src/lib/brackets/seed.ts`). No se eligen, no son votos de la comunidad y no cuentan en el
  progreso ni en el camino del campeón. `lamina_format` y `tournament.size` guardan el tamaño del cuadro; las filas de participantes
  son solo los reales. Los títulos («Torneo de 13 discos») cuentan participantes.
- **Grupos + eliminación sigue sin pases directos:** entra el mayor cuadro de grupos que cabe y el formulario dice cuántos quedan fuera.
- **Editar participantes** (`PUT /api/me/cards/[id]/participants`): en «Así quedará el cuadro», el dueño de un torneo que nadie más jugó
  puede quitar, reemplazar y agregar (hasta 64) antes de la primera elección; el tamaño se recalcula y el torneo copia el cambio. En
  grupos solo se reemplaza. El enlace «Escuchar» de quien sale se retira.
- **Formulario:** dice qué cuadro sale («Cuadro de 16: 3 pasan directo»), cuántos faltan para el mínimo o, en grupos, cuántos quedan fuera; no
  deja pasar de 64. Al editar los participantes sigue el contador «13 elegidos · cuadro de 16 con 3 pases directos».

## Crear un cuadro, un torneo en vivo o una liga (`redesign-game-creation-forms`, 2026-12-19)

Mockups en `mockups/create-games-2026-12/`; elegida la C, «Vista previa». Las tres altas comparten marco, piezas (`src/components/games/`) y orden:
qué se enfrenta, quiénes y opciones.

- **La vista previa** se arma con cada elección: los cruces por ronda (con el cierre de cada una en un torneo en vivo), los grupos, o las tablas de la liga con
  quién sube y baja. Sale de las mismas funciones que arman el juego (`src/lib/games/preview.ts`), así que coincide con lo que se crea. Desde 960 px
  acompaña a los campos; por debajo va después de ellos y el botón queda pegado abajo.
- **Los textos de ayuda** viven en un «?» junto a la etiqueta (`HelpTip`): puntero, toque o teclado. Lo que bloquea la creación y lo irreversible
  nunca están solo ahí: una frase dice qué falta («Faltan 2 participantes») o cómo queda, y junto al botón siempre se lee quién lo verá.
- **El botón no se deshabilita** por datos que faltan: lleva el foco al campo pendiente. Las reglas están en `src/lib/games/form-status.ts`.
- **Elegir participantes** (`EntrantPicker`): resultados con foto o carátula y, con el buscador vacío, hasta 6 «De los tuyos» (lo mejor valorado y
  los favoritos). Las imágenes y las notas llegan en un pedido por lote (`POST /api/me/game-entrants`), nunca uno por fila.
- **El orden** solo se numera y se puede mover (flechas o arrastre) donde es la siembra: torneo en vivo y cuadro de músicos. En los demás cuadros siembran las
  notas del dueño, con la misma función en el cliente y en el servidor (`src/lib/brackets/proposed-seeds.ts`).
- **Desde la discografía de un artista** se ven sus discos o canciones y se quitan los que sobran antes de crear; entran los 64 mejor valorados. El cuadro se
  crea con los elegidos (`source: picked`). Un artista sin sincronizar se trae en ese momento, y si falla se puede reintentar.
- **El nombre** se propone según lo elegido y deja de cambiar cuando la persona lo edita.

## Portada de Torneos (`redesign-tournaments-home-phase1`, 2026-12-17)

Mockups en `mockups/tournaments-2026-12/`; elegida la D, combinada. Arriba van dos cosas para jugar:

- **Tanda de duelos:** hasta 5, los más votados de la semana, de a uno y sin recargar. Con sesión, sin los ya votados ni los descartados con
  «No conozco a ninguno» (`duel_skip`); sin sesión se recorren, y tocar un lado invita a entrar. Nunca avanza sola: primero se ve el reparto.
- **Cuadro destacado:** el más jugado de los últimos 7 días si llega a 3 jugadas (cuentan igual que `tournament.plays`); si no, uno de los 5 más
  jugados de siempre, que cambia cada día UTC. Con sesión, sin los que ya jugó, salvo que los haya jugado todos. Se dibujan sus primeros
  cruces (o los dos primeros grupos) y quién pasó según la comunidad, desde 3 jugadas.
- **Torneo en vivo:** mientras hay uno que se vota, ocupa el lugar del cuadro con hasta 4 cruces de su ronda; se vota en su página.

Debajo va la lista de la fase 2. Si faltan torneos en vivo (ni abiertos ni por empezar) o ligas, una sección lo dice y
muestra las cuatro formas de crear.

## Lista única de torneos (`redesign-tournaments-home-phase2`, 2026-12-17)

La misma lista en la portada (los cuatro formatos) y en las pestañas En vivo, Cuadros, Enfrentamientos y Ligas (uno). `services/tournaments/listing.ts`
une los formatos al leer; los filtros viven en la dirección (`lib/tournaments/listing.ts`: `q`, `type`, `state`, `genre`, `sort`, `page`) y funcionan sin
JavaScript. Páginas de 24.

- **Pestañas:** dicen cuántos hay con los filtros puestos y los conservan al cambiar.
- **Estado:** abiertos por defecto. Cuadros y duelos siempre están abiertos; torneos en vivo y ligas tienen próximos, abiertos y terminados. Los
  terminados dicen quién ganó: si nadie los abrió desde el cierre, la lista los cierra al leerlos.
- **Orden:** por fecha (el cierre de la ronda o jornada en curso; lo que no cierra va después, por votos de la semana), más activos o más nuevos.
- **Búsqueda:** por participante y por título visible, sin tildes ni mayúsculas. Un título que no es público no se muestra ni se encuentra.
- **Controles:** solo con más de 12 torneos o si la dirección ya trae filtros.
- **Portada:** sin filtros no repite lo destacado; si no queda nada más, no hay lista. La tanda de duelos conserva los suyos al filtrar.
- **Géneros:** regla en `business-rules.md`. Las escenas van en su propia fila, «Escena», con el mismo parámetro (`split-genres-sound-and-scenes-phase3`), también en «Los más coronados». Deducirlos cuesta unos 100 ms con 2.000 torneos, así que se guardan 10 minutos en memoria: un torneo nuevo
  sale en la lista al momento, pero en los filtros de género puede tardar eso. Medido en scratch con 2.012 torneos: 49–105 ms y 7 consultas por página.

## Escuchar antes de votar (`add-tournament-listen-links`, 2026-12-17)

Nadie conoce a todos los participantes de un torneo, y quien no los conoce vota al azar. ADR 0091.

- **El menú** (`ListenMenu`) está en las tres tarjetas donde se vota: `DuelCard` (página del duelo, portada e Inicio), `BracketPlay` y `LiveMatchCard`. Es igual
  en los dos lados: si un solo lado tuviera botón, parecería el recomendado. Siempre ofrece las dos búsquedas, así que un enlace caído tiene alternativa.
- **Nunca vota:** es hermano del botón de votar, no hijo, y se queda con sus flechas y su Escape, que en el juego y en el duelo votan o salen.
- **El editor** (`ListenLinksEditor`), «Enlaces para escuchar», va plegado en la página propia del cuadro y de la liga, y en un diálogo junto a «Compartir» en la del
  torneo en vivo (`ListenLinksButton`). Solo lo ve su creador.
  Está ahí y no en los formularios de crear para no alargarlos y para que se pueda completar después.
- **Lo que no hace:** reproducir dentro de la app (la CSP sigue con `frame-src 'none'`), contar quién escuchó ni exigirlo para votar.

## La página de un torneo en vivo (`redesign-live-page`, 2026-12-21)

Mockups en `mockups/live-2026-12/`; elegida la B, «Cartel». `/live/<id>` va a lo ancho y no cambia reglas, rutas ni datos.

- **Arriba:** título, reloj y una barra con todas las rondas y el cierre de cada una (`LiveSchedule`; las fechas salen de `liveSchedule`).
- **La ronda** (`LiveRound`): todos sus cruces a la vista, dos por fila desde 768 px y a todo lo ancho en la final. Cada cruce (`LiveMatchCard`) son dos fotos o
  portadas; se vota tocando una y el reparto aparece ahí. Desde 9 cruces son más bajos en el teléfono.
- **El avance** solo existe con sesión y con la ronda abierta: una barra fija dice cuántos faltan y «Siguiente sin votar» lleva al que sigue, dando la vuelta. Cuenta el
  voto al instante: si un refresco pedido antes de votar llega después, no lo deshace (10 segundos). Con todo votado se dice qué viene y cuándo.
- **Cambio de ronda** con la página abierta: se avisa quiénes pasaron (hasta 4 nombres; si no, cuántos quedan). El foco solo se mueve si el cruce donde estaba ya no existe.
- **El cuadro** es `BracketBoard` con resultados: porcentajes solo de lo que quien mira puede ver, votos, desempate y ✓ en el voto propio. La regla de desempate va detrás del «?».
- **Al terminar:** el campeón con enlace a su ficha, a quién le ganó y con qué resultado (`ChampionView`), y en cuántos cruces acertó quien votó.

## El cuadro terminado en la actividad (`add-bracket-champion-activity`, 2026-12-22)

- **Cuándo entra.** Un cuadro se anuncia en la actividad (Inicio, `/me/feed`, «Recientes» de `/activity` y «Tú») solo cuando tiene campeón,
  con el texto «Coronó a X campeón de un cuadro». Antes entraba al crearlo, vacío, porque se suponía que «nace completo». Armado o a
  medias no aparece, y «Volver a empezar» o cambiar un resultado que quita la final lo retira. Audiencia, moderación y bloqueos siguen
  igual: publicarlo es un gesto explícito (el cuadro de un torneo que se juega nace con la audiencia por defecto de la cuenta desde
  `add-bracket-default-audience`; ver abajo).
- **Cómo se sabe.** `LAMINA_HAS_CONTENT` (`src/services/feed/feed.ts`) pide la elección de la final: ronda `bracketFinalRound(formato)`
  (2 a 6 en eliminación directa; una menos en grupos, donde la ronda 0 son los grupos), lugar 0. Los pases directos solo están en la
  primera ronda, así que la final siempre se guarda. No hay columna nueva ni migración. El título del campeón sale en la misma consulta.
- **Contrato:** `list.event = "completed"` y `list.champion` (`docs/04-api/contracts.md`).
- **El diario no.** `/me/diary` es el diario de escucha (una escucha de un disco, canción o artista con su contexto y reacción): un cuadro
  no es una escucha. El resultado de un cuadro está en el estante «Torneos» del perfil, en «Juegos» y en la actividad.

## «Torneos» en el perfil (`redesign-profile-tournaments`, 2026-12-22)

Auditoría y mockups en `mockups/profile-tournaments-2026-12/`; elegida la **A · Vitrina**.

- **Qué entra:** lo que la persona creó, no lo que votó: sus cuadros (según su audiencia), torneos en vivo, ligas y enfrentamientos, lo más
  reciente primero. Las tier lists y los Tops no salen en el perfil (queda para otro cambio). Las fuentes y el estado son los de «Mis juegos»
  (`services/play/my-games.ts`) con un filtro de visibilidad; `services/play/profile-games.ts` los envuelve para el perfil.
- **Visibilidad:** nada si quien mira no puede ver el perfil. Torneos en vivo, ligas y enfrentamientos son públicos, pero solo salen en un perfil
  que se puede ver. Lo oculto por moderación solo lo ve la dueña, marcado. Mostrarlos hace visible quién los creó: lo dice Privacidad.
- **Tarjeta** (`components/profiles/ProfileGameCard.tsx`): imagen 16:9 con el campeón, hasta cuatro participantes por siembra o posición, o los
  dos lados de un enfrentamiento con «VS»; encima, el campeón, «Se vota ahora», «Por empezar» o los cruces que faltan. Debajo, tipo (y audiencia
  de un cuadro para la dueña), título y una línea de datos. Toda la tarjeta es un enlace: cuadro → `/users/<nombre>/cards/<id>`, en vivo →
  `/live/<id>`, liga → `/leagues/<id>`, enfrentamiento → `/duels/<id>`.
- **Sección:** hasta 6, el total y «Ver todo»; tres columnas desde `lg`, dos desde `sm` y una tira que se desliza en el teléfono. La dueña tiene
  «Crear» (el menú de Torneos) y, sin juegos, un aviso. «Créditos de las fotos» plegado debajo.
- **Página** `/users/<nombre>/games`: pestañas por tipo con su cuenta (las vacías no se muestran), la misma tarjeta y paginación.

## Torneos oficiales (`add-official-tournaments`, 2026-12-22, ADR 0093)

- **Qué es.** Un torneo de cuadro que arma la página y juega cualquiera con su propio campeón. Es un torneo común cuyo cuadro de origen
  es de la cuenta curadora `@exploracion`; no hay columna ni migración (`user_list.is_official` es de las listas oficiales y no se usa).
- **Quién y cómo.** Solo un admin (`editorial.publish`), en el mismo editor de cuadros (`/brackets/new`) con «Publicar como: yo / torneo
  oficial». Como oficial solo ofrece el buscador y la discografía de un artista, y la siembra es el orden elegido (no se leen las notas
  del admin). Nace sin publicar: el formulario dice «Nace sin publicar» y su botón «Crear torneo oficial» (2026-12-24). En la página del
  torneo, quien tiene `editorial.publish` ve «Gestionar el torneo oficial», que lleva a esos controles (`TournamentPage.officialBracketId`).
- **Estados.** Sin publicar (`private`, nunca publicado), publicado (`public`) y retirado (`private`, con un `publish` en
  `editorial_action`). Se publica y se retira desde la página del cuadro (`/me/cards/<id>`), donde el admin también cambia siembra y
  participantes; `/admin` lista los oficiales con su estado. Cada acción deja su rastro (`create`, `publish`, `withdraw`).
- **Dónde se ve.** Con la marca «Oficial» en la lista de Torneos y en la página del torneo. Un oficial sin publicar o retirado no tiene
  página, no sale en la lista, no se juega (ni desde el cuadro público de otra persona) y su enlace en el perfil de quien lo jugó
  desaparece; los cuadros de quienes lo jugaron quedan como están.
- **Cómo se juega.** Con «Arma la tuya», como cualquier torneo: cada persona con sesión tiene su cuadro y su campeón, y el resultado de
  la comunidad sale desde 3 jugadas. El cuadro oficial no se juega desde su página, no cuenta como jugada y no sale entre los «Cuadros de quienes lo jugaron» de la página del torneo. Su página de cuadro dice en qué estado está: sin publicar, publicado o retirado.
- **Después.** Nominados de un premio y criterios del catálogo como fuente, el destacado en Inicio, propuestas de curadores, borrar y el
  juego anónimo.

## Fuentes de participantes del catálogo (`add-tournament-entrant-sources`, 2026-12-22)

- **Qué hay.** El editor de cuadros suma dos fuentes, para cualquier persona (son datos públicos del catálogo): **«De un premio»** y **«De una lista
  oficial»**. Se ofrecen en discos y canciones (junto a la discografía) y en artistas, y en un torneo oficial se quedan las de datos públicos (discografía,
  premio, lista oficial y buscador); las de datos privados (valoraciones, favoritos, mis listas) siguen sin ofrecerse. Los músicos solo se buscan.
- **Un premio.** Premio → edición (un año, o «Ganadores de todos los años») → categoría. Carga los nominados en el orden curado o, con «Ganadores», el
  ganador de cada ceremonia de la más reciente a la más antigua. Solo entran los resueltos contra el catálogo y solo se ofrecen categorías con 4 o más. El tipo
  del cuadro es el de la categoría (cambia solo). Nombre propuesto: «Nominados a X · Premio año» o «Ganadores de X · Premio».
- **Una lista oficial.** Las listas editoriales publicadas del tipo con 4 o más ítems, incluidas las colecciones de Explorar (por ahí entran los criterios de
  género y década que ya generan las plantillas), en su orden. Nombre propuesto: el título de la lista.
- **Cómo se crea.** Las fuentes solo llenan la selección del formulario: se puede quitar, agregar y reordenar antes de crear, y crear sigue siendo
  `source: { type: 'picked', targetIds }`. Con más de 64 entran los primeros 64 (en un torneo oficial no se siembra por notas, así que es el orden de la fuente).
- **Dónde.** `services/games/award-sources.ts` y `list-sources.ts`; se piden por `POST /api/me/game-entrants` (formas `awardEditionIds` y `listId`) y se
  eligen con `GET /api/me/game-sources/awards|lists` (`docs/04-api/contracts.md`). Sin migración.
- **No entra:** criterios libres por género, década o año como fuente propia, destacar el torneo en Inicio y las propuestas de curadores.

## Torneo oficial destacado (`add-official-tournament-highlight`, 2026-12-22)

- **Qué.** Un torneo oficial publicado hace menos de **30 días** (su última acción `publish` en `editorial_action`; `OFFICIAL_FEATURED_DAYS` en
  `src/lib/brackets/featured.ts`) se destaca en dos lugares: abre «Para jugar» de Inicio con sesión (tarjeta con «Oficial» y «Juega») y ocupa el
  lugar del cuadro destacado de la portada de Torneos. El torneo en vivo en curso conserva su prioridad en la portada.
- **Para quién.** Con sesión, solo si todavía no tiene cuadro en ese torneo (si ya lo jugó se pasa al siguiente oficial reciente, o a la
  rotación habitual); sin sesión, el publicado más recientemente en la portada y nada en Inicio (jugar exige sesión).
- **Sin marca manual.** Publicar es la decisión: no hay un «destacar» que quitar. Pasados los 30 días vuelve a la rotación normal y sigue en
  la lista; retirarlo o volverlo a privado lo quita al instante (`hasPage()`); volver a publicarlo reinicia el plazo.
- **Dónde.** `findOfficialFeatured` y `getFeaturedBracket` en `src/services/play/play.ts`; `OfficialTournamentTile` en `PlayTiles.tsx`. Sin
  migración ni contratos de API nuevos.
- **No entra:** varios oficiales a la vez, destacar sin sesión en Inicio, avisar a quienes siguen la cuenta curadora.

## Borrar un torneo oficial (`add-official-tournament-delete`, 2026-12-22)

- **Qué.** Un admin (`editorial.publish`) borra desde los controles oficiales de la página del cuadro («Borrar torneo», con confirmación) un
  torneo oficial **no publicado** en el que **nadie más tenga cuadro**, público o privado. Borra el cuadro oficial con sus participantes y
  elecciones y el torneo con sus entradas; ningún cuadro ajeno se toca. Vuelve a `/admin`.
- **Reglas en el servicio** (`deleteOfficialBracket`, `services/laminas/official.ts`), dentro de una transacción con el cuadro bloqueado: publicado →
  `OFFICIAL_TOURNAMENT_PUBLISHED` (se retira antes, a propósito en dos pasos); con cuadros ajenos → `OFFICIAL_TOURNAMENT_PLAYED` (se queda retirado);
  si alguien lo juega entre la comprobación y el borrado, la clave foránea del torneo lo impide y responde lo mismo.
- **Rastro.** Fila en `official_tournament_deletion` (migración 0122): quién, cuándo, título, tipo y tamaño. `editorial_action` no sirve porque se
  borra en cascada con el cuadro.
- **`/admin` muestra a quién lo juega.** Cada torneo oficial dice cuántas otras cuentas tienen su cuadro (públicos o privados, con votos o
  sin ellos), no `tournament.plays`, que solo cuenta los cuadros con al menos una elección a mano: un cuadro recién creado no suma una
  jugada pero impide el borrado, así que es el dato que decide si se puede borrar.
- **No entra:** borrar o convertir en torneo de la comunidad uno ya jugado, deshacer un borrado, borrar en lote.

## Jugar un torneo sin cuenta (`add-anonymous-tournament-play`, 2026-12-22)

- **Qué.** Quien abre la página de un torneo sin sesión ve «Jugar» y juega el cuadro entero en la misma pantalla de juego que con cuenta, sobre
  un cuadro de vista previa armado en el servidor con los participantes del torneo (`tournamentPreviewBracket`; no existe en la base, sus ítems
  son los participantes). Antes no había botón: solo la invitación a registrarse si alguien había compartido su cuadro.
- **Dónde queda.** Solo en el navegador (`localStorage`, `tournament-play:<id>`, versión 1, 30 días, `src/lib/brackets/anonymous-play.ts`): qué
  participante ganó cada cruce y si fue automático. Se descarta si caduca o no encaja con los participantes. Figura en `/cookies`.
- **Guardar.** «Guarda tu cuadro» / «Ya tengo cuenta» llevan al registro o al inicio de sesión con la intención `torneo=<uuid>`, que vuelve a
  `/tournaments/<id>?guardar=1`. Ahí, con sesión, `SaveAnonymousPlay` manda lo jugado en `POST /api/tournaments/[id]/play` (`picks`, por
  participante) y lleva al cuadro creado. Si la cuenta ya tenía cuadro en ese torneo, se queda el suyo y la copia se borra; si las elecciones
  no encajan (el torneo cambió), el cuadro se crea sin ellas y se avisa. Sin `?guardar=1`, una copia pendiente se ofrece con un botón.
- **Votos.** Lo jugado sin cuenta no cuenta hasta guardarse; al guardarse cuenta como cualquier cuadro (lo hecho a mano sí, lo automático no). No
  hay escrituras sin cuenta, así que no hace falta un límite propio.
- **No entra:** ligas, torneos en vivo y sincronizar entre dispositivos.
- **Compartir sin guardar** (`add-anonymous-bracket-share-image`, 2026-12-24). Con campeón, el bloque suma «Compartir mi cuadro»: la imagen «Mi
  cuadro» del torneo (`sharing.md` §4.3c), con lo elegido como código en la referencia (`src/lib/brackets/share-code.ts`), así que no hace
  falta guardarlo ni tener cuenta. No suma a la comunidad: eso sigue siendo guardar el cuadro.
- **Desde el cuadro compartido** (`add-anonymous-play-from-shared-bracket`, 2026-12-23). En `/users/<u>/cards/<id>`, sin sesión y si el torneo
  tiene página, el mismo bloque «Jugar» sustituye a la invitación al registro. Se juega con la siembra del torneo (`getTournamentPage` +
  `tournamentPreviewBracket`), no con la de ese cuadro, que su dueño puede haber cambiado: es la misma partida que en la página del torneo, con
  la misma copia del navegador, y se guarda allí (la intención `torneo` vuelve a `/tournaments/<id>?guardar=1`), con el título del torneo. Sin
  página del torneo (un oficial retirado) queda la invitación con la intención de Lámina.

## Estadísticas del torneo (`add-tournament-stats`, 2026-12-23)

- **Qué.** La página de un torneo de cuadro suma la sección «Estadísticas»: una tabla con cada participante y cuántas veces lo eligieron campeón,
  cuántas llegó a la final (las dos con su porcentaje sobre los cuadros terminados), sus cruces ganados sobre jugados y hasta dónde llega
  normalmente («Llega a»). Ordenada por campeón, final, cruces y siembra.
- **Qué cuenta.** Los mismos cuadros que el cuadro de la comunidad (visibles, de cuentas activas, de cualquier audiencia, sin nombres) y solo
  las elecciones a mano: los cruces salen de `bracketPreferences`. Un cuadro está **terminado** si su final se eligió a mano; solo los terminados
  suman campeón, final y ronda alcanzada. La ronda alcanzada se lee del cuadro tal como quedó (la ronda en la que perdió, campeón si ganó la
  final, fase de grupos si no pasó) y «Llega a» es su mediana baja (con un número par, la menor de las dos centrales).
- **Umbral.** Desde 3 jugadas, como el cuadro de la comunidad: con 1 o 2, la tabla dejaría ver las elecciones de un cuadro concreto, que puede
  ser privado.
- **Cálculo.** Función pura `tournamentStats` (`src/lib/brackets/stats.ts`, con tests y propiedades) en el mismo `recomputeTournament` que el
  cuadro de la comunidad; se guarda por siembra en `tournament.stats` (migración `0123`, que marcó todos los torneos como viejos para que se
  calculen al abrir su página). `getTournamentPage` las devuelve ya ordenadas (`compareStats`); la tabla es `TournamentStatsTable`.
- **No entra:** estadísticas por persona, gráficos, ligas y torneos en vivo; las sumas entre torneos van en la ficha (abajo).

## Audiencia del cuadro al jugar un torneo (`add-bracket-default-audience`, 2026-12-23)

- **Al jugar un torneo** («Arma la tuya», incluido un torneo oficial, o guardar lo jugado sin cuenta) el cuadro nace con la audiencia por
  defecto de la cuenta (Ajustes → Privacidad y audiencia); sin preferencia («Según el tipo»), con la de las listas: **seguidores**, como las
  tier lists y los Tops. Antes nacía siempre «Solo yo». `joinTournament` la resuelve con `resolveNewContentAudience(ownerId, "list")` antes de
  abrir la transacción (ADR 0063).
- **El cuadro que crea un torneo** (`createBracket`) sigue naciendo «Solo yo»: es el origen del torneo y hacerlo visible publica su página;
  además su fuente puede traer datos privados.
- **No cambia:** un cuadro que ya existía conserva su audiencia (si la cuenta ya tenía cuadro en el torneo, «Arma la tuya» lo devuelve tal
  cual); «Aplicar a lo existente» no toca cuadros; la actividad sigue anunciando un cuadro solo cuando tiene campeón; las elecciones cuentan
  en el torneo sea cual sea la audiencia. La pantalla de juego muestra la audiencia y, si el cuadro no es privado, el selector para volverlo
  privado mientras se juega.

## Estadísticas en la ficha (`add-entity-tournament-stats`, 2026-12-24)

- **Qué.** La sección «Torneos» de artista (bloque de Comunidad), disco y canción suma «Lo que dicen los cuadros»: veces campeón sobre cuadros
  terminados, finales, porcentaje de cruces ganados y en cuántos torneos, sumados entre todos sus torneos con página y al menos 3 jugadas (los
  mismos que el palmarés). Sin cuadros terminados no se muestra.
- **Qué cuenta.** Lo guardado en `tournament.stats` de cada torneo (cualquier audiencia, sin nombres, solo elecciones a mano): no recalcula al
  abrir la ficha, así que un torneo que cambió puede ir atrasado hasta que alguien abra su página.
- **«Lo coronaron».** Hasta 6 cuadros, los más recientes, con «@usuario · título», cuya final terminada (elegida a mano) ganó la entidad y que
  quien mira puede ver: los propios, los públicos de perfiles públicos y, si sigue al dueño, los públicos y de seguidores; sin moderación,
  bloqueos ni cuentas desactivadas, nunca los de la cuenta curadora. «ves N de M», con M = veces campeón y N ≤ M. Se revisan hasta 500
  cuadros candidatos (`getEntityTournaments` → `crownedBy`).
- **Decisiones (2026-12-24).** Las cifras cuentan todos los cuadros sin nombres; los nombres, solo donde quien mira ya podía ver el cuadro.
  Privacidad y Ayuda lo dicen.
- **No entra:** ranking global entre entidades, gráficos, estadísticas por persona, ligas y torneos en vivo.

## Los más coronados (`add-most-crowned-ranking`, 2026-12-24)

- **Qué.** Arriba de la vista Cuadros de Torneos (sin búsqueda ni filtros, primera página), el bloque «Los más coronados» con los 5 primeros
  por tipo (Artistas, Discos, Canciones; el selector cambia `?crowned=`) y «Ver todo» a `/tournaments/brackets/crowned?type=…` con 50.
  Cada fila: puesto, nombre (y artista), veces campeón, finales y en cuántos torneos, con enlace a la ficha.
- **Qué cuenta.** Las mismas sumas de `tournament.stats` que la ficha, en torneos con página y al menos 3 jugadas. Entra quien aparece en al
  menos **2** de esos torneos y fue campeón alguna vez (decisión del 2026-12-24: un solo torneo muy jugado no basta). Los torneos de músicos
  cuentan en Artistas.
- **Orden** (decisión del 2026-12-24): veces campeón, finales, porcentaje de cruces ganados, nombre; comparten puesto los mismos títulos y
  finales (`rankCrowned`, `src/lib/brackets/crowned-rank.ts`). Sin nombres de quienes jugaron.
- **Cálculo.** `loadMostCrowned` (`src/services/tournaments/crowned.ts`): una consulta agregada por tipo cada vez, sin materializar.
- **Compartir** (`add-most-crowned-share`): botón en el bloque y en la página completa; imagen tipográfica del tipo elegido (ver
  `sharing.md` §4.3f).
- **Por género** (`add-crowned-by-genre`, decisiones del 2026-12-24): la página completa filtra con `?genre=<familia>`. El género es del
  participante (sus 3 primeras etiquetas de estilo, la misma regla que la lista de Torneos, `src/services/genres/entity-families.ts`); el
  puesto se cuenta dentro del género y solo se ofrecen las familias con alguien. El bloque de Cuadros no lo muestra.
- **No entra:** ranking por persona o por período (el año quedó fuera: con pocos torneos los rankings serían casi vacíos); ligas y torneos
  en vivo.

## «El que gana sigue» (`add-winner-stays-format`, 2026-12-26, ADR 0098)

El juego de «¿X o Y?» de las redes: quien gana se queda y entra el siguiente a retarlo, hasta que no queda nadie. Reglas en
`business-rules.md`; maquetas en `mockups/winner-stays-2026-12` (elegida la B, «Torre»).

- **Dónde.** Pestaña «El que gana sigue» en Torneos (`/tournaments/winner-stays`), alta en `/winner-stays/new` y, en Mis juegos, dentro de
  «Cuadros» con el nombre del formato. La partida vive en `/me/cards/<id>`, su página pública en `/users/<u>/cards/<id>` y el torneo en
  `/tournaments/<id>`.
- **Alta.** El formulario del cuadro con «Orden de entrada» en vez de «Formato». La vista previa va tapada si el orden es al azar.
- **Jugar** (`WinnerStaysPlay`). Un duelo a la vez; el ganador conserva su lado y el rival entra por el otro (sin animación con movimiento
  reducido). La racha va sobre el nombre de quien viene ganando y la mejor de la partida, arriba. Comparte con el cuadro el medio lado, los
  créditos, «Escuchar», el teclado y el foco (`play-parts.tsx`).
- **La torre** (`WinnerStaysTower`). En escritorio, hasta 14 participantes, una fila por cada uno, de abajo hacia arriba y con los que faltan
  tapados. Desde 15 se resume: cuántos faltan, el duelo y los últimos cinco que cayeron (tres si la pantalla es baja), con «Ver a todos».
  En el teléfono es una línea que abre esa lista. Los créditos de fotos son solo de quienes ya aparecieron.
- **Al terminar.** Quién quedó en pie, su racha, la mejor racha de la partida y la cadena: quién fue ganando y a quiénes venció cada uno.
- **El torneo.** «Con quién termina la gente» y «Las rachas más largas», desde 3 jugadas. Sin tabla de estadísticas ni cuadro de la comunidad.
- **Compartir.** Imagen con una sola foto o carátula, la del campeón (`sharing.md` §4.3b). Sin video.
- **Fuera de esta versión:** en vivo, músicos por instrumento, torneos oficiales y video.

## «Canción por canción» (`add-versus-albums`, 2026-12-27, ADR 0099)

Dos discos se enfrentan canción contra canción y gana el que se lleva más cruces. Reglas en `business-rules.md`; maquetas en
`mockups/versus-2026-12` (elegidas la C, «Terreno», para jugar y la B, «Dos listas», para los resultados).

- **Dónde.** Pestaña «Canción por canción» en Torneos (`/tournaments/versus`), alta en `/versus/new` (admite `?mode=&a=&b=`) y, en Mis juegos,
  dentro de «Cuadros». Desde la ficha de un disco, «Enfrentar con…» pregunta si se vota canción por canción o el disco entero (el enfrentamiento de
  siempre). La partida vive en `/me/cards/<id>`, su página pública en `/users/<u>/cards/<id>` y el torneo en `/tournaments/<id>`.
- **Alta** (`VersusCreateForm`, `use-versus-draft.ts`). Las canciones de los dos discos con las propuestas fuera destildadas y su motivo, cuántos cruces,
  cómo se arman y la vista previa, donde tocar dos canciones del mismo disco las cambia de lugar (también con una «Sin cruce»). Si ya existe un duelo
  público entre los dos, lo ofrece. La edición antes de jugar usa las mismas piezas.
- **Jugar** (`VersusPlay`). Dos campos con el color de cada disco; la frontera se corre hacia el que va perdiendo, sin que ninguno baje del 31 %, y el
  marcador va en números y se anuncia. Flechas para elegir, Z para volver. Cuando la ventaja es irremontable lo dice y se puede seguir. Con empate, la
  última pregunta es con cuál disco se queda.
- **Los resultados** (`VersusResult`, `VersusRows`). El disco que ganó en su color y, debajo, cada cruce con la canción elegida. Las elecciones se cambian
  sobre esa misma lista. En el torneo (`VersusCommunity`), el reparto de cada cruce, oculto hasta terminar el propio.
- **Sin cuenta** se juega igual y el desempate se guarda junto a lo elegido, en el navegador.
- **Colores** (`src/lib/brackets/versus-palette.ts`): el de la carátula (`release_group.cover_color`), corregido para que el texto contraste y los dos campos
  se distingan; sin él, uno de reserva.
- **Compartir.** Imagen de solo texto y color (`sharing.md` §4.3b). Sin video.
- **Entre dos artistas** (`add-versus-artists`, 2026-12-27, ADR 0100). Por canciones o por discos enteros («Disco por disco»):
  - El alta empieza por «Qué se enfrenta»; pasar de un modo de artistas al otro conserva los elegidos. «Enfrentar con…» entre dos artistas ofrece los dos
    modos y el artista entero.
  - **Canciones:** hasta 10 propuestas de cada uno (`proposeArtistSongs`), sin traer nada nuevo. «Agregar canciones de sus discos» (`VersusDiscs`) lista los
    discos principales; abrir uno trae sus pistas si faltan. Un artista sin canciones guardadas empieza con esa lista abierta.
  - **Discos:** los principales, por año; los EP se proponen fuera (`withoutEps`).
  - En el juego, cada campo lleva la carátula de lo que compite. La foto del artista, con autor y licencia, va en el marcador y el resultado. El color es el de
    la carátula que lo representa (`resolveArtistPortraitCovers`).
  - `VersusMode` no se guarda: sale del tipo de los lados y del de los participantes (`versusModeOf`).
- **En vivo** (`add-versus-live`, 2026-12-28, ADR 0101). Todos votan los mismos cruces a la vez:
  - **Alta.** «Cómo se juega» en `/versus/new`: a tu ritmo o en vivo (`?live=1`), con cuánto dura y cuándo empieza (`LiveTimingFields`, compartido con el alta de un
    torneo por rondas). Cambiar no pierde los cruces. Sin permiso, dice por qué y se puede crear a tu ritmo. `/live/new` enlaza a esta alta.
  - **Página** (`/live/<id>`, `LiveVersus`). «Dos listas»: el marcador tapado, un cruce por fila y, fijo abajo, cuántos faltan y «Siguiente sin votar». El número
    o el reparto del medio abre la página del cruce, con sus comentarios, donde también se retira el voto. Al cierre (`LiveVersusResult`), el marcador, quién ganó, el
    reparto de cada cruce y en cuántos coincidiste.
  - **Dónde sale.** Donde salen los torneos en vivo, con sus dos lados y sus cruces en vez de una ronda. En la pestaña «En vivo», no en «Canción por canción».
  - **No entra:** torneos oficiales, video, avisos y la sección Torneos de la ficha del disco o el artista.
