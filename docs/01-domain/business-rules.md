# Reglas de negocio — music-platform

Reglas explícitas que gobiernan el comportamiento del producto, independientes de su implementación técnica (la implementación de cada una vive en `03-data/sql-model.md`).

## Identidad de artistas

- Una persona puede pertenecer a uno o más grupos, y puede tener además su propia carrera solista; ambas se muestran en el mismo perfil.
- Un grupo es en sí mismo un Artista, con perfil y discografía propios.
- "Various Artists" es un Artista especial reservado para álbumes compilatorios sin un artista principal único.

### Alineación de un grupo

- Una persona es **integrante actual** si tiene algún período abierto (sin fin y sin marca de terminado); un período sin fechas y sin terminar cuenta como abierto y se muestra como "período desconocido". Si todos sus períodos terminaron, es **integrante antiguo**.
- Los períodos de una persona fallecida nunca cuentan como abiertos, aunque la fuente los deje sin fin.
- Si el grupo se separó, en lugar de "actuales" se muestra la **Última alineación**: quienes tienen un período que termina en el año de separación o que sigue abierto en la fuente; al mostrarlos, esos períodos terminan con el grupo.
- Los **músicos de apoyo** se clasifican igual (actuales o anteriores) y nunca se mezclan con los integrantes, tampoco en los créditos de un álbum. En un grupo separado todo el apoyo es anterior.
- Orden dentro de cada bloque: fundadores primero, luego por año del primer período (sin año al final) y por nombre.
- Los instrumentos de una persona se agrupan por el conjunto de períodos en que los tocó: quien sumó teclados en su última etapa muestra dos líneas.
- La alineación se renueva cada 30 días junto con la ficha del artista; las otras bandas de cada integrante se completan en segundo plano, con un tope por visita.

## Canciones y versiones

- Una Canción es un único registro de valoración/comentarios, sin importar en cuántas Ediciones o Álbumes aparezca.
- Un remaster de audio **no** genera una Canción nueva: se puntúa independiente de la calidad del remaster.
- Una re-grabación, un remix o una versión en vivo sí cuentan como una Canción nueva y distinta de la original.
- Las versiones de una canción se agrupan por su Obra, pero cada una conserva su propia valoración, diario, favoritos y comentarios: la agrupación nunca fusiona lo social (ADR 0020). El tipo de versión es el que declara MusicBrainz; sin marca, no se deduce.

## Álbumes y ediciones

- La valoración y los comentarios de un Álbum pertenecen al concepto general del álbum, no a cada Edición (original, japonesa, remaster de aniversario) por separado.
- El listado de canciones (Pistas) sí depende de la Edición concreta que se esté mostrando.
- Todo Álbum se clasifica en exactamente una categoría: de estudio, single/EP, compilado, o en vivo/misceláneo.

## Géneros

- Los géneros son los de la lista oficial de MusicBrainz (taxonomía CC0), con su jerarquía
  ("subgénero de", "fusión de", "influido por"). Nunca se usan los votos ni las etiquetas de
  MusicBrainz por artista o álbum (CC BY-NC-SA).
- Los géneros se agrupan en 30 **familias** curadas, cada una con un solo **eje** (ADR 0097): **sonido** (15, cómo suena la música),
  **escena** (13, la música de un lugar o una cultura) y **otras formas** (2, Religiosa y Palabra y escena). Si algo se hace en todo el
  mundo y sigue siendo lo mismo es un sonido (reggae); si nombra la música de un lugar es una escena (samba).
- Un género puede tener varias familias, también de ejes distintos (k-pop es Pop y K-pop y Corea), o **ninguna**: no hay una familia que
  haga de cajón. Sin familia conserva su página y se encuentra por búsqueda.
- La escena es del género, nunca del país del artista. Latina agrupa Latinoamérica y el Caribe hispano; España y Portugal tienen la suya.
- `/genres` lista los géneros **con música**: con al menos un álbum o un artista, propio o de un descendiente. Los demás se encuentran con su buscador,
  marcados como sin música. Ni ahí ni en Explorar un género lleva cifras.
- `/explore` ofrece una escena solo si al menos 5 artistas tienen un género suyo entre sus 3 primeros; su dirección abre siempre.
- En la huella de gusto las escenas van aparte de los sonidos, y un género de escena suma solo a su **primer** sonido (un disco de k-pop cuenta
  en Pop y en K-pop y Corea, no en sus cuatro sonidos).
- Los **descriptores** (Instrumental, Navideña, Orquestal, Banda sonora) no son estilos: nunca
  cuentan como géneros de un álbum. Los géneros **ocultos** no se muestran ni cuentan.
- Los géneros de artistas y álbumes son **semillas** de Wikidata (P136), a las que se llega solo
  por la relación `wikidata` que declara MusicBrainz. Un álbum sin géneros con puntaje positivo (ni semillas ni
  votos) **hereda** los 3 primeros géneros de estilo de su artista principal, marcados como heredados.
- Las semillas se guardan separadas de los votos de la comunidad: actualizar unas nunca modifica
  los otros.
- **Votos de género del álbum** (cambio `add-genre-votes`, ADR 0025): una persona que **interactuó** con el álbum
  (valoración, entrada de diario o colección), con la cuenta activa y sin suspensión social vigente, vota cada género
  +1 / −1 y propone uno de la taxonomía votándolo +1. Solo estilos visibles (no descriptores ni ocultos), a lo sumo
  8 géneros por persona y álbum; no se vota artista ni canción. **Puntaje** = 1 si es semilla propia + votos de
  cuentas no desactivadas; los géneros del álbum son los de puntaje > 0, el de mayor puntaje es el **principal** y los
  que llegan a la mitad de su puntaje (mínimo 1) los **secundarios**. Sin ningún género con puntaje positivo, el álbum
  hereda del artista. Un voto **sobrevive** a que la persona quite su valoración, entrada o colección (la interacción
  solo se exige al votar). El voto individual es privado y no genera actividad; las cifras de votos son públicas solo
  con al menos 5 votantes distintos.
- Las páginas de artista, álbum y canción muestran sus géneros como chips enlazados a la página del género; los
  heredados se distinguen de los propios y los descriptores van aparte (ver `05-features/genres.md`).
- "Géneros que me mueven" (≤5) acepta cualquier género de estilo de la taxonomía, validado contra la tabla `genre`;
  un género retirado u oculto se ignora al mostrar sin tocar lo guardado (ADR 0024).
- Ver ADR 0023 y `03-data/sql-model.md` (sección "Géneros").

## Créditos de artista

- Un Crédito pertenece a exactamente un objetivo: un Álbum o una Canción, nunca ambos ni ninguno.
- Un mismo Artista no puede tener más de un Crédito sobre el mismo objetivo.
- El orden de aparición de los Créditos (quién va primero) determina cómo se muestra la atribución ("Mark Ronson feat. Bruno Mars", "Queen & David Bowie").

## Valoraciones

- Un Usuario puede valorar exactamente un objetivo por Valoración: un Artista, un Álbum, o una Canción.
- Un Usuario solo puede tener una Valoración vigente por objetivo — una nueva valoración reemplaza a la anterior.
- Las estrellas van de 0.5 a 5, en pasos de 0.5.
- La "Valoración detallada" (1 a 100) es un **refinamiento opcional de las estrellas**, no una segunda nota: puede omitirse siempre y, si existe, debe caer dentro de la banda que corresponde a las estrellas. Las bandas son más angostas cuanto más alta es la nota, porque arriba cada punto pesa más (ADR 0081): 0.5★ → 1-20, 1★ → 21-35, 1.5★ → 36-50, 2★ → 51-60, 2.5★ → 61-70, 3★ → 71-80, 3.5★ → 81-85, 4★ → 86-90, 4.5★ → 91-95, 5★ → 96-100. Nunca pueden contradecirse entre sí.
- Se puede puntuar en cualquier orden: con solo el puntaje detallado, las estrellas se **derivan** de la banda que contiene el puntaje (86 → 4★, 92 → 4.5★). Las estrellas siempre se guardan, aunque la persona haya escrito primero el número.
- Una Valoración puede editarse; al editarla, ambas escalas se re-validan juntas.
- Borrar una Valoración es un borrado físico (`DELETE` real) — no hay historial ni recuperación. Ver ADR 0009.

## Comentarios

- Un Comentario pertenece a exactamente un objetivo: un Artista, un Álbum, o una Canción.
- A diferencia de la Valoración, un mismo Usuario puede dejar más de un Comentario sobre el mismo objetivo.
- Borrar un Comentario es un borrado físico (`DELETE` real) — no hay historial ni recuperación. Ver ADR 0009.

## Autenticación e identidades

- Un Usuario puede autenticarse con contraseña local o mediante una o más identidades externas.
- Las identidades externas se identifican por proveedor e identificador estable del proveedor; para
  OIDC, este identificador corresponde al `sub` asociado a un issuer concreto.
