# Modelo de dominio — music-platform

Este documento describe las entidades del negocio y cómo se relacionan entre sí, en lenguaje conceptual. La traducción a tablas y constraints concretos vive en `03-data/sql-model.md`.

## Usuario

La persona que usa la aplicación: se registra, valora, comenta, arma listas y sigue la actividad de otros usuarios.

Un Usuario puede tener una contraseña local o una o más identidades externas. La identidad del
producto no depende del proveedor con el que inició sesión.

Un Usuario puede tener varios roles de plataforma (`moderator`, `admin` y/o `editorial_curator`).
También puede tener una restricción temporal de alcance `social_activity`, que conserva su acceso
personal y de lectura pero impide nuevas acciones públicas o sociales.

Un Usuario con rol `editorial_curator` puede autorar listas editoriales (crear, editar, proponer) en
nombre de la cuenta curadora `@exploracion`, pero solo un administrador (`editorial.publish`) puede
publicarlas o retirarlas. La autoría de la persona queda auditada y no altera la identidad pública de
la lista.

Una acción de moderación puede ocultar y restaurar comentarios, reseñas o listas sin equivaler al
borrado físico realizado por su autor. Las acciones de moderación, de roles y de autoría editorial se
auditan con actor, motivo y fecha.

## Identidad de autenticación

Una identidad de autenticación vincula un Usuario con un proveedor local o externo. Para
proveedores OAuth/OIDC se identifica mediante el proveedor y su identificador estable; en OIDC,
este corresponde al sub asociado al issuer. El email es un atributo de la identidad y no una
clave de vinculación suficiente.

Un Usuario puede vincular varias identidades externas y todas resuelven al mismo Usuario del
producto. La vinculación de una identidad externa con un Usuario existente es explícita y no se
realiza automáticamente por coincidencia de email.

## Artista

Puede ser una **persona** o un **grupo**. Una persona puede pertenecer a uno o más grupos a la vez, y puede tener también su propia carrera solista — ambas discografías conviven en el mismo perfil de artista sin tratarse como conceptos separados. Un grupo también es un Artista, con su propio perfil y discografía, compuesto por personas que fueron o son sus miembros a lo largo del tiempo.

Una **pertenencia** (persona ↔ grupo) tiene uno o más **períodos**: quien se fue y volvió tiene uno por etapa, cada uno con sus fechas (con la precisión que se conozca), sus instrumentos y las marcas de integrante fundador o adicional. Un **músico de apoyo** es una persona que acompaña a un artista, grupo o solista, en giras o grabaciones sin ser integrante; tiene sus propios períodos e instrumentos y nunca cuenta como miembro. La fuente (MusicBrainz) no distingue el apoyo en vivo del apoyo en estudio.

Existe además un tipo especial de Artista, "Various Artists", usado para álbumes compilatorios donde no hay un único artista principal, aunque cada canción dentro sí lo tenga.

## Álbum (concepto) y Edición

Un **Álbum** es el concepto general que el usuario reconoce y valora (ej. "The Dark Side of the Moon"). Ese mismo álbum puede tener múltiples **Ediciones**: la versión original, una edición japonesa con bonus tracks, un remaster de aniversario, etc. La valoración y los comentarios pertenecen al Álbum como concepto, no a cada edición por separado — así no se fragmentan entre versiones. El listado de canciones concreto sí depende de qué Edición se esté mirando.

Un Álbum se clasifica en una de cuatro categorías: de estudio, single/EP, compilado, o en vivo/misceláneo.

## Canción (Grabación) y Pista

Una **Canción** (o Grabación) es la interpretación concreta que un usuario valora y comenta. Una misma Canción puede aparecer en muchas Ediciones distintas (el álbum original, un compilado, un bonus track de otro álbum) sin que eso fragmente su valoración: es un único registro con una única caja de comentarios, sin importar en cuántos discos aparezca.

