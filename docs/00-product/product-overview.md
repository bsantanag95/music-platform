# Visión general del producto — music-platform

Documento de entrada: qué es la plataforma, para quién es y qué hace hoy, en una sola lectura. No reemplaza a los
documentos de detalle; los resume y dice dónde profundizar. Si algo de aquí contradice al código o a un ADR reciente,
mandan el código y el ADR (ver ADR 0006) y este documento se corrige.

> **Estado del proyecto:** en desarrollo, todavía no abierto al público general. Nombre de trabajo provisional:
> *music-platform*.

## 1. Qué es

**Una biblioteca social para la música**: un lugar para registrar lo que escuchaste, opinar sobre ello y descubrir lo que
escucha la gente que sigues. Aplica a la música la filosofía de Letterboxd: catalogar lo que consumes puede ser una
experiencia placentera y social, no una tarea administrativa.

Reúne dos cosas:

1. **Un catálogo** de artistas, álbumes y canciones, con un modelo de datos fiel a cómo funciona la industria
   (colaboraciones, ediciones múltiples, remasters frente a regrabaciones, artistas que son solistas y miembros de banda).
2. **Una capa personal y social** encima: diario de escucha, valoraciones, reseñas, favoritos, listas, colección física,
   conciertos, seguimiento entre personas y actividad.

Lo que cada persona registra es suyo y ella decide quién lo ve.

## 2. Para quién

Oyentes activos que quieren llevar un registro curado y personal de su historial musical, discutir discografías con
precisión y descubrir música a través de otras personas más que de un algoritmo.

## 3. Qué lo diferencia

| Frente a | Diferencia |
|---|---|
| RateYourMusic / Discogs | Exhaustivas pero frías: catalogación sin la capa social ni el encanto de Letterboxd. |
| Spotify / Apple Music | Son plataformas de reproducción, no de opinión; su capa social es mínima. |

La apuesta: **el álbum como unidad cultural central** (la obra sobre la que gira la crítica y lo social). Artista, álbum y
canción siguen existiendo y todas las interacciones están disponibles en los tres; cambia qué modo de relación (opinar
sobre la obra o registrar el consumo) presenta la interfaz como principal en cada uno. Detalle:
[`content-hierarchy.md`](./content-hierarchy.md).

## 4. Principios

- **No hace falta opinar sobre todo.** Valorar, comentar o marcar un favorito son gestos ocasionales y deliberados,
  reservados para lo que te dejó algo. Un perfil puede estar activo sin una sola valoración. Ver
  [`product_philosophy.md`](./product_philosophy.md).
- **La valoración es identidad, no veredicto.** El desacuerdo forma parte de la conversación.
- **Estrellas y puntaje detallado nunca se contradicen.** Las estrellas son la nota (0,5 a 5, en medias estrellas); el
  puntaje de 1 a 100 es un refinamiento opcional. Es una regla de datos (`CHECK` en SQL), no solo de interfaz.
- **Una canción es una entidad única**: acumula valoración e historial sin importar en cuántos discos o ediciones aparezca.
- **Tú decides qué se ve.** Cada tipo de registro tiene su audiencia; nada se vuelve público sin un gesto explícito.
- **El catálogo crece con el uso**, no se precarga completo.
- **Las carátulas van en baja resolución** (miniaturas de 250 px): son material con copyright de las discográficas.

## 5. Qué NO es ni hará

- No es un reproductor ni aloja audio; no permite subir audio de terceros. Para escuchar se usa el servicio preferido.
- No compite con Spotify/Apple Music como origen de la escucha: se integra con ellos.
- No vende música, entradas ni discos.
- No es una fuente musical oficial: el catálogo viene de proyectos abiertos y puede tener errores u omisiones.
- Sin recomendaciones algorítmicas agresivas "para ti": el descubrimiento es social y editorial.
- Sin gamificación por completitud: ni rachas de días valorando, ni contadores de "pendientes por calificar", ni insignias
  por volumen de catálogo cubierto.

## 6. Qué hace hoy

Se puede **explorar el catálogo sin cuenta**; valorar, comentar, llevar un diario o seguir gente requiere una.

### 6.1 Catálogo y descubrimiento