- El email compartido no vincula cuentas automáticamente.
- Toda autenticación local o externa termina en una sesión server-side común. Ratings y comentarios
  no distinguen el método de inicio de sesión.
- La vinculación de una identidad externa con un Usuario existente es una operación explícita y
  requiere una sesión autenticada y un flujo OAuth/OIDC válido.
- Las mutaciones de usuario resuelven el Usuario desde la sesión; nunca aceptan `user_id` desde el
  cliente.
- El destino tras autenticarse nunca es una URL que aporte el cliente: solo cambian el destino las
  intenciones cerradas de `BuildIntent` (Lámina, discografía, año y comentar; ADR 0052, 0054, 0055 y
  0076), con la ruta armada en el servidor. La de comentar vuelve a la página del artista, álbum o
  canción con el formulario de comentario abierto.
- Los secretos OAuth solo viven en el servidor y no se persisten tokens del proveedor si no son
  necesarios para consumir su API.

## Roles, moderación y suspensión social

- Los roles de plataforma son acumulables: `moderator`, `admin` y `editorial_curator`. La ausencia
  de roles representa al usuario común.
- La autorización se aplica en backend mediante permisos derivados del rol; ocultar controles en la
  interfaz no constituye una protección.
- Un moderador puede ocultar/restaurar contenido social y aplicar una restricción temporal
  `social_activity`, pero no administrar credenciales, identidades, email, username, roles ni cuentas.
- Un curador editorial (`editorial_curator`, permiso `editorial.author`) crea, edita y propone listas
  editoriales en borrador; no puede publicarlas ni retirarlas. Publicar y retirar requiere
  `editorial.publish` (administrador). La autoría de la persona no reemplaza la identidad pública
  `@exploracion`.
- Una suspensión social bloquea nuevas acciones públicas o sociales, pero conserva login, lectura,
  perfil propio, diario privado y colección.
- Una suspensión social no borra ni oculta automáticamente el contenido anterior. Ocultar contenido
  existente requiere una acción de moderación separada y auditable.

## Datos y licencias

- El catálogo se completa bajo demanda (patrón de cacheo): no se precarga el catálogo musical completo desde el día uno.
- Las carátulas se muestran siempre en baja resolución, con fines de identificación del contenido, no como elemento decorativo a resolución completa — ver `03-data/data-licensing.md` para el detalle legal.

## Premios

- Los premios se curan a mano en `data/awards/` y se cargan con un script; la base no es su fuente de verdad (ADR 0032).
- Una categoría con cobertura "solo ganador" no tiene nominados no ganadores, y la interfaz lo declara en vez de mostrar
  una lista parcial como si fuera completa.
- Toda categoría de una ceremonia cerrada tiene al menos un ganador; puede tener más de uno (empates).
- Una categoría con cobertura "completa" tiene al menos tres nominados: menos es casi siempre una carga a medias, y la
  validación lo rechaza.
- Las categorías tienen un **nivel** que fija el orden de presentación: campo general (las grandes, Productor y
  Compositor del año), por álbum ("Mejor álbum de …") y por género (interpretaciones, canciones y grabaciones). El nivel
  por género se agrupa por **campo** (pop, dance y electrónica, rock y alternativa, R&B, rap, country) y exige declararlo.
- Productor y Compositor del año premian a una persona: su sujeto es el artista del catálogo y la nominación enlaza a
  su perfil.
- No se cubren todas las categorías del premio: solo las transversales, los álbumes de los campos principales y las
  interpretaciones, canciones y grabaciones de pop, dance/electrónica, rock/metal/alternativa, R&B, rap y country. Quedan
  fuera las técnicas, las de otros formatos y las de nicho (criterio en `05-features/awards.md`).
- El sujeto de una nominación coincide con el tipo que premia su categoría (álbum, grabación o artista). Una nominación
  sin sujeto identificado se publica igual, como texto.
- La carga nunca consulta MusicBrainz: la identificación (MBID) se hace antes, con un script que deja los casos
  ambiguos para el curador en vez de elegir.
- El nombre del premio se usa solo para describir: sin logos, imágenes de trofeos ni nada que sugiera afiliación.
- Un **salón de la fama** incorpora una clase por año, no entrega ganadores entre nominados (ADR 0044): sus clases no tienen número de
  edición, su fecha puede ser del año anterior al de la clase y solo se cargan clases cerradas (con la gala ya celebrada o, si no
  hubo, el anuncio ya hecho).
- Una incorporación a un salón de la fama no es un premio ganado: no cuenta en las tarjetas de premios, los ganadores recientes, los
  más premiados ni el orden del catálogo.

## Internacionalización

- Los datos del catálogo musical (nombres de artistas, títulos de álbumes, títulos de canciones, biografías) **no se traducen**. Se muestran tal cual llegan de MusicBrainz, independientemente del idioma activo de la interfaz.
- Los **nombres de los géneros** son datos del catálogo con una etiqueta por idioma que ya existe en
  la fuente, no una traducción automática: en español, la etiqueta de Wikidata del género (o una
  corrección editorial versionada cuando Wikidata enlaza otro concepto); si no hay, el nombre de
  MusicBrainz. En inglés, el nombre de MusicBrainz. Mismo criterio que los textos por idioma del
  perfil de artista (ADR 0021). Los nombres de las **familias** son vocabulario propio de la
  interfaz y sí se traducen.
- Los **nombres de las categorías de premios** se traducen (es/en) porque en español se conocen por su nombre
  traducido ("Álbum del año"); son datos curados con su nombre en cada idioma, no una traducción automática. Los
  títulos y artistas nominados no se traducen (ADR 0032).
- Las **reseñas y los comentarios** conviven en cualquier idioma: el idioma no oculta, filtra ni reordena nada, y no se traducen. Cada texto guarda el
  suyo, detectado en el servidor propio, o ninguno si es corto o dudoso; nunca se supone a partir de la interfaz, la cuenta o el país. Quien escribe
  una reseña puede elegirlo, y su elección se conserva al editar. La interfaz marca el texto con su idioma y lo nombra solo si difiere del suyo
  (ADR 0103).
- La internacionalización (i18n) aplica únicamente al _chrome_ de la interfaz: etiquetas de UI, botones, mensajes de error, estados de carga, y demás texto no proveniente del dominio musical.
- Ver `02-architecture/i18n.md` para la arquitectura completa del sistema de idiomas.

## Presencia y actividad social (Fase 5)

- Registrar una escucha no obliga a valorar, comentar ni compartir. La escucha usa reacción
  emocional (`liked`/`loved`/`obsessed`/`neutral`/`disliked`), nunca estrellas; ninguna entrada
  del diario crea, modifica ni propone la valoración vigente del objetivo.
- El día y el mes calendario de una escucha se cuentan en la **zona horaria del usuario**: el
  encabezado de mes del diario, su filtro de fecha y la lista de meses disponibles usan la misma
  zona, así que una escucha nunca aparece bajo un mes y se filtra en otro. Sin zona conocida, UTC.
  El diario sigue sin mostrar conteos por mes, totales ni rachas.
- Un Favorito es una marca independiente: marcarlo o quitarlo no crea ni modifica escuchas,
  valoraciones ni comentarios del mismo objetivo. Un usuario tiene a lo sumo un favorito por
  objetivo (toggle idempotente).
- Una Lista es de un solo tipo de entidad (solo artistas, solo álbumes o solo canciones) y su
  `entityType` no es modificable después de crearla. Un mismo objetivo aparece a lo sumo una
  vez por lista.
- Una Lista declara **un tema** de un vocabulario cerrado (cambio `add-list-themes-phase1`): obligatorio al crearla,
  se puede cambiar pero no quitar; las listas anteriores al cambio quedan sin tema hasta que su dueño elija uno (nunca se
  deduce del título). Caminos y recorridos nacen con "Por dónde empezar"; Top N y tier list, con "Ranking personal".
- Una Lista puede declarar **de qué trata**: un artista **o** un género, a lo sumo uno, independiente de su contenido.
- Escucha, favorito y lista tienen audiencia propia (`private`/`followers`/`public`),
  independiente entre sí; el usuario puede cambiar la audiencia después de publicar.
- Valoraciones y comentarios **no** tienen audiencia propia. Una valoración la ven el dueño y sus
  seguidores aceptados, salvo las destacadas, las compartidas (marca del dueño, ADR 0050) y la que
  acompaña a una reseña (sus estrellas). Un comentario es público, salvo oculto por moderación.
- Junto a un comentario sobre un álbum o una canción se muestra la valoración de su autor sobre ese mismo
  objeto solo si ya es pública (acompaña una reseña visible suya, o está destacada o compartida y su perfil
  es público). Es igual para cualquier visitante: nunca muestra una valoración visible solo para seguidores.
- Un perfil privado no revela contenido no autorizado: las superficies ajenas devuelven lista
  vacía (o `404` en el detalle) sin indicar si el usuario tiene contenido.