La **Pista** es la posición concreta de una Canción dentro de una Edición particular (número de disco, número de posición) — es un dato de la Edición, no de la Canción en sí.

Una Canción puede ser una versión distinta de otra: una re-grabación, un remix, o una versión en vivo cuentan como una Canción nueva y separada. Un remaster de audio, en cambio, **no** genera una Canción nueva — sigue siendo la misma grabación, solo con distinto tratamiento de audio.

Las versiones de una misma canción se conectan por su **Obra** (la composición: título y autores). La Obra no se valora ni se comenta; agrupa las Canciones que la interpretan — la de estudio, las versiones en vivo, los covers de otros artistas — y dice quién la escribió. Qué versión es cada Canción (en vivo, cover, instrumental…) lo indica MusicBrainz en el vínculo Canción ↔ Obra; la **original** de una Obra es la Canción sin marca de en vivo ni de cover que aparece primero en un disco de estudio (ADR 0020).

## Género y familia

Un **Género** es un estilo de la lista oficial de MusicBrainz ("shoegaze", "rock progresivo",
"cumbia"), con su jerarquía: puede ser subgénero de otro (shoegaze de rock), fusión de varios
(blackgaze de black metal y shoegaze) o estar influido por otros. Una **Familia** agrupa géneros
para el usuario común: son 30, curadas, y cada una es un **sonido** (Rock, Electrónica), una **escena** —la música de un lugar o
una cultura (Latina, K-pop y Corea)— u **otra forma** (Religiosa, Palabra y escena). Un género puede pertenecer a varias (trap
latino es Hip hop y Latina) o a ninguna (ADR 0097). Así el detalle queda para el especialista y la
familia para la navegación general.

Algunas etiquetas no son estilos sino **descriptores** de un álbum (Instrumental, Navideña,
Orquestal, Banda sonora): se muestran aparte y nunca compiten con los géneros.

Los géneros de un Artista y de un Álbum son **semillas** que vienen de Wikidata. Los de un Álbum
también los votan quienes interactuaron con él: la semilla vale un voto y el **puntaje** (semilla +
votos +1/−1) decide qué géneros tiene el álbum, cuál es el **principal** y cuáles los
**secundarios**. Un Álbum sin ningún género con puntaje positivo toma los géneros principales de
su artista (géneros **heredados**). La Canción no tiene géneros propios: hereda los de su álbum.
Los votos se guardan aparte de las semillas (`release_group_genre_vote`).

## Premio, ceremonia y nominación

Un **Premio** (los Grammy) se entrega en **Ceremonias** anuales (la 67.ª, de 2025). Cada ceremonia tiene
**Categorías** (Álbum del año, Mejor álbum de rock) con una clave estable para seguir su historia; una categoría
renombrada, fusionada o dividida es otra, enlazada a la anterior. Una **Nominación** es un candidato de una
categoría en una ceremonia, ganador o no, y apunta como mucho a un sujeto del catálogo: un Álbum, una Canción
(grabación, con el disco donde aparece) o un Artista; si no se pudo identificar, queda solo su texto. Cada categoría
en una ceremonia declara su **cobertura**: completa (todos los nominados) o solo el ganador. Cada categoría pertenece a
un **nivel** (campo general, por álbum o por género) y las de género, además, a un **campo** (pop, rock y alternativa…).
Productor del año y Compositor del año tienen como sujeto a una persona, un Artista del catálogo. Los premios se curan a
mano en archivos versionados (ADR 0032), no los escriben las personas usuarias.

Un **Salón de la fama** (el Grammy Hall of Fame) es otro tipo de premio: cada año incorpora una **Clase** de grabaciones, sin
nominados ni competencia. Una clase es una ceremonia sin número de edición, con sus incorporaciones como nominaciones ganadoras,
y no cuenta como premio ganado (ADR 0044).

## Crédito

El **Crédito** conecta un Artista con un Álbum o con una Canción, y resuelve los distintos patrones de autoría de la industria:

- Artista único.
- Colaboración con billing menor ("feat.").
- Colaboración a la par (dúo, "Artista A & Artista B").
- Álbumes de Various Artists, donde cada Canción adentro tiene su propio crédito real aunque el Álbum en general no tenga un artista principal fijo.

## Valoración

Un Usuario puede valorar un Artista, un Álbum, o una Canción — nunca más de un objetivo a la vez, y solo una Valoración vigente por Usuario y por objetivo (una nueva valoración reemplaza a la anterior, no la duplica). La Valoración tiene las estrellas (de 0.5 a 5, en pasos de 0.5) como nota protagonista, y una "Valoración detallada" opcional (de 1 a 100) como **refinamiento** de esas estrellas, no como una nota independiente. Ambas deben ser siempre coherentes entre sí; cuando solo llega el puntaje, las estrellas se derivan (`⌈puntaje / 10⌉ / 2`), de modo que se puede valorar en cualquier orden.

## Comentario

Igual que la Valoración, un Comentario pertenece a exactamente un Artista, Álbum o Canción — pero, a diferencia de la Valoración, un mismo Usuario puede dejar más de un Comentario sobre el mismo objetivo.

Un Comentario y una Reseña tienen un **idioma**, el de su texto, o ninguno cuando no se sabe. Es un dato del texto, no de la persona.

## Perfil

Cada Usuario tiene un perfil cuya visibilidad es **pública** o **privada**. Un perfil público
expone su identidad y sus actividades con audiencia compatible; un perfil privado sigue siendo
descubrible por nombre, pero requiere aprobación para ser seguido y sus actividades son privadas por
defecto. La visibilidad de cada actividad puede sobrescribir la del perfil.

## Seguimiento

El seguimiento es **unilateral**, tipo "seguir": un Usuario sigue a otro sin exigir reciprocidad.
La relación pertenece a la pareja (seguidor, seguido) y puede estar **aceptada** o **pendiente**:

- Seguir un perfil público crea una relación aceptada de inmediato.
- Seguir un perfil privado crea una solicitud pendiente que el propietario puede aprobar o
  rechazar; el solicitante puede cancelarla.
- Dejar de seguir elimina la relación; el propietario puede eliminar a un seguidor propio.

## Bloqueo

Un Usuario puede **bloquear** a otro. El bloqueo impide nuevas relaciones de seguimiento en ambas
direcciones, elimina las relaciones y solicitudes existentes entre ambos y restringe las acciones
sociales entre las cuentas. Bloquear no es lo mismo que dejar de seguir: es una restricción
bidireccional con su propia persistencia.

## Notificación

Aviso dirigido a un Usuario por un evento que le concierne: una respuesta a su tema o a un hilo donde participó, un
nuevo seguidor, una solicitud de seguimiento, la aceptación de una solicitud propia, una acción de moderación sobre su
contenido o su cuenta, un **hito** de su comentario o de su lista, un **lanzamiento** de un artista que sigue o un
**premio** (nominación o victoria) de un artista que sigue.

- Pertenece a **un destinatario**. Los tipos de la Fase 1 (salvo moderación) tienen **un actor** (nunca el propio
  destinatario); los hitos, los lanzamientos y los premios **no tienen actor**: un like o un guardado es anónimo, y un
  disco o una ceremonia no pertenecen a ninguna persona. Se materializa como un evento fechado, no se deriva del objeto
  en el momento de leer.
- **Nace y desaparece con su objeto**: si se borra la respuesta, el comentario, la lista, el disco, la ceremonia o el
  seguimiento, la notificación deja de existir. Los bloqueos, las cuentas desactivadas, el contenido oculto, los discos
  retirados de la discografía y las ceremonias que se quedan sin artistas seguidos se filtran al leer, no reescriben la
  fila.