| Función | Qué es | Documento |
|---|---|---|
| Fichas de artista, álbum y canción | Discografía, créditos por canción (incluidos compositores y letristas), ediciones, integrantes y bandas, biografía, conciertos y premios del artista. | [`catalog-browsing.md`](../05-features/catalog-browsing.md) |
| Búsqueda | Por tipo (artistas, álbumes, canciones, usuarios), con sugerencias instantáneas. | [`catalog-browsing.md`](../05-features/catalog-browsing.md) |
| Búsqueda avanzada | `/search/advanced`, al estilo Metal Archives: filtros por país, años, tipos, género, premios, etc. | [`roadmap.md`](./roadmap.md) (Fase 3) |
| Explorar | `/explore`: colecciones editoriales, novedades, décadas, géneros, mejor valorados, más reseñados. | [`explore.md`](../05-features/explore.md) |
| Géneros | Página por género, con comunidad y datos personales, y artistas para descubrir. | [`genres.md`](../05-features/genres.md) |
| Premios | Grammy y otros (Mercury, Brit, Latin Grammy, Lo Nuestro) con ceremonias, categorías e historia. | [`awards.md`](../05-features/awards.md) |
| Salón de la fama | Grammy Hall of Fame y National Recording Registry. | [`awards.md`](../05-features/awards.md) |
| Inicio | Landing para visitantes y panel personal para quien inició sesión, con el calendario de lanzamientos. | [`home.md`](../05-features/home.md) |
| Reporte de datos y curación | Reportar un dato incorrecto o un disco que falta, sugerir foto de artista (con licencia libre), discos cargados a mano; cola de curación del equipo. | [`catalog-reports.md`](../05-features/catalog-reports.md) |

### 6.2 Opinión

- **Valoraciones** de álbumes, canciones y artistas: estrellas más puntaje detallado opcional.
- **Reseñas** junto a la valoración y **comentarios** en los tres niveles, con respuestas de un solo nivel y "me gusta"
  anónimos.
- Se pueden editar o borrar en cualquier momento; al borrarlos desaparecen (ADR 0009).
- Detalle: [`ratings-and-reviews.md`](../05-features/ratings-and-reviews.md).

### 6.3 Biblioteca personal

| Función | Qué es | Documento |
|---|---|---|
| Diario de escucha | Registrar cuándo se escuchó algo, con nota privada opcional; cronología por mes. Presencia sin exigir opinión. | [`listening-diary-and-ratings.md`](../05-features/listening-diary-and-ratings.md) |
| Favoritos | Por tipo (artistas, álbumes, canciones), como muro con filtros. | [`lists-and-favorites.md`](../05-features/lists-and-favorites.md) |
| Pendientes | Lo que se quiere escuchar, sin presión ni plazos. | [`phase-5-design.md`](../05-features/phase-5-design.md) |
| Listas | De un solo tipo y con un tema; superficie pública `/lists` (destacadas, populares, de seguidos, recientes). | [`lists-and-favorites.md`](../05-features/lists-and-favorites.md) |
| Listas para completar | Selecciones de álbumes (o la discografía de un artista) con progreso derivado, que se recorren a ritmo propio. En el código: *Camino* y *Recorrido*. | [`caminos.md`](../05-features/caminos.md) |
| Colección física | Discos que se tienen o se quieren, con formato y edición. | [`physical-collection.md`](../05-features/physical-collection.md) |
| Conciertos | Los propios, más conciertos compartidos del catálogo (confirmados entre varias personas), giras y festivales. | [`my-concerts.md`](../05-features/my-concerts.md) |
| Láminas | Imágenes para compartir: Top N, discografía de un artista, tier list, año en discos. | [`sharing.md`](../05-features/sharing.md) |

### 6.4 Social

- **Perfil**: identidad, huella de gusto, álbumes favoritos y destacados, "En rotación", reseñas, afinidad con quien lo
  visita, conexiones (seguidores, seguidos, mutuos). Perfil público o privado. Detalle:
  [`user-profile.md`](../05-features/user-profile.md).
- **Seguir** personas y artistas; solicitudes de seguimiento y bloqueos.
- **Actividad**: feed de lo que hace la gente que sigues (12 fuentes, jerarquizadas) y `/activity` como superficie pública
  (Recientes, De quienes sigues, Tu actividad). Detalle: [`activity-feed.md`](../05-features/activity-feed.md).
- **Notificaciones**: campana en la cabecera (respuestas, seguidores, lanzamientos y premios de artistas seguidos, hitos,
  resultado de reportes) y resumen semanal por email opcional. Detalle: [`notifications.md`](../05-features/notifications.md).