## Conciertos asistidos (`add-my-concerts`, ADR 0056)

- Un concierto registrado es un recuerdo de la persona, no un concierto verificado: nadie valida que existió y la
  interfaz no muestra cifras de comunidad sobre ellos.
- El artista (del catálogo) y la fecha con al menos el año son obligatorios. La fecha es parcial (`YYYY`, `YYYY-MM` o
  `YYYY-MM-DD`), real, desde 1900 y no futura (el "hoy" es el de la zona horaria más adelantada). El formato vive como
  `CHECK`; "no futura", en el servicio.
- País como código ISO; ciudad, recinto y gira hasta 100 caracteres; nota hasta 140. Un texto vacío equivale a no
  indicarlo.
- El enlace opcional solo puede ser un setlist de setlist.fm (`https://(www.)setlist.fm/setlist/…`). Se guarda tal
  como lo pegó la persona; nunca se consulta setlist.fm.
- No hay unicidad: el mismo artista puede tener varios registros, aun el mismo día.
- Audiencia por registro (`private` / `followers` / `public`), con la audiencia por defecto del usuario al crear y
  `followers` si no la tiene; entra en "Aplicar a lo existente" sin tocar su fecha de actualización.
- Lectura ajena con la misma matriz que la colección física (bloqueo, perfil privado, seguimiento y audiencia). Sin
  permiso, una lista vacía que no revela si hay registros.
- La cifra "Lo viste N veces" del panel del artista cuenta todos los registros propios, con cualquier audiencia; solo la
  ve su dueño.
- Se exportan con los datos de la cuenta y se borran en cascada al eliminarla; también si se borra el artista del
  catálogo.

## Conciertos compartidos (`add-shared-concerts-phase1`, ADR 0057)

- Un concierto compartido es el hecho; el recuerdo personal se enlaza de forma opcional, a lo sumo una vez por persona y
  concierto. Borrar el concierto no borra recuerdos.
- Tiene fecha exacta. Solo se muestran los confirmados y no cancelados; los de MusicBrainz nacen confirmados.
- De MusicBrainz solo se importan `Concert` y `Festival` con fecha completa, bajo demanda al abrir la pestaña del
  artista, hasta 1.000 por artista y con refresco cada 30 días. No se crean artistas desde el cartel.
- "Estuve ahí" solo en conciertos pasados. Copia los datos una vez; después el recuerdo es de la persona. Si ya había un
  recuerdo del mismo artista y la misma fecha exacta, se enlaza en vez de duplicar. Quitarlo borra el recuerdo solo si lo
  creó la acción y nunca se editó.
- La cifra de personas cuenta cuentas activas con cualquier audiencia y no da el número exacto por debajo de 5. La lista
  muestra solo los recuerdos que el visitante puede ver (audiencia, perfil privado, seguimiento, bloqueo).

## Conciertos de la comunidad (`add-shared-concerts-phase2`, ADR 0058)

- Crear un concierto pide sesión, cuenta activa con email verificado, al menos 7 días de antigüedad y sin suspensión
  social; hasta 5 por persona en 24 horas. Un artista principal del catálogo y hasta 10 más (principales o teloneros),
  fecha exacta (desde 1900, no futura), recinto, ciudad y país obligatorios; nombre opcional ("<artista> en <recinto>").
- Plausibilidad: el año no puede ser anterior a la formación o nacimiento de un artista principal ni, si terminó,
  posterior a su separación o muerte. Sin datos de actividad no se restringe.
- Duplicado exacto: mismo artista principal, misma fecha y misma ciudad normalizada (sin mayúsculas, tildes ni
  puntuación) que un concierto no oculto. Antes de crear se muestran los del artista a ±1 día para sumarse.
- Nace por confirmar, con quien lo crea como primera asistente (o con su recuerdo enlazado, si lo comparte desde Mis
  conciertos). Se confirma con 3 personas distintas que cuentan (mismos requisitos de cuenta, sin el límite) o con un
  setlist de setlist.fm del mismo artista y año. La confirmación no se deshace al quitar asistencias.
- Por confirmar: solo con sesión, sin cifra ni lista de personas, sin creador, fuera de buscadores, y sin enlace desde
  los perfiles. "Estuve ahí" también vale en él y suma para confirmarlo.
- "Registrado por" solo en uno confirmado, con la cuenta activa y sin bloqueo con quien mira. Sin conteos ni rankings.
- Reportes: motivo `did_not_happen`, `duplicate` o `wrong_data`, uno abierto por persona y concierto. Moderación: ocultar,
  restaurar (a confirmado si alguna vez lo estuvo) y fusionar; cada acción se audita y resuelve los reportes abiertos.
- Fusionar mueve los recuerdos al destino; si la persona ya estaba ahí, el recuerdo del origen queda sin enlace y nunca
  se borra. Si MusicBrainz agrega el mismo concierto (artista principal, fecha y ciudad), el de la comunidad se fusiona
  solo en el importado.

## Sugerencias de enlace, giras y festivales (`add-shared-concerts-phase3`, ADR 0059)

- Mis conciertos sugiere, para cada recuerdo sin enlazar, hasta 3 conciertos visibles con sesión (confirmados o por
  confirmar, no cancelados, pasados) con el artista del recuerdo en el cartel y fecha compatible: con día exacto, ese día,
  el anterior o el siguiente; con mes, ese mes; con año, ese año. Si el recuerdo tiene ciudad, la ciudad normalizada
  coincide; sin ciudad solo se sugiere con día exacto. Si los dos tienen país, coincide. El bloque muestra hasta 20.
- Las sugerencias usan solo los recuerdos de la propia persona; nunca se sugiere a partir de recuerdos ajenos.
- Enlazar no modifica el recuerdo, cuenta como asistencia y no se permite si la persona ya tiene otro recuerdo en ese
  concierto. "No es este" descarta para siempre. Desvincular conserva el recuerdo y lo descarta como sugerencia; la
  confirmación del concierto no cambia.
- Un concierto de MusicBrainz enlaza su gira (primera serie de tipo `Tour`) y, si es un día o un escenario, su festival,
  que se guarda sin cartel con su rango de fechas; un festival existente no se pisa. Un festival sin cartel propio no
  ofrece "Estuve ahí": se dice en cada día. "Estuve ahí" que crea un recuerdo copia el nombre de la gira.
- Un concierto de la comunidad confirmado ofrece, con sesión, un enlace al alta de eventos de MusicBrainz precargado;
  el servidor no escribe en MusicBrainz.

## Notificaciones (Fases 1 a 3, `add-notifications-core`, `add-notification-milestones-and-releases` y `add-notification-digest-and-awards`)

- Toda notificación nace de **un único servicio de emisión**, dentro de la **misma transacción** que la acción que la
  provoca (o, para lanzamientos, de la sincronización del calendario). Nunca se notifica a alguien por su propia acción,
  nunca se emite si hay un bloqueo en cualquier dirección entre actor y destinatario, y no se duplica un aviso por el
  mismo objeto y tipo.
- Tipos y destinatarios de la Fase 1: `comment_reply` (autor del tema respondido), `thread_reply` (autores previos de
  respuestas visibles del hilo, sin el autor de la raíz ni quien responde), `new_follower` (el seguido de un perfil
  público), `follow_request` (el dueño de un perfil privado), `follow_accepted` (quien pidió) y `moderation` (autor o
  dueño del contenido oculto/restaurado, o persona suspendida/revocada).
- **Hitos** (`comment_like_milestone`, `list_save_milestone`): avisan al autor de un comentario o al dueño de una lista
  cuando el objeto llega a una cifra redonda de me gusta o de personas que lo guardaron. No tienen actor y nunca dicen
  quién dio el like o guardó. Escalas: likes `10, 25, 50, 100, 500, 1000, 2500, 5000, 10000` y luego cada `10000`;
  guardados `1, 5, 10, 25, 50, 100, 500, 1000` y luego cada `1000`. Solo se avisa el **hito que cruza** el like o el
  guardado nuevo, una sola vez: un hito ya pasado sin aviso no se avisa con retraso. El hito se escribe con el like o el guardado **nuevo** (un re-like no cuenta),
  el conteo excluye cuentas desactivadas, un unlike **no retira** el aviso y volver a dar like no lo repite.
- **Lanzamientos** (`artist_release`, `artist_release_announced`, `artist_single`): avisan a quien sigue a un artista
  acreditado como **principal** en un disco del calendario de Inicio. Álbum o EP de los últimos **14 días** →
  `artist_release`; álbum o EP con fecha futura → `artist_release_announced` (un sencillo por salir no se anuncia); sencillo de los últimos 14 días →
  `artist_single`. El fan-out es un `INSERT … SELECT` idempotente por persona, disco y tipo. Una reedición o un tipo
  secundario no genera aviso. Los sencillos solo se verifican y vinculan si alguien con `artist_single` activo sigue al
  artista, y **no** entran al calendario ni al riel de Inicio.