- Un **hito** registra que el objeto alcanzó una cifra redonda de me gusta o de personas que lo guardaron. Es un hecho
  pasado: bajar el conteo no lo retira y volver a subir por debajo del siguiente no lo repite. Un **lanzamiento** nace
  de la sincronización del calendario y es idempotente por persona, disco y tipo. Un **premio** nace de la carga de
  premios, apunta a la **ceremonia** (no a la nominación, que se reemplaza al corregirla) y es idempotente por persona,
  ceremonia y tipo; a quién nombra se recalcula al leer.
- Cada evento tiene un estado **leído / no leído**; el conjunto tiene además un estado de **visto** por Usuario y por
  pestaña ("Para ti" / "Novedades"), que es lo que pone el contador o el punto a cero.
- La **invitación a "Tu año en discos"** (`year_in_discs`) tampoco tiene actor: su objeto es el año del propio destinatario. Nace del envío diario de
  diciembre, una sola vez por persona y año, y vive en "Novedades".
- Un mismo Usuario tiene **preferencias por tipo**, con un **defecto por tipo** (no todas activadas): la ausencia de
  preferencia significa el defecto. Solicitudes de seguimiento y moderación no son desactivables. Las dos clases de
  premio comparten **una sola preferencia** (`artist_award`).
- Además de la bandeja, la cuenta puede activar un **resumen semanal por email** (opt-in, apagado por defecto, exige
  email verificado): es un canal sobre la misma lectura, no un tipo de aviso, y se puede dar de baja en un clic desde el
  propio correo.
- La notificación de moderación no identifica al moderador: describe la acción, el objeto y el motivo.

## Reporte de datos

Aviso de una persona sobre el catálogo: un dato equivocado o que falta en un Artista, un Álbum o una Canción, un disco o un
artista que no está, o un duplicado o una atribución errónea. Pertenece a quien lo envió, apunta a lo sumo a una ficha y
tiene un estado (pendiente, en espera, resuelto, rechazado, duplicado) y una respuesta. No es contenido público ni social, y
es distinto del reporte de moderación. Lo atiende quien cura el catálogo, y cada acción suya queda registrada.

Una **sugerencia de foto** es un Reporte de datos sobre un Artista que propone un archivo de Wikimedia Commons.

## Foto de artista

Un Artista tiene a lo sumo una foto, siempre un archivo de Wikimedia Commons con licencia libre y crédito. Su origen es
**automático** (la imagen de su entidad de Wikidata) o **elegido** (la publicada por quien cura desde una sugerencia),
que tiene prioridad. Puede retirarse a pedido, y entonces no admite ninguna.

## Disco cargado a mano

Un Álbum puede tener origen **MusicBrainz** o **manual**. El manual lo agrega quien cura cuando la fuente no lo tiene: lleva
un enlace de procedencia, una lista de canciones propia y ningún identificador externo. Puede vincularse más tarde con la
fuente, conservando su identidad y todo lo que las personas hicieron sobre él.

## Corrección de un dato

Valor que quien cura fija en un dato de ficha de un Artista, un Álbum o una Canción de MusicBrainz, con el enlace que lo
respalda. Mientras está vigente la fuente no lo cambia; guarda lo que reemplazó y lo último que dijo la fuente. Retirarla
no la borra: queda en el historial.

## Video de concierto y enlace de «Dónde verlo»

Un video de concierto no es una entidad: es un `release_group` con `has_video = true` y tipo secundario «Live». Un `watch_link` es un enlace
a un proveedor oficial (lista cerrada) para ver o comprar ese disco, con su tipo de oferta y su origen (MusicBrainz, curaduría o
comunidad). No hay contenido alojado (ADR 0080).

## Entidades sociales (a definir en detalle en `05-features/`, cuando se llegue a su entrega)

- **Diario de escucha**: registro histórico de escuchas sobre Artista, Álbum o Canción.
- **Lista**: colección curada armada por un Usuario, de **un solo tipo de entidad** (solo
  Álbumes, solo Canciones o solo Artistas), con orden manual y audiencia propia. En la primera
  versión cada lista es propiedad de un único usuario (no colaborativa). Declara un **tema** (para qué existe:
  Por dónde empezar, Recomendaciones, Ranking personal, Joyas ocultas, Para un momento, Historia y contexto,
  Conexiones, Balance del año, Curiosidades u Otro) y, opcionalmente, **de qué trata** (un Artista o un Género).