- **Compartir**: enlace e imagen de catálogo y perfil; nada se publica sin un gesto explícito.
- **Bienvenida** guiada y opcional (`/welcome`): álbumes favoritos, artistas a seguir, primera escucha y pendientes.
  Detalle: [`onboarding.md`](../05-features/onboarding.md).

### 6.5 Cuenta, privacidad y seguridad

- Registro con email o Google; confirmación de email; recuperación de contraseña; sesiones por dispositivo y la opción de
  mantener la sesión iniciada. Detalle: [`auth.md`](../02-architecture/auth.md).
- **Audiencia por registro** (privado, solo seguidores o público), con una por defecto configurable. Los comentarios son
  públicos; la valoración la ven la persona y sus seguidores, salvo las destacadas, compartidas o con reseña.
- Desactivar o eliminar la cuenta y descargar los datos.
- Ajustes en `/me/settings`: perfil, cuenta y seguridad, privacidad y audiencia, red, notificaciones.

### 6.6 Comunidad, moderación y páginas informativas

- Reportes de contenido, moderación (ocultar contenido, suspender actividad social) y directrices de la comunidad
  (ADR 0012).
- Páginas públicas: Acerca de, Fuentes de datos, Ayuda, Directrices, Términos, Privacidad y Cookies, en español e inglés.
  Son una promesa pública: describen lo que la aplicación hace hoy. Términos, Privacidad y Cookies están pendientes de
  revisión legal. Ver [`info-pages.md`](../05-features/info-pages.md).

### 6.7 Idiomas

Español e inglés (`next-intl`, segmento `[locale]`). Ver [`i18n.md`](../02-architecture/i18n.md).

## 7. De dónde salen los datos

- **MusicBrainz**: metadata del catálogo, consultada bajo demanda y cacheada en la base propia ("cacheo bajo demanda").
- **Cover Art Archive**: carátulas en miniatura, con espejo propio en el almacenamiento (ADR 0018).
- **Wikidata, Wikipedia y Wikimedia Commons**: perfil del artista; la foto solo con licencia libre verificada.
- **ListenBrainz**: calendario de lanzamientos de Inicio.
- **Contenido propio y de la comunidad**: valoraciones, reseñas, listas, diarios, correcciones locales y premios curados.

Licencias y atribución: [`data-licensing.md`](../03-data/data-licensing.md).

## 8. Cómo está construido (en una línea)

PWA en Next.js (App Router) → route handlers REST → servicios → PostgreSQL con Drizzle y migraciones SQL a mano → clientes
externos con rate limiting y backpressure. Ver [`architecture.md`](../02-architecture/architecture.md).

## 9. Qué falta

- **Scrobbling automático** (Spotify / Apple Music) como segunda capa de la presencia; el registro manual ya existe.
- **PWA instalable y Web Push**, y la **beta cerrada** (Fase 6).
- Revisión legal de Términos, Privacidad y Cookies; entidad responsable, jurisdicción y buzón de contacto reales.
- Despliegue operativo pendiente (colector de logs, alertas, backups programados, balanceo). Ver
  [`06-operations/`](../06-operations/).

Detalle de fases y estado: [`roadmap.md`](./roadmap.md).

## 10. Mapa de documentación

| Si quieres saber… | Lee |
|---|---|
| Por qué existe el producto y su tesis | [`vision.md`](./vision.md), [`product_philosophy.md`](./product_philosophy.md) |
| Problema, MVP y métricas | [`prd.md`](./prd.md) |
| Qué entidades hay y qué reglas las rigen | [`domain-model.md`](../01-domain/domain-model.md), [`business-rules.md`](../01-domain/business-rules.md) |
| Cómo funciona cada función en detalle | [`05-features/README.md`](../05-features/README.md) |
| Cómo está construido | [`02-architecture/architecture.md`](../02-architecture/architecture.md) |
| El esquema de datos | [`sql-model.md`](../03-data/sql-model.md) |
| Los endpoints | [`contracts.md`](../04-api/contracts.md) |
| Cómo se opera y verifica | [`06-operations/`](../06-operations/) |
| Todo, en índice | [`docs/README.md`](../README.md) |

## Mantenimiento

Este documento es un resumen: cuando se añade o se retira una función visible, se actualiza la sección 6 en el mismo
cambio, además del documento de detalle correspondiente. No se escribe aquí nada que no esté implementado; lo pendiente va
en la sección 9.