- **Premios** (`artist_award_nomination`, `artist_award_win`): avisan a quien sigue a un artista nominado (directamente o
  como artista `primary` del disco o la canción nominados) o a un ganador. La emite la **carga de premios**, no una
  consulta en vivo; solo las ceremonias de competencia de los últimos **30 días** y las clases de Salón de la Fama del
  año en curso, así que cargar la historia no avisa. Un anuncio futuro emite nominaciones, nunca victorias. Los salones
  de la fama solo emiten `artist_award_win`. El aviso apunta a la **ceremonia**, nunca a la nominación (la carga
  reemplaza nominaciones al corregirlas); la lectura recalcula los artistas seguidos, cuántos son y cuántas nominaciones
  o premios suman, y si no queda ninguno la entrada no se muestra. Las dos clases comparten **una sola preferencia**
  (`artist_award`) y una victoria y una nominación de la misma ceremonia se agrupan en una entrada. Un fallo al emitir se
  registra y **no** invalida la carga; el fan-out es idempotente por persona, ceremonia y tipo.
- La notificación **desaparece con su objeto**: borrar la respuesta, el comentario, la lista, el disco, dejar de seguir,
  quitar un seguidor, rechazar o cancelar una solicitud, bloquear (que borra los seguimientos) o eliminar la cuenta. No
  hay limpieza manual.
- En la lectura se excluye a los actores con cuenta desactivada, cualquier bloqueo entre las partes, las respuestas
  ocultas o de raíz oculta, un hito cuyo comentario o lista dejó de ser visible, un lanzamiento de un disco retirado
  de la discografía y un premio cuya ceremonia ya no tiene ningún artista seguido con nominación o victoria visibles.
  Los avisos de moderación son la excepción: se muestran aunque el contenido esté oculto y **nunca
  nombran al moderador**, solo la acción, el objeto y el motivo.
- Se agrupan por hilo las respuestas del mismo tema y por día (en la zona del lector) los nuevos seguidores; los hitos
  se agrupan por objeto y muestran la cifra más alta; los lanzamientos, por disco; los premios, por ceremonia (una
  victoria y una nominación de la misma ceremonia son una sola entrada y se prefiere la victoria). Las solicitudes, las
  aceptaciones y la moderación no se agrupan. El orden es por el evento más reciente.
- **Dos pestañas**: "Para ti" (Fase 1 e hitos) y "Novedades" (lanzamientos y premios). El contador de la campana cuenta
  solo "Para ti"; "Novedades" lleva un **punto sin cifra**. Abrir cada pestaña mueve su propia marca de visto
  (`notifications_seen_at` / `notifications_releases_seen_at`), y una no apaga la otra.
- **Visto no es leído**: el contador cuenta entradas no leídas posteriores a la última apertura de la pestaña, se
  muestra con tope "9+" y vuelve a cero al abrir la campana o la página. Cada entrada sigue sin leer hasta que se abre
  su destino o se marca todas como leídas. El contador es una bandeja de entrada, nunca un logro: sin sonido, avisos
  emergentes, contador en el título de la pestaña ni Web Push en esta fase.
- Preferencias: las diez claves desactivables (`comment_reply`, `thread_reply`, `new_follower`, `follow_accepted`,
  `comment_like_milestone`, `list_save_milestone`, `artist_release`, `artist_release_announced`, `artist_single` y
  `artist_award`) usan el **defecto del tipo** cuando no hay fila. Activados por defecto: los cuatro de la Fase 1,
  `comment_like_milestone`, `artist_release` y `artist_award`. Desactivados por defecto: `list_save_milestone`,
  `artist_release_announced` y `artist_single`. `follow_request` y `moderation` son fijas. `artist_award` gobierna las
  dos clases de premio a la vez. Una preferencia aplica a los avisos posteriores y no borra los existentes.
- **Resumen semanal por email** (`notification_digest_enabled`, opt-in, apagado por defecto): reutiliza la lectura de la
  bandeja y solo incluye entradas **no leídas** de la ventana desde el último envío (o 7 días) hasta ahora, en dos
  secciones de hasta 8 entradas. Exige email **verificado**: activarlo sin verificar responde `409 EMAIL_NOT_VERIFIED`.
  Una semana vacía no se envía ni mueve la marca. El envío programado toma un lock y es idempotente por semana; la marca
  (`notification_digest_sent_at`) se escribe **después** de que el transporte acepta el mensaje, y un fallo de una
  persona no corta el lote ni mueve su marca. La baja en un clic usa un token HMAC sin expiración y solo apaga el
  resumen; un `GET` de la página nunca cambia estado.
- Retención: se borran las notificaciones leídas con más de 90 días y cualquier notificación con más de 180, en el
  propio camino de lectura.

## Popularidad (Explorar)

Cambio `explore-popular-now` (2026-10, ADR 0041). "Popular" se mide en **personas distintas**, no en acciones, y es la misma regla
para los rankings de «Lo que mueve a la comunidad», el orden "Populares" de los listados y la colección "Lo más popular del mes".

- Por cada objetivo (álbum, artista, canción), cada persona aporta la suma de los pesos de los **tipos** de gesto distintos que hizo
  sobre él, **con un tope de 4**. Diez escuchas de una persona valen 1.
- Pesos: favorito **3**; reseña **2**; seguir al artista **2**; escucha del diario, valoración, añadir a una lista y tener en la
  colección **1**; pendiente por escuchar y "en búsqueda" **0,5**.
- Las estrellas no cuentan por su nota: popular no es bien valorado (eso es "Mejor valorados").
- Un artista suma sus gestos directos y los de sus discos, atribuidos al primer artista acreditado del disco.
- Solo cuentan cuentas activas. No cuenta nada marcado como privado (escuchas, favoritos, colección, "en búsqueda", listas privadas)
  ni las reseñas ocultas por moderación. Nunca se muestra quién.
- La cifra "N personas" solo se muestra desde **5**.
- "Ahora" son 30 días; con pocos datos la ventana se agranda a 90 días y luego a "de siempre" (aceptando objetivos con una persona),
  y la interfaz dice qué ventana usó.
- En los rankings de discos de `/explore` (los populares de "ahora" y los mejor valorados) entra **un disco por artista**: el mejor colocado de su primer artista
  principal. "Various Artists" y los discos sin artista principal no se agrupan. El mínimo de 6 se cuenta después de descartar los demás. El orden "Populares", "Lo más
  popular del mes" y los mejor valorados de Inicio no tienen ese límite (ADR 0104).

## Conversación de la semana (`/activity`)

Cambio `redesign-activity-page` (2026-10). Riel "Con más conversación esta semana" de la página Comunidad.

- Entra un álbum con al menos **2 personas distintas** que, en los últimos **7 días**, lo valoraron, lo comentaron (solo
  comentarios raíz: las respuestas no cuentan) o lo reseñaron. Una persona que hace varias cosas cuenta una vez.
- Mismas reglas de visibilidad que "Recientes": perfil público y cuenta activa. No cuenta el contenido oculto por
  moderación, y para cada lector se restan las personas con un bloqueo en cualquier dirección. Si así un álbum queda bajo el
  umbral, no aparece.
- Orden: más personas primero; a igualdad, la actividad más reciente. Tope de **5** álbumes. Si no hay suficientes, el riel
  muestra menos o ninguno: nunca se completa con otros álbumes.
- La cifra "N personas" se muestra solo desde **5**, como en Popularidad.

## Agregados de comunidad del álbum

Cambio `redesign-album-page` (2026-09). La cabecera del álbum muestra agregados de la
comunidad; los umbrales se aplican en el read-model (`album-community-shared.ts`), no en la
interfaz:

- **Media e histograma** de estrellas solo con **5 o más valoraciones**; con menos, solo la
  cantidad.
- **"Lo coleccionan" / "lo buscan"** cuentan **personas distintas** (no copias ni variantes),
  con entradas de cualquier audiencia y sin cuentas desactivadas. Entre 1 y 4 se muestra
  **"menos de 5"**: el total nunca permite identificar a nadie. La colección conserva la
  visibilidad de sus entradas individuales; la wishlist sigue sin superficie propia por
  `username` (sus altas solo llegan al feed de seguidos según la audiencia de cada entrada,
  `expand-feed-coverage`).
- **Pendiente** (want-to-listen) **no** se agrega: no tiene superficie pública.

**Atributos de vinilo solo con vinilo** (`refine-collection-page-phase1`): en la colección física y en la
wishlist, `colored-vinyl`, `picture-disc`, `180g` y `gatefold` solo acompañan al formato `vinyl` (en la
wishlist, también a "cualquier formato"). El servicio rechaza la combinación incoherente con
`VALIDATION_ERROR` y, si una edición cambia solo el formato, quita los atributos que dejan de aplicar. Las
entradas heredadas incoherentes se corrigen al editarlas: el formulario avisa y las guarda sin esos
atributos. La regla vive en `src/services/collection/` (no hay `CHECK` en SQL).