- **Favorito**: marca simple de un Usuario sobre un Artista, Álbum o Canción. Es un toggle
  idempotente (un usuario tiene a lo sumo un favorito por objetivo), con audiencia propia e
  independiente de escucha, valoración y comentario.
- **Colección física**: declaración de un Usuario de que posee una copia física de un Álbum,
  con un formato (`vinyl`/`cd`/`cassette`/`other`), cero o más atributos de edición de un
  vocabulario cerrado, una nota libre opcional y audiencia propia. A diferencia del Favorito,
  **no es un toggle**: un Usuario puede tener varias entradas para el mismo Álbum (distintos
  formatos, o copias distinguibles del mismo formato). Formato y atributos son dato del
  Usuario — el catálogo no modela soporte físico.
- **Concierto compartido** (`add-shared-concerts-phase1`, ADR 0057): el hecho de un concierto o festival en una fecha
  exacta y un lugar, con su cartel (principales, teloneros, invitados). Viene de MusicBrainz (confirmado) o, desde la
  Fase 2, de la comunidad (`add-shared-concerts-phase2`, ADR 0058): por confirmar hasta que lo confirman 3 personas que
  cuentan o un setlist de setlist.fm, con quien lo registró como crédito discreto. Puede ocultarse o fusionarse en otro
  (moderación, o solo cuando MusicBrainz agrega el mismo). El Concierto asistido se enlaza a él de forma opcional
  ("Estuve ahí"), sin perder lo que escribió la persona.
- **Gira y festival** (`add-shared-concerts-phase3`, ADR 0059): agrupaciones de conciertos compartidos que vienen de
  MusicBrainz. Una gira (serie de tipo `Tour`) reúne las fechas de un artista; un festival es un concierto de tipo festival
  con rango de fechas cuyos días y escenarios son conciertos enlazados a él.
- **Concierto asistido** ("Mis conciertos", `add-my-concerts`, ADR 0056): recuerdo de un Usuario de haber visto en
  vivo a un Artista, con la fecha que recuerde (al menos el año), país, ciudad, recinto, gira, nota, un enlace opcional
  al setlist en setlist.fm y audiencia propia. **No es un concierto verificado ni una entidad compartida**: dos personas
  en el mismo concierto tienen registros independientes, y no es un toggle (varias funciones del mismo artista valen).
  Un sistema futuro de conciertos se enlazaría de forma opcional, sin reescribir lo que escribió la persona.
- **Duelo** (`add-tournaments-phase1`, ADR 0082): enfrentamiento directo entre dos Artistas, dos Álbumes o dos Canciones,
  **compartido entre usuarios**: hay un solo duelo por par, sin importar el orden ni quién lo abrió, con su propia página y sus
  comentarios. Cada cuenta tiene a lo sumo un **voto** por duelo, que puede cambiar o retirar; votar no es valorar. Quien abrió el
  duelo no es su dueño ni se muestra.
- **Liga** (`add-tournaments-phase5`, ADR 0085): torneo comunitario y público de todos contra todos entre Artistas, Álbumes o
  Canciones, con **temporadas** y de 1 a 4 **divisiones**. Cada temporada reparte sus partidos en **jornadas** que abren una tras otra;
  cada **partido** es un duelo de liga (no el duelo directo del par) que se vota solo con su jornada abierta y, al cerrar, reparte puntos.
  La tabla se deriva de los partidos cerrados. Quien la creó es su dueño: empieza las temporadas siguientes, con ascenso y descenso entre
  divisiones.