**"Lo conseguí"** (`redesign-collection-views`): la colección y la búsqueda siguen siendo independientes; solo una
acción explícita del dueño en "En tu búsqueda" pasa una variante a la colección: crea una copia con el formato (si la
variante buscaba "cualquier formato", el que el dueño elige en ese momento), los atributos que aplican a ese formato y
la nota, con la audiencia por defecto de la colección, y luego quita la variante. Si quitar la variante falla, se borra
la copia recién creada. "Deshacer" quita la copia y vuelve a crear la variante.
- **Favorita de la comunidad** por pista: hasta 3 pistas del álbum con al menos 5 reacciones
  `loved`/`obsessed` en entradas de diario públicas. La tracklist no muestra medias de
  estrellas por pista (Modelo C: en una canción, lo primario es la reacción).
- **Listas**: listas públicas y visibles que contienen el álbum, con los mismos filtros que
  "Mostrar en listas".

## Agregados de comunidad del artista

Cambio `redesign-artist-page` (2026-09). La cabecera del artista muestra tres agregados, con
el mismo umbral que el álbum, aplicado en el read-model (`artist-community.ts`):

- **Oyentes**: personas distintas con al menos una escucha del artista o de un disco de su
  discografía propia (las apariciones en discos ajenos no suman).
- **Seguidores** y **favoritos**: personas distintas que siguen al artista o lo tienen como
  favorito. **Se levanta la restricción anterior de no mostrar el conteo de seguidores**
  (`artist-following`, "en esta fase"): la cifra aparece solo en el bloque de comunidad, nunca
  en el control de seguir.
- **Listas**: listas públicas y visibles que contienen al artista.
- Los tres conteos de personas incluyen cualquier audiencia, excluyen cuentas desactivadas y
  muestran **"menos de 5"** entre 1 y 4. No hay promedio de estrellas del artista (su opinión
  es una nota, no una valoración), ni conteo de Pendiente, ni **ningún agregado de
  recorridos** entre usuarios.

## Compartir (`add-share-foundation`, ADR 0049)

- Lo que se comparte (imagen y metadatos del enlace) se calcula **siempre como visitante anónimo**, aunque quien
  comparta sea el dueño o un seguidor: compartir nunca muestra más de lo que ve un anónimo. La única excepción es la
  imagen privada que el dueño descarga de su valoración o escucha: no se anuncia ni entra a una caché compartida.
- Compartir nunca interrumpe: se ofrece en un aviso descartable, nunca en un modal, y solo al publicar una reseña, al pasar una
  lista a pública o al completar un Camino público. Valorar o registrar una escucha no ofrece nada.
- Una Lámina Top N es un ranking armado a mano de álbumes o canciones: Top 5, Top 10 o Grilla 3×3, con un solo tipo de ítem, sin
  repetidos y con el tope de su formato. Bajar a un formato con menos lugares quita los últimos, con aviso previo.
- Las notas de una Lámina nacen apagadas. Encenderlas es la decisión del dueño de mostrar su nota vigente de cada ítem, con su puntaje,
  a quien pueda ver la Lámina. Apagadas, no salen ni en la página ni en la imagen.
- Una Lámina puede juntar hasta 10 carátulas (ADR 0051); lo que compone el sistema, hasta 4.
- Una Lámina se puede llenar desde las valoraciones, los favoritos o una lista propia. La fuente copia los ítems una sola vez: la
  Lámina no cambia si la fuente cambia. Creada así, nace privada aunque la audiencia por defecto sea otra, y sus notas siguen apagadas.
- "Arma la tuya" hereda de una Lámina ajena su formato y su tipo, y ofrece su título como sugerencia; nunca sus ítems ni sus notas. Si
  la persona no la puede ver, no hereda nada. Quien se registra por ese camino va a armarla y su bienvenida queda pendiente.
- "Tu año en discos" es una Lámina derivada del diario: los discos de las escuchas de una persona en un año, mes por mes, y sus cifras (escuchas,
  discos, discos nuevos y artistas descubiertos según el diario). Nunca muestra el texto de una escucha, su reacción ni una nota. Existe desde la
  primera escucha del año; el año en curso es "hasta ahora". Lo ve su dueño; la marca de ese año lo abre a quien pueda ver el perfil, sin cambiar la
  audiencia de ninguna escucha, y se puede quitar. Los meses se cuentan en la zona del dueño: la suya al mirarlo, la guardada en la marca para cualquier
  otra persona.
- El Top 5 del año sale de los discos escuchados ese año: sin elección, los mejor valorados por el dueño (a igual nota, los más escuchados; si faltan, los
  más escuchados sin nota). El dueño lo puede elegir y ordenar; lo elegido que deja de valer (sin escuchas ese año u oculto) sale y se completa con el
  prellenado. Las notas solo ordenan: nunca se muestran a otros.
- Un disco oculto del año desaparece para los demás del calendario, del Top 5, de la imagen y de las cifras (sus escuchas no cuentan). Solo su dueño lo ve,
  aparte, y lo puede volver a mostrar. Ocultar no toca el diario.
- Del 1 de diciembre al 15 de enero, en la zona de la persona, Inicio y el diario invitan a su año que cierra (el en curso en diciembre, el anterior en
  enero) a quien tiene escuchas visibles ese año y todavía no lo compartió; la tarjeta se descarta por año. Además llega un aviso en "Novedades", una sola
  vez por persona y año, a toda cuenta activa con escuchas ese año y la preferencia `year_in_discs` activa (lo está por defecto).
- "Arma la tuya" en el año de otra persona lleva al año propio de ese mismo año, también después de registrarse (intención `anio`, ADR 0055). El dueño
  que abre un año pasado sin escuchas ve un estado vacío que lleva al diario; para cualquier otra persona sigue sin existir.
- Una discografía es una Lámina derivada: los discos de la sección principal de un artista que una persona valoró, desde 3. La ven el dueño y
  sus seguidores. La marca por artista la abre a quien pueda ver el perfil, se mantiene al día con las notas nuevas, es reversible y no vuelve
  públicas esas valoraciones en otro lugar. Su progreso es discreto: nunca "X de Y" (`product_philosophy.md` §6.4.1).
- La vista Por canción de una discografía se ofrece desde 10 canciones valoradas en al menos 2 discos; una pista sin valorar es una celda vacía,
  nunca un 0. Qué secciones suma (En vivo, Recopilatorios) y qué vista se comparte lo decide el dueño, por artista. La Lámina de un álbum existe
  desde 3 canciones valoradas y la abre la misma marca que la discografía.
- La discografía propia existe siempre para su dueño, también sin valoraciones, para valorar lo que falta disco por disco o canción por canción.
  Cada valoración se guarda como cualquier otra; la discografía no tiene un envío aparte.
- Una tier list reparte discos en siete niveles fijos, S a F, que son los tramos de la escala de la casa: el color de cada nivel no cambia
  aunque su etiqueta (de 1 a 12 caracteres) sí. Lo que no se ubica queda en la bandeja "Sin escuchar / sin valorar", que solo ve su dueño: no
  sale en la página ni en la imagen. Hasta 50 discos, contando la bandeja.
- Una tier list tiene un solo tipo: discos, canciones, artistas, músicos de un instrumento o personalizada (add-tier-list-kinds). Los discos, las
  canciones y los artistas, vengan de donde vengan o agregados a mano, caen en el nivel de la nota vigente de su dueño, y sin nota en la bandeja; el
  servidor lee esa nota. Puede nacer de la discografía de un artista (discos), de las canciones de un disco, de tus valoraciones con filtros o de una
  lista propia; la de artistas, de los integrantes de una banda, de los artistas que sigues (hasta 50, los últimos primero) o vacía.
- Un músico es un artista visto por un instrumento (guitarra, bajo, batería, teclados o voz, como en los torneos de músicos): solo entra una persona,
  nunca una banda. Los músicos no tienen nota y van todos a la bandeja; nacen de quienes tocan ese instrumento en una banda, de los más conocidos del
  instrumento o vacía, y muestran sus bandas. En una tier list de artistas o de músicos cada uno se ve con la carátula de su disco representativo, no
  con su foto (la foto exige el crédito de su autor por cada una).
- Una tier list personalizada nace vacía y lleva elementos propios: un nombre (1 a 80 caracteres), un texto opcional para la imagen (1 a 40; vacío,
  la imagen usa el nombre) y una imagen subida opcional (una miniatura cuadrada de 256 px, sin metadatos). Cada elemento es de una sola tier list: quitarlo
  lo borra, con su imagen; reemplazar o quitar la imagen borra la anterior. No tienen nota y caen en la bandeja. Cualquier persona con sesión puede
  reportar un elemento de una tier list que no es privada ni está oculta (nunca uno propio); la moderación puede ocultar el elemento entero (deja de verse
  en la página y en la imagen; su dueño lo sigue viendo, marcado) o solo su imagen (queda como ficha de texto). Cambiar la imagen o el texto no levanta
  una ocultación. El tope de 50 lo impone también la base.
- Una tier list puede nacer de la discografía de un artista: cada disco de la sección principal cae en el nivel de la nota del dueño y los sin
  valorar, en la bandeja.
- "Arma la tuya" desde la tier list de otra persona toma lo que su página muestra en niveles, en su orden, y lo ubica por la nota de quien la arma;
  nunca hereda su bandeja, sus notas ni su audiencia. Copiar sus etiquetas es una elección, apagada por defecto, y lo copiado pasa a ser propio. Si
  esa tier list no se puede ver, es propia o no es una tier list, no presta nada. Una de músicos solo presta a una del mismo instrumento; una
  personalizada copia los nombres y los textos de sus elementos visibles, sin imágenes, como elementos nuevos de quien la arma, todos en la bandeja. Es una foto: nace privada, nunca escribe valoraciones al mover un disco y no se mueve si después cambia una nota (D8).
  Sus notas nacen apagadas, como las del Top N. Entra al feed con al menos un disco en un nivel.
- El año de escucha de una fuente exige una escucha del mismo objetivo en ese año, contado en la zona horaria de la persona: una
  escucha de una canción no cuenta para su álbum.
- Solo el catálogo usa una caché inmutable. Lo que es de una persona lleva caché corta, porque su dueño o moderación pueden cerrarlo.
- Nada se vuelve público por compartirlo sin un gesto explícito. **Hacer pública y compartir** abre solo esa valoración
  (con una marca) o esa escucha (con `audience = 'public'`). Con el perfil privado no se ofrece: nadie sin cuenta podría
  abrir el enlace. Una cuenta con suspensión social no puede hacerlo.
- Una valoración compartida muestra su puntaje detallado, como una destacada. La marca sigue al editar la valoración, con
  la nota vigente, y se borra con ella. No cambia feed, huella ni afinidad.
- La página de relación (`/users/<u>/album/<id>` y `/song/<id>`) muestra cada dato según quién mira, y responde `404` si no
  hay nada visible. Las valoraciones y escuchas de artistas no se comparten: no tienen página de relación.
- Un objeto que un anónimo no puede ver (inexistente, oculto por moderación, de una cuenta desactivada) se comparte
  con la imagen genérica de la marca, sin nombrarlo. Un perfil privado comparte solo su identidad pública (foto o
  monograma, nombre, usuario y contadores), sin la bio ni la Tarjeta de Identidad.
- Las cifras de la comunidad en una imagen siguen los mismos umbrales que la página: la media de estrellas de un
  álbum solo con 5 o más valoraciones.
- Una valoración que solo tiene estrellas se muestra como estrellas: nunca se deriva un número 1–100 para mostrarlo.
- Una imagen puede juntar hasta 4 carátulas de 250 px como máximo, sin ampliarlas, con la línea de créditos; una
  carátula retirada a pedido no aparece en ninguna imagen. La foto de un artista solo con su crédito de Commons.
- La medición de lo compartido (`share_event`) guarda qué, por qué canal y en qué formato; nunca quién comparte ni
  quién visita. Al eliminar una cuenta se borran los eventos de su perfil, su colección, su huella y sus reseñas,
  comentarios, listas, Caminos, valoraciones y escuchas.
- Lo que escribió una persona se comparte con su firma, no la de quien comparte. La imagen de una reseña muestra sus
  estrellas y nunca el puntaje detallado, que solo ve su autor.
- Un comentario raíz tiene dirección propia (`/comment/<id>`); una respuesta lleva a su raíz. La dirección responde
  `404` si está oculto, es de una cuenta desactivada o quien mira y el autor se bloquearon.
- De una lista o un Camino solo se comparte lo público. La imagen de un Camino no muestra el progreso del dueño: sale
  de sus escuchas, que tienen audiencia propia. La de una colección solo cuenta las entradas públicas, y la de una
  huella, lo que un anónimo puede ver.
- Una lista o un Camino ocultos por moderación solo los ve su dueño, también con la dirección directa.

## Reportes de datos del catálogo

- Un reporte se resuelve primero en la fuente (ADR 0064). A mano solo se cambian los discos cargados a mano y las
  correcciones locales (secciones siguientes).
- Reportan personas con sesión, email confirmado y sin suspensión social, hasta **10 en 24 horas**. No hay dos reportes
  abiertos iguales (persona, tipo, ficha, campo y nombre propuesto normalizado).
- Los **géneros no se reportan**: se corrigen con sus votos.
- El enlace de fuente es `http`/`https`; el servidor lo guarda y no lo visita.
- Estados: pendiente y en espera (abiertos); resuelto, rechazado (con nota) y duplicado (cerrados, no se reabren).
- Curar exige `catalog.curate` (solo `admin`) y todo queda registrado. Actualizar desde la fuente no cierra el reporte.
- La actualización forzada **reemplaza** pistas y créditos, y nunca borra álbumes ni grabaciones: valoraciones, diario,
  listas y comentarios se conservan aunque una canción salga de un disco. Una entidad fusionada en la fuente no se toca.
- Quien reportó recibe un aviso al cerrarse (no al quedar en espera ni si lo cerró ella misma), sin nombrar a quien lo
  cerró. Los reportes salen en la descarga de datos y se borran al eliminar la cuenta.

## Discos cargados a mano

- Solo `catalog.curate` agrega discos que no están en MusicBrainz (ADR 0066), a artistas del catálogo que vienen de allí.
- Exigen fuente (un enlace que la ficha muestra) y al menos una canción. Sin carátula, sin créditos de personal y sin
  ediciones adicionales. Del enlace solo se copian hechos (título, fecha, canciones), nunca imágenes.
- Las sincronizaciones no los modifican, ocultan ni borran, y la aplicación no consulta la fuente por ellos.
- Editar conserva las canciones que mantienen su título. Borrar solo es posible sin contenido de personas (ni en el
  disco ni en sus canciones); si lo hay, se ocultan.
- Vincular con MusicBrainz lo confirma siempre quien cura, exige que sea del mismo artista y conserva la ficha manual y lo
  de las personas. Otra ficha del mismo disco desaparece solo si no tiene contenido; si lo tiene, no se unen.
- Un "Falta un disco" puede cerrarse como agregado a mano; el aviso lleva al disco.

## Correcciones locales del catálogo

- Con `catalog.curate` se corrigen, en fichas que vienen de MusicBrainz (ADR 0072): nombre, país, lugares y fechas de un
  artista; título, tipo y fecha de un disco; título y duración de una canción. No en discos cargados a mano, fichas sin
  identificador ni "Various Artists". Listas de canciones, créditos y el tipo de artista no se corrigen aquí.
- Toda corrección exige un enlace de fuente; la nota interna es opcional. El nombre, el título y el tipo no pueden quedar
  vacíos; los demás datos sí, para quitar uno erróneo.
- Un dato corregido no lo pisa ninguna sincronización ni la actualización forzada. Lo que la fuente intenta escribir
  queda guardado como lo último que dice, con su fecha. Hay una sola corrección vigente por ficha y dato.
- Nada cambia solo: si la fuente dice otra cosa o ya coincide, quien cura decide. **Mantener** da por visto lo nuevo;
  **quitar** devuelve el dato a lo último visto en la fuente.
- La ficha dice qué datos corrigió el equipo y enlaza la fuente de cada uno; no dice quién, ni la nota, ni el valor
  anterior. Las correcciones no se envían a MusicBrainz.
- Aplicar una corrección desde un reporte "Dato equivocado" o "Dato que falta" sobre ese dato lo cierra como corregido
  aquí (`corrected_here`, solo desde la corrección) y avisa a quien reportó. Cada acción queda registrada.

## Sugerencias de foto de artista

- Quien puede reportar datos puede sugerir la foto de un artista de MusicBrainz (no "Various Artists" ni uno con la
  foto retirada a pedido) pegando el enlace de un archivo de Wikimedia Commons y confirmando que lo muestra (ADR 0070).
  El servidor no visita el enlace.
- Solo se acepta un archivo con licencia libre de la lista permitida, JPEG, PNG o WebP y de al menos 250 px por lado. Se
  verifica al ver la vista previa, al enviar y al publicar. 30 vistas previas y 30 envíos por persona y hora; las
  sugerencias cuentan en el tope diario de reportes.
- Es un reporte de datos: no se repite abierta la misma foto del mismo artista. Se cierra publicándola
  (`photo_applied`, solo desde la publicación), rechazándola, como ya disponible o duplicada; nunca como corregida.
- La foto publicada manda sobre la de Wikidata y la actualización de 30 días solo comprueba que su archivo siga
  existiendo y libre; si no, la quita y vuelve a regir Wikidata. Quien cura puede volver a la automática.