- **Torneo en vivo** (`add-tournaments-phase6`, ADR 0086): eliminación directa, pública y con calendario, entre Artistas, Álbumes o
  Canciones. Cada **cruce** es un duelo en vivo (no el duelo directo del par) que se vota solo con su **ronda** abierta; al cerrar, los ganadores
  arman la ronda siguiente, hasta el **campeón**. Es distinto del torneo que comparten los cuadros personales, que no tiene calendario.
- **Actividad**: registro de lo que un Usuario fue valorando/comentando recientemente, visible para
  quienes lo siguen — la función inspirada en el "qué estás escuchando" de MSN.

## Lámina

Gráfico del gusto de una persona pensado para compartir (`docs/05-features/sharing.md` §4). La Lámina Top N es de autor: un ranking armado a mano de álbumes o canciones, con formato, audiencia y notas opcionales. Se guarda como una `user_list` con `kind = 'top'`, sin ser una Lista: no aparece en sus superficies.

La tier list también es de autor: discos (o canciones, artistas, músicos de un instrumento o elementos propios, add-tier-list-kinds) repartidos en siete niveles (S a F, con etiquetas editables y el color de su tramo de la escala de la casa) y una bandeja "Sin escuchar / sin valorar" que solo ve su dueño. Se guarda como una `user_list` con `kind = 'tier'`; el nivel es un dato del ítem. Puede nacer de las valoraciones de una discografía, pero es una foto: no escribe valoraciones ni se mueve con ellas. Un músico es un artista con el instrumento de la tier list (`user_list.tier_instrument`). Un elemento propio (`tier_custom_item`) es de una
sola tier list personalizada: nombre, texto opcional para la imagen e imagen subida (`image`), y es el único contenido de una tier list que se reporta
y se modera por separado (ocultarlo o retirar solo su imagen).

El cuadro (`add-tournaments-phase1`, tramo B, ADR 0082) también es de autor: un torneo personal de eliminación directa entre 4, 8, 16, 32 o 64 artistas, discos o canciones. Se guarda como una `user_list` con `kind = 'bracket'` y el tamaño en `lamina_format` (`b4`…`b64`); la posición del ítem es su siembra. Las elecciones son `BracketPick` (ronda, cruce y ganador, que debe ser un ítem del mismo cuadro); las rondas y el campeón se derivan de la siembra y las elecciones. Elegir nunca escribe valoraciones ni vota en duelos. Desde `add-tournaments-phase4` (ADR 0084) el cuadro puede ser de grupos + eliminación (`g8`…`g64`): los grupos de 4 salen de la siembra, sus duelos son elecciones de la ronda 0 y la eliminación se juega entre los dos primeros de cada grupo.

El **torneo** (`add-tournaments-phase2`, ADR 0083) es el conjunto fijo de participantes al que pertenece cada cuadro, con la siembra del cuadro que lo originó (`Tournament`, `TournamentEntry`). «Arma la tuya» crea otro cuadro en el mismo torneo, uno por cuenta. Las elecciones hechas a mano son preferencias por pares (las automáticas no cuentan); de ellas se deriva el **cuadro de la comunidad** (votos directos, Bradley-Terry, nota media, siembra), que se guarda en el torneo junto con sus jugadas, su campeón y su finalista. Un torneo tiene página pública mientras alguno de sus cuadros es público y visible.

"Tu año en discos" también es derivado: se calcula de las escuchas del diario de una persona en un año. Lo único persistente es la marca `YearShare`, por persona y año, que lo abre a quien pueda ver el perfil y guarda la zona horaria con la que se cuentan sus meses, y la curaduría del dueño: su Top 5 elegido (`YearTop`) y los discos que ocultó (`YearHidden`).

La Lámina de discografía es derivada: no se guarda, se calcula de lo que una persona valoró de un artista. Lo único persistente es la marca `DiscographyShare`, por persona y artista, que la abre a quien pueda ver el perfil (ADR 0053). Las preferencias del dueño, `DiscographyPreference`, dicen qué secciones suma y qué vista se comparte.