- El retiro a pedido quita también una foto elegida y, mientras dure, no se aceptan ni publican sugerencias.

## Videos de concierto y «Dónde verlo» (ADR 0080)

- Un disco es un video de concierto solo con `has_video = true` y tipo secundario `Live`; `NULL` es desconocido y no ofrece enlaces.
- Un enlace solo se guarda si su dominio es de un proveedor de la lista cerrada (o del sitio oficial del artista) y la URL es https de hasta 500 caracteres.
- Un mismo enlace no se repite en un disco; uno de MusicBrainz que quien cura quita se oculta, uno propio se borra.
- Los clics salientes se cuentan por enlace y día, sin datos personales ni `HEAD` ni bots declarados.
- Sugerir un enlace exige sesión y email confirmado, cuenta en el tope diario de reportes y es un solo reporte abierto por URL; solo `catalog.curate` lo publica o rechaza (`not_an_official_source`).

## Duelos (`add-tournaments-phase1`, ADR 0082)

- Un duelo enfrenta dos entidades distintas del mismo tipo (artista, disco o canción). El par se guarda en forma canónica y es único
  (`uq_duel_pair`): abrir uno que ya existe, en cualquier orden, lleva al existente.
- Abrir un duelo y votar exigen sesión y no tener la actividad social suspendida; topes por cuenta: 30 duelos nuevos por día, 300
  votos por hora, 30 comentarios de duelo por hora.
- Un voto por cuenta y duelo (PK): votar el otro lado lo cambia, retirarlo lo borra. Votar nunca escribe una valoración.
- El reparto (votos y porcentaje por lado) solo se devuelve a quien votó en ese duelo; los demás ven el total. Con 0 votos, 50/50.
- Los comentarios de un duelo no tienen tema. Junto a un comentario se muestra por quién votó su autor si sigue con ese voto.
- Los comentarios de un duelo viven en su página: no entran en el feed, la actividad de la comunidad ni «Última vez» de Inicio.
- Al borrar una cuenta se van sus votos y sus comentarios; el duelo queda, sin creador. Un duelo con comentarios impide borrar su
  entidad del catálogo (`RESTRICT`), igual que un comentario directo.

## Cuadros (`add-tournaments-phase1`, tramo B; torneos en `add-tournaments-phase2`, sección siguiente)

- Un cuadro es una Lámina de autor de eliminación directa entre artistas, discos o canciones, nunca mezclados. Tamaños: 4, 8, 16, 32 o
  64 (`chk_user_list_lamina_format`). Con menos participantes que el tamaño pedido queda en la mayor potencia de 2 que cabe; con menos
  de 4 no se crea. Si sobran, entran los que el dueño valoró mejor; la siembra inicial sigue esa nota (sin nota, el orden de origen).
- Siembra estándar: el 1 solo puede cruzarse con el 2 en la final. Cambiar la siembra borra todas las elecciones.
- Una elección vale solo si el ganador es uno de los dos participantes de ese cruce (`VALIDATION_ERROR` si no). Cambiarla borra las
  elecciones posteriores que dependían del ganador anterior. El ganador debe ser un ítem del mismo cuadro: lo exige la FK compuesta
  `fk_bracket_pick_winner`, no solo la aplicación.
- «Resolver por mis notas» y «No conozco a ninguno» eligen a quien el dueño valoró mejor; sin nota o con empate, la mejor siembra.
- Nace «Solo yo» y se publica con la audiencia de las Láminas. Las notas del dueño solo las ve él. Elegir no escribe valoraciones ni
  vota en duelos. La imagen del cuadro es solo texto: ninguna carátula ni foto.

- Músicos (`add-musician-tournaments`, ADR 0090): un cuadro de artistas puede llevar un instrumento (guitarra, bajo, batería, teclados o voz).
  Es del torneo, se elige al crear y no cambia. Solo admite personas, o artistas cuyo tipo todavía no se conoce; nunca grupos ni «varios
  artistas». No exige que el catálogo tenga ese instrumento registrado: las sugerencias (formaciones y músicos de apoyo, sin coros) ayudan,
  no limitan. La nota de artista no cuenta: la siembra es el orden elegido, «Resolver por mis notas» no existe, «No conozco a ninguno» elige
  la mejor siembra y el cuadro de la comunidad no desempata por nota media.

## Torneos (`add-tournaments-phase2`, ADR 0083)

- Todo cuadro pertenece a un torneo: un conjunto fijo de participantes con la siembra del cuadro que lo originó. Crear un cuadro crea su
  torneo; «Arma la tuya» crea otro cuadro en el mismo, privado, sin elecciones, con los mismos participantes y la misma siembra. Una cuenta
  tiene a lo sumo un cuadro por torneo (`uq_user_list_owner_tournament`); si ya lo tiene, «Arma la tuya» lleva al suyo. Se puede desde un
  cuadro que quien juega puede ver o desde la página del torneo. El copiador puede cambiar su siembra, no los participantes.
- Voto: cada elección hecha a mano es una preferencia «el ganador le ganó al otro del cruce». Las de «Resolver por mis notas» y «No conozco a
  ninguno» se guardan como automáticas (`bracket_pick.automatic`) y no cuentan; elegir a mano ese cruce después sí cuenta. Las elecciones de
  la fase 1 se migraron como automáticas. Cuentan de forma anónima sea cual sea la audiencia del cuadro, y dejan de contar si el cuadro se
  borra, se oculta por moderación o su cuenta se desactiva o elimina. Una jugada es un cuadro con al menos una elección que cuenta.
- Cuadro de la comunidad: con la siembra de origen, cada cruce lo gana quien tiene más votos directos contra el otro; si no hay o empatan,
  quien tiene más fuerza en un Bradley-Terry con todas las preferencias del torneo; si ninguno tiene preferencias, la nota media de la casa; y
  al final la mejor siembra. Se muestra desde 3 jugadas; cada cruce dice sus votos directos y su criterio.
- El resultado se guarda por torneo y se recalcula cuando cambia lo que cuenta. Lo marcan como viejo triggers en la misma transacción (no la
  aplicación); la página del torneo recalcula si lo encuentra viejo.
- Un torneo tiene página mientras al menos uno de sus cuadros es público y visible (perfil público, cuenta activa, sin ocultar); su título es
  el del cuadro original si se puede ver y, si no, uno generado por tipo y tamaño. Sin página no aparece en el palmarés del catálogo.
- Géneros (`redesign-tournaments-home-phase2`): nadie los elige. Un torneo de cualquier formato es de una familia de géneros si al menos la mitad de
  sus participantes la tiene; puede ser de varias o de ninguna. Un disco usa sus géneros efectivos y una canción, los de
  su artista principal; cuentan los primeros de cada participante.
- Palmarés: campeón o finalista de la comunidad en torneos con página y 3 jugadas o más. La ficha del catálogo no muestra «% de duelos
  ganados» (T10).

### «El que gana sigue» (`add-winner-stays-format`, ADR 0098)

- Dos participantes; quien gana se queda y el siguiente lo reta, hasta que no queda nadie. De 4 a 64 artistas, discos o canciones, cualquier
  número: con N son N − 1 duelos. No admite músicos por instrumento ni torneos oficiales.
- El orden de entrada lo elige quien crea: al azar (lo sortea el servidor), los que valoró mejor al final (quien no tiene nota entra primero)
  o a mano. Es del torneo: «Arma la tuya» lo hereda y no se cambia después. Con el orden al azar, cambiar participantes antes de jugar lo
  vuelve a sortear. Ninguna página dice quién falta por entrar; las listas de participantes van por nombre.
- Elegir otro ganador en un duelo ya jugado borra todos los que vinieron después, con aviso.
- «No conozco a…» deja a quien venía ganando. Es automática: no cuenta como voto ni para la racha. En el primer duelo pasa quien tiene mejor
  nota propia y, sin notas, quien entró antes. No hay «Resolver por mis notas».
- La racha son los duelos ganados seguidos a mano. La mejor de la partida es la más larga; si empatan, la primera.
- En el torneo, desde 3 jugadas: con quién terminan las partidas y las rachas más largas, sin decir de quién son. No hay cuadro de la
  comunidad. El campeón del palmarés es quien más partidas ganó.
- No suma en «Los más coronados», en «Lo que dicen los cuadros» ni puede ser el cuadro destacado de la portada.

### «Canción por canción» (`add-versus-albums`, ADR 0099)

- Dos discos distintos, enfrentados canción contra canción. De 3 a 20 cruces, a elección de quien crea, sin pasar de las canciones que compiten en
  el disco que menos tiene. Las canciones salen de la edición representativa de cada disco, y ninguna se repite.
- Se proponen fuera las que por su título son intro, outro, interludio o skit y las que duran menos de 90 segundos; quien crea puede incluirlas. Una
  canción que está en los dos discos nunca compite.
- Los cruces se arman por orden del disco, por fuerza (la nota de quien crea y, sin ella, la de la casa) o al azar, y se pueden cambiar a mano. Son del
  torneo: «Arma la tuya» los hereda. Quien los creó puede cambiarlos mientras no haya elegido nada ni otra persona los juegue.
- Cada cruce se vota por separado: cambiar uno no toca los demás. «No conozco alguna» lo deja resuelto sin sumar para nadie y sin contar como voto.
- Gana el disco con más cruces. Con empate y todo resuelto, quien jugó dice con cuál se queda; el marcador sigue diciendo empate. Si después un cambio
  rompe el empate, esa respuesta se borra. Una partida está terminada con todo resuelto y un ganador.
- En el torneo, desde 3 jugadas: el reparto de cada cruce y el marcador. Un cruce con los mismos votos no suma; si los discos empatan en cruces, gana el
  que tiene más votos en total. A quien no terminó su partida se le oculta hasta que la termine o pida verlo. «Coincides con la mayoría» solo mira los
  cruces que la persona votó y en los que hay mayoría.
- Sale en la sección Torneos de los dos discos. No admite torneos oficiales, no suma en «Los más coronados», «Lo que dicen los cuadros» ni «Lo coronaron»,
  y no puede ser el cuadro destacado.

**Entre dos artistas** (`add-versus-artists`, ADR 0100) valen las mismas reglas, con esto propio:

- Compiten por sus **canciones** o por sus **discos enteros** («Disco por disco»). El modo es del duelo: entre dos artistas puede haber uno de cada uno.
- Una canción o un disco es de un artista si tiene un crédito suyo, principal o invitado. Lo que también tiene crédito del otro no compite.
- **Por canciones** se proponen hasta 10 de cada uno: por la nota de quien crea, después la de la casa y, sin notas, alternando discos; sin intros ni
  títulos repetidos. Quien crea agrega otras desde los discos principales. Se arman por fuerza o al azar; el orden no dice nada.
- **Por discos** compiten los principales de cada artista, por año, por fuerza o al azar. Los EP se proponen fuera y se pueden incluir, salvo que sin
  ellos queden menos de 3 discos; de sus canciones tampoco sale la propuesta.
- Sale en la sección Torneos de los dos artistas, no en la de cada disco o canción que compitió.

## Ligas (`add-tournaments-phase5`, ADR 0085)

- Una liga es pública y comunitaria. La crea cualquier cuenta con la actividad social permitida; una cuenta tiene a lo sumo 3 ligas con
  temporada en curso (`LEAGUE_LIMIT_REACHED`, 409). De 1 a 4 divisiones de 4 a 20 participantes, sin repetir a nadie en la temporada; de 1 a
  3 plazas de ascenso y descenso, menos de la mitad de la división más chica. Jornadas diarias o semanales.
- Cada división juega todos contra todos una vez (método del círculo; con impares, un libre por jornada). La jornada `k` abre al cerrar la
  `k − 1` en todas las divisiones.
- Cada partido es un duelo de liga: se vota, se cambia o se retira el voto solo con su jornada abierta (`DUEL_CLOSED`, 409). Abierto, el
  reparto solo lo ve quien votó; cerrado, todos. No es el enfrentamiento directo del par ni aparece en los listados de duelos.
- Puntos al cerrar (T7): igualdad (también 0–0) 1 y 1; el ganador con 55 % o más 3 y 0; con menos, 2 y 1. Votos y puntos quedan
  congelados.
- Tabla: puntos, diferencia (suma de márgenes en puntos porcentuales), victorias y orden de alta.
- La temporada termina cuando cierran todos sus partidos. Solo quien creó la liga empieza la siguiente (`PERMISSION_DENIED`, 403; con la
  actual en curso, `SEASON_IN_PROGRESS`, 409): los `k` primeros de cada división suben y los `k` últimos de la de arriba bajan.
- Quien modera puede ocultar y restaurar una liga; oculta, su página da 404.

## Torneos en vivo (`add-tournaments-phase6`, ADR 0086)

- Un torneo en vivo es público y de eliminación directa: 4, 8, 16, 32 o 64 participantes del mismo tipo, sin repetir, en orden de siembra.
- Lo crea el equipo editorial (`editorial.author`, sin tope) o una cuenta con al menos 30 días (`LIVE_NOT_ELIGIBLE`, 403) y sin otro torneo en
  vivo sin terminar (`LIVE_LIMIT_REACHED`, 409; uno programado cuenta). Empieza ya o dentro de los próximos 14 días. No se edita después.
- Todas las rondas duran lo mismo: 1 hora, 1 día o 3 días. Cada una abre al cerrar la anterior, por calendario, aunque nadie esté mirando.
- Cada cruce es un duelo en vivo: se vota, se cambia o se retira el voto solo con su ronda abierta (`DUEL_CLOSED`, 409). Abierto, el reparto solo
  lo ve quien votó; cerrado, todos. No es el enfrentamiento directo del par ni aparece en los listados de duelos.
- Avanza el más votado. Con empate (también 0–0) decide, en orden: los votos del enfrentamiento directo del par, la nota media de la casa (si
  ambos tienen) y la mejor siembra. Votos, ganador y criterio quedan congelados.
- Quien modera puede ocultar y restaurar un torneo (oculto, su página da 404) y ve una señal en los lados con 10 votos o más de los que la mitad
  o más son de cuentas con menos de 7 días al votar. La señal no cambia el resultado.

**«Canción por canción» en vivo** (`add-versus-live`, ADR 0101): las mismas reglas de quién lo crea, inicio, votos y moderación, y cuenta para el mismo tope.
Lo propio:

- Entre dos discos o dos artistas, por canciones o por discos enteros, de 3 a 20 cruces, con las reglas de qué compite de «Canción por canción».
- Todos los cruces se abren y se cierran juntos: 1 hora, 1 día o 3 días en total. No hay rondas ni siembra.
- Al cerrar, cada cruce es del lado con más votos; uno empatado (también 0–0) no es de nadie y no tiene desempate. Gana el lado con más cruces; con igualdad,
  el que suma más votos; si también igualan, termina en empate.
- El marcador no se muestra a nadie hasta el cierre. El reparto de un cruce abierto lo ve solo quien lo votó.

## Enlaces «Escuchar» (`add-tournament-listen-links`, ADR 0091)

- Junto a cada lado de un cruce o un duelo hay un «Escuchar» con las búsquedas en YouTube y Spotify y, primero, el enlace de quien creó el torneo, si lo
  puso. Escuchar no vota, no es requisito para votar y no se registra.
- El enlace es del participante dentro de su torneo: sirve en todas las rondas y, en una liga, en todas las temporadas. En un duelo directo no hay
  enlaces, solo búsquedas: no tiene dueño.
- Lo pone quien creó la liga, el torneo en vivo o el cuadro de origen; quien juega con «Arma la tuya» lo ve y no lo edita. Es opcional y se puede
  cambiar en cualquier momento, también con votos: no cambia participantes, cruces ni resultados. Sin nadie que lo edite (cuenta o cuadro de origen
  borrados), los enlaces quedan como están.
- Solo se aceptan contenidos de YouTube (video, Short, lista) y Spotify (canción, disco, artista). Para una canción, un video o una canción; para un disco,
  además una lista de YouTube o un disco; para un artista, además su página de Spotify. No se comprueba que el contenido exista ni que corresponda.
- Cualquier cuenta lo reporta una vez mientras su reporte siga abierto. Retirarlo lo oculta para todos, resuelve sus reportes y avisa en el editor; ese mismo
  contenido no se puede volver a poner a ese participante, otro sí.

## Grupos + eliminación (`add-tournaments-phase4`, ADR 0084)

- Un cuadro (y su torneo) es de eliminación directa o de grupos + eliminación. Grupos: 8, 16, 32 o 64 participantes en grupos de 4
  (`g8`…`g64`, `chk_tournament_groups_size`); con menos de 8 no se crea. «Arma la tuya» copia el formato.
- Los grupos salen de la siembra por bombos en serpentina: cada grupo tiene uno de cada bombo y las dos primeras siembras no comparten grupo.
  Cambiar la siembra rearma los grupos y borra las elecciones.
- Cada grupo juega 6 duelos (todos contra todos), con un ganador cada uno. Tabla por victorias; entre dos empatados decide su duelo, entre
  tres o más las victorias entre ellos y la siembra. Pasan los dos primeros.
- La eliminación empieza cuando todos los grupos están decididos (antes, sus elecciones se rechazan con `VALIDATION_ERROR`): primeros contra
  segundos de otro grupo. Cambiar un resultado de grupo que cambia quién pasa borra las elecciones de eliminación que dejan de llegar a su
  cruce.
- Un duelo de grupo elegido a mano cuenta como voto del torneo igual que un cruce; los automáticos no. La comunidad decide cada duelo de grupo
  con el criterio de un cruce y arma sus tablas y su eliminación con las mismas reglas.

