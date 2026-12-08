# Diseño maestro de Fase 5 — presencia y actividad social

**Fase:** 5 (roadmap).  
**Estado:** diseño maestro en definición; no habilita todavía cambios de schema ni código.  
**Documentos relacionados:** `00-product/vision.md`, `00-product/roadmap.md`,
`01-domain/domain-model.md`, `05-features/listening-diary-and-ratings.md`,
`05-features/lists-and-favorites.md` y `05-features/activity-feed.md`.

## 1. Objetivo de producto

La Fase 5 convierte el catálogo con interacción social en un espacio personal para registrar,
expresar y compartir experiencias musicales. La aplicación no debe tratar cada escucha como una
opinión obligatoria: registrar que algo sonó y decidir qué merece una reacción son acciones
distintas.

El foco de la fase es la interacción con sentido:

- registrar lo que se escuchó;
- dejar una impresión, una valoración o un comentario cuando algo lo merece;
- conservar un historial personal útil;
- descubrir música a través de personas, no de recomendaciones algorítmicas agresivas;
- controlar qué parte de la actividad se comparte.

La unidad principal de la experiencia pasa a ser la **actividad de una persona sobre el catálogo**,
sin reemplazar el catálogo ni el modelo vigente de ratings y comentarios.

## 2. Principios de experiencia

- Escuchar no obliga a valorar, comentar ni compartir.
- Registrar una escucha debe ser una acción rápida y de baja fricción.
- Rating, comentario y favorito son acciones independientes de una escucha.
- La publicación de una actividad es una decisión explícita del usuario.
- El feed debe priorizar opiniones, sensaciones y contexto por encima del volumen de actividad.
- La privacidad se entiende por actividad, no solo por perfil.
- El catálogo musical conserva los nombres y datos de MusicBrainz; solo se traducen textos de UI.
- Las experiencias deben funcionar en móvil y escritorio, con estados accesibles y localizados.
- No se introducen rachas, contadores de pendientes ni mecánicas de completitud.

## 3. Alcance funcional

La fase contempla las siguientes actividades y superficies:

- Escucha de un artista, álbum o canción.
- Historial personal de escuchas.
- Impresión breve asociada a una escucha.
- Rating independiente de la escucha.
- Comentario independiente de la escucha.
- Favorito sobre artista, álbum o canción.
- Listas personales de artistas, álbumes y canciones.
- Perfil de usuario y configuración de privacidad.
- Seguimiento unilateral entre usuarios.
- Feed de actividad de usuarios seguidos.
- Integración opcional con servicios de streaming como mejora posterior.

La fase no convierte la aplicación en un reproductor ni almacena audio.

## 4. Modelo de privacidad

### 4.1 Perfil

El usuario tendrá una configuración general de perfil:

- **Público:** el perfil puede ser encontrado y sus actividades usan una audiencia pública o de
  seguidores según la configuración de cada actividad.
- **Privado:** el perfil puede ser encontrado por nombre, pero seguirlo requiere aprobación.
  Sus actividades son privadas por defecto.

Un perfil privado no desaparece de la búsqueda de usuarios. La búsqueda muestra como mínimo el
nombre o username y la acción correspondiente: `Seguir`, `Solicitud enviada` o `Siguiendo`.

### 4.2 Actividad

Cada escucha, rating, comentario, favorito o lista tiene una audiencia propia:

- **Privada:** solo visible para su propietario.
- **Seguidores:** visible para seguidores aprobados.
- **Pública:** visible públicamente según las reglas de la superficie donde aparezca.

El perfil define el valor predeterminado, pero una actividad puede sobrescribirlo. El usuario puede
cambiar la audiencia posteriormente sin borrar la actividad.

La visibilidad de ratings, comentarios, favoritos, escuchas y listas es independiente. Por ejemplo,
una persona puede publicar una opinión sobre un álbum y mantener privado el registro de que lo
escuchó varias veces.

### 4.3 Automatización

El scrobbling automático no publica actividad por sí mismo. Requiere consentimiento explícito y una
configuración de audiencia definida por el usuario. La desconexión de un proveedor no debe borrar
el historial ya registrado, salvo que el usuario lo solicite.

### 4.4 Decisiones pendientes

Todavía se debe decidir:

- si el perfil nuevo es público o privado por defecto (por ahora: público);
- si el usuario puede configurar un valor predeterminado distinto por tipo de actividad.

**Cerrada (`add-diary-social-surfaces`):** una actividad pública de un perfil privado solo la
ven seguidores aprobados y el dueño.

**Cerrada (`redesign-user-profile`):** un perfil privado consultado por un visitante no
autorizado expone su **identidad extendida** — bio, enlaces externos y contadores de
seguidores/seguidos —, no solo identidad mínima. Solo las actividades y los listados sociales
quedan ocultos.

**Cerrada (`redesign-user-profile`):** el perfil se sirve en la ruta canónica
`/users/{username}` también para el dueño; no hay una ruta de perfil separada. Las páginas
`/me/*` siguen siendo el destino de gestión, enlazadas desde el panel del dueño.

**Cerrada (`redesign-user-profile`):** el himno del perfil se elige manualmente; no se deriva
de la última escucha ni de ninguna actividad.

Estas decisiones no deben impedir modelar las tres audiencias desde el inicio.

## 5. Registro de escucha

El flujo principal comienza desde una página de artista, álbum o canción:

1. El usuario pulsa `Marcar como escuchado`.
2. La aplicación registra la escucha sin exigir más datos.
3. De forma opcional, el usuario añade una impresión breve.
4. De forma opcional, elige contexto y una reacción emocional para esa escucha.
5. El usuario elige la audiencia de la actividad.
6. La aplicación confirma el registro y ofrece continuar con la navegación.

El flujo rápido no abre automáticamente el formulario completo de rating ni exige comentario. La
reacción de una escucha (gramática de sensación: `liked`/`loved`/`obsessed`/`neutral`/`disliked`/
ausencia) es independiente de la valoración vigente y nunca la actualiza, ni automáticamente ni por
oferta de "actualizar mi valoración": no existe conversión entre sensación y nota numérica.

La entidad conceptual `listen_entry` es append-only: cada registro representa un momento distinto
y no reemplaza entradas anteriores sobre el mismo objetivo. Sus objetivos iniciales son artista,
álbum y canción. Cada entrada tiene una audiencia propia (`private`/`followers`/`public`, default
`followers`).

## 6. Rating, comentario y favorito

### Rating

- Se mantiene una sola valoración vigente por usuario y objetivo.
- Una nueva valoración reemplaza la anterior.
- La coherencia entre estrellas y valoración detallada sigue siendo obligatoria.
- Crear una escucha no crea ni modifica ratings.
- La escucha usa reacción emocional, no estrellas: ninguna entrada del diario puede iniciar ni
  proponer una actualización del rating.

### Comentario

- Puede existir sin una escucha asociada.
- Un usuario puede publicar varios comentarios sobre el mismo objetivo.
- Se puede editar o borrar únicamente el comentario propio.
- El borrado es físico e irreversible.
- La audiencia se configura independientemente de la escucha y del rating.

### Favorito

- Es una señal simple de interés, sin escala numérica.
- Se aplica a artista, álbum y canción.
- Puede quitarse.
- Tiene audiencia propia y no implica rating, comentario ni escucha.

## 7. Listas

Las listas forman parte del alcance inicial de Fase 5. Una lista es una colección curada por un
usuario y puede contener artistas, álbumes y canciones.

La primera versión debe contemplar:

- título y descripción opcional;
- orden manual de elementos;
- agregar y quitar elementos;
- visibilidad privada, para seguidores o pública;
- edición y borrado por el propietario;
- estados vacíos y confirmación para acciones destructivas.

Queda pendiente decidir si una lista puede mezclar los tres tipos de entidad. También queda
pendiente si puede ser colaborativa. Salvo decisión posterior, la primera versión será propiedad de
un único usuario.

## 8. Seguimiento y perfiles

El seguimiento es unilateral, similar a `seguir` en una red social.

- Seguir un perfil público es inmediato.
- Seguir un perfil privado crea una solicitud.
- El propietario puede aprobar o rechazar la solicitud.
- El usuario puede dejar de seguir.
- El propietario puede eliminar seguidores.
- La búsqueda de usuarios funciona para perfiles públicos y privados.

Los estados de UI mínimos son:

- `Seguir`;
- `Solicitud enviada`;
- `Siguiendo`;
- `Aprobar`;
- `Rechazar`;
- `Dejar de seguir`.

### 8.1 Superficie de búsqueda de usuarios (`/users`)

La búsqueda de usuarios vive en una superficie dedicada (`/users`), separada del buscador musical
del Header (`/search`): no se combinan resultados. Su comportamiento:

- El término se busca por username o nombre visible y se persiste en la URL como `?q=`, de modo que
  una búsqueda es compartible y se restaura al recargar (la página lee `q` y dispara la carga
  inicial sin duplicar requests).
- Los resultados aparecen bajo el formulario, con una cabecera que muestra el término buscado y la
  cantidad cargada. Cuando `hasNext` es verdadero se ofrece una acción explícita **Cargar más
  usuarios** que agrega la siguiente página sin reemplazar las anteriores (el endpoint expone `page`
  y `hasNext`; el contrato REST no cambia).
- Cada resultado es una tarjeta con una identidad visual derivada (monograma determinista sobre el
  nombre visible o username — no un avatar real, el modelo no expone imágenes) y la acción/estado de
  seguimiento correspondiente. En móvil la zona de acción pasa a una segunda línea para no recortar
  etiquetas largas.
- Estados accesibles: skeletons y `aria-busy` durante la carga inicial, estado vacío localizado
  cuando no hay coincidencias, y error recuperable que **mantiene el formulario y los resultados ya
  cargados** permitiendo reintentar sin perder el término. Cualquier excepción no tipada se resuelve
  como `INTERNAL_ERROR` localizado.

Los cambios de terminología (`Personas` → `Usuarios`) y de ubicación de la entrada (fuera del
Header, con acceso desde Home y Footer) se documentaron en el cambio `redesign-users-search`.

Bloqueo y reporte no forman todavía parte de una decisión cerrada. Deben resolverse antes de abrir
la funcionalidad social a usuarios reales, aunque podrían implementarse en un incremento de
seguridad separado.

## 9. Feed de actividad

El feed muestra actividades de usuarios seguidos que sean visibles para el lector:

- escuchas compartidas;
- ratings publicados;
- comentarios publicados;
- favoritos publicados;
- listas publicadas o actualizadas.

El feed no debe mostrar actividades privadas ni generar una publicación por cada evento técnico de
sincronización. Las actividades con texto, rating o contexto pueden recibir mayor jerarquía visual
que una escucha sin comentario, sin ocultar esta última si fue compartida.

La primera versión puede calcular el feed bajo demanda a partir de las tablas de actividades y del
grafo de seguimiento. No se materializa una tabla de eventos hasta que el volumen real lo justifique.

Quedan pendientes el orden exacto, la paginación, la deduplicación de eventos y las reglas de
actualización cuando una actividad cambia de audiencia.

## 10. Arquitectura de navegación y UI

### 10.1 Navegación autenticada

El Header separa dos zonas (cambio `regroup-authenticated-header`, spec
`cross-view-navigation`):

- **Barra general** — solo lo que el sitio ofrece a cualquiera: con el catálogo editorial
  habilitado, Explorar; Listas (`/lists`, pública, distinta de `/me/lists`); Comunidad
  (`/activity`, pública, distinta de `/me/feed`), y el buscador del catálogo. Desde
  `redesign-site-header` (2026-11-15, dirección «C · Disquería» de la portada) el escritorio
  es una rejilla de tres zonas: marca (monograma + `appName` desde `sm`, oculto entre `lg` y `xl` porque con sesión la fila no cabe a 1024 px; `Logo withName`) y
  enlaces a la izquierda, el buscador en el centro (`HeaderSearch wide`: ancho fluido hasta
  30rem, 40 px, pista del atajo `/`) y la zona de cuenta o de usuario a la derecha. Los enlaces
  van en Space Grotesk (antes en IBM Plex Mono); el de la sección actual va en tono principal
  con subrayado ámbar (`aria-current="page"`). El atajo `/` enfoca el buscador en escritorio o
  abre su fila por debajo de `lg`, salvo mientras se escribe en otro campo, con modificadores o
  con un diálogo modal abierto. Sin sesión, la cuenta es «Iniciar sesión» (discreta) y «Crear
  cuenta» (principal). No lleva enlaces `/me/*` en el nivel superior. Moderación y
  Administración salieron de la barra en `fix-header-overflow` (2026-09): ahora viven en el
  menú de usuario.
- **Zona de usuario** — a la derecha: selector de idioma, el control **"+ Añadir"** (solo con
  sesión, pegado al menú de usuario) y el menú. "Añadir" abre el diálogo de acciones rápidas
  (`add-header-quick-actions` y `add-quick-actions-collection-camino`): Escucha, Valorar (estrellas
  y puntuación 1–100), Favorito, Pendiente, Colección (álbum + formato), Recorrido (artista), A lista,
  Nueva lista y Nuevo Camino, con Escucha preseleccionada. Antes vivía en la barra general
  como "+ Registrar escucha" (`add-global-listen-logging`) y antes como "Registrar", ambiguo junto
  a "Registrarse"; se movió porque escribe datos propios y la barra general queda para lo que el
  sitio ofrece a cualquiera. En el panel móvil encabeza el bloque de usuario. El "+" escribe; el
  menú ve y gestiona.
- **Menú de usuario** — desplegable anclado al avatar y nombre visible, con cheurón hacia
  abajo. Desde `redesign-user-menu` (2026-12, dirección «B · Dos columnas», mockups en
  `mockups/user-menu-2026-12/`) es un panel de ~520 × 400 px que cabe sin desplazarse en
  1366 × 768: cabecera de identidad (avatar, nombre, `@usuario` y la píldora «Ver perfil», que
  sustituye al antiguo ítem «Perfil»); a la izquierda **Tu música** (Diario, Valoraciones,
  Favoritos, Pendientes, Colección física, Conciertos, Listas, Láminas, Progreso); a la derecha
  **Social** (Actividad, Artistas seguidos, Seguidores, Seguidos, Solicitudes), las herramientas
  de rol (Moderación y/o Administración, solo con el permiso) y, al pie, Ajustes y Cerrar sesión.
  Cada acceso lleva un ícono de trazo decorativo (`UserMenuIcons.tsx`, el nombre es dato del
  ítem) y la página actual se marca con `aria-current="page"`, fondo ámbar tenue y una barra de
  2 px; el panel móvil comparte íconos y marca en una sola columna. Sin contadores: las
  solicitudes pendientes las avisa la campana.

  Comportamiento: se abre al posar el cursor tras **120 ms** de intención (pasar de largo hacia
  la campana no lo abre) y, al salir el cursor, se repliega tras un margen de **400 ms** que se
  cancela si vuelve. Queda **fijado** —solo lo cierran un clic fuera, `Escape`, el control o la
  navegación— si se abrió con clic o si el usuario lo desplazó (rueda, trackpad) o pulsó dentro:
  antes se cerraba en el acto y, en pantallas bajas, salirse unos píxeles al desplazar la lista
  de ~690 px hacía perderlo. El clic sobre un menú abierto por cursor lo fija en vez de cerrarlo.
  El control sigue el patrón de revelación (`aria-expanded` + `aria-controls`, sin
  `aria-haspopup`): despliega navegación, no un menú de comandos.

El Header es fijo (`sticky top-0`, fondo translúcido con desenfoque); los elementos que ya
eran fijos en página (aside del perfil, navegación de ajustes) bajan a `top-20` para no quedar
debajo. El panel móvil tiene desplazamiento propio (alto máximo de la pantalla) y fondo opaco.

Los destinos del menú, del panel móvil del Header y de la pantalla Red del área de ajustes
(`/me/settings/network`) salen de una única fuente (`src/components/layout/user-menu-items.ts`,
superficies `header`, `panel` y `settings`). El panel de atajos del dueño (`OwnerHubPanel`) se
reemplazó por una tarjeta de acceso a Ajustes (`rework-owner-management`). Por debajo de `lg` (1024 px) el Header colapsa en
un panel con la misma división: bloque de barra general y bloque de usuario. Era `md`
hasta `fix-header-overflow`: con sesión la fila completa necesita ~835 px y desbordaba entre
768 y 1024 px.

La búsqueda de usuarios ("Miembros") quedó deliberadamente fuera de la barra general —
decisión de `redesign-users-search`, con acceso desde Home y Footer en su lugar (ver
sección 8 más arriba). Con las Listas públicas ya en el Header, no queda
ningún pendiente de este apartado.

### 10.2 Páginas existentes

Las páginas de artista, álbum y canción incorporarán acciones contextuales reutilizables:

- marcar como escuchado;
- marcar o quitar favorito;
- añadir a lista;
- valorar;
- comentar.

El contenido musical no debe quedar bloqueado por la carga o el error de una acción social. Cada
acción necesita estados de carga, éxito, error, sesión requerida y confirmación cuando corresponda.

### 10.3 Nuevas superficies

Se necesitarán, como mínimo:

- búsqueda de usuarios;
- perfil público o privado;
- configuración de privacidad;
- diario e historial;
- gestión de seguidores y solicitudes;
- favoritos;
- listas;
- feed.

Todas las rutas deben respetar el segmento `[locale]`, reutilizar los componentes de estado
existentes y resolver los textos mediante los catálogos de mensajes.

## 11. Accesibilidad, responsive y estados

Cada superficie debe especificar:

- estado inicial y vacío;
- carga sin bloquear el contenido principal;
- error recuperable y acción de reintento;
- confirmación de acciones destructivas;
- feedback perceptible por lectores de pantalla;
- foco visible y orden de teclado;
- controles con nombres accesibles;
- comportamiento en móvil, tablet y escritorio;
- mensajes equivalentes en español e inglés.

La audiencia de una actividad debe ser visible antes de confirmar la publicación. No se debe
comunicar privacidad únicamente mediante color o un icono sin etiqueta.

## 12. Métricas de éxito

Las métricas iniciales deben medir participación significativa, no completitud:

- porcentaje de usuarios que registra al menos una escucha;
- porcentaje de escuchas que incluyen una impresión, rating o comentario;
- porcentaje de actividades compartidas frente a actividades privadas;
- usuarios que siguen al menos a otra persona;
- usuarios que vuelven al diario o al feed;
- interacciones con actividades de otras personas;
- porcentaje de usuarios que cambia la audiencia después de publicar;
- retención de usuarios que registraron una primera escucha.

No se usará como métrica de éxito la cantidad de actividades públicas por usuario sin considerar su
calidad o interacción posterior.

## 13. Orden de implementación

La fase se dividirá en cambios verticales, cada uno con su propio OpenSpec:

1. **Privacidad y perfil:** modelo de audiencia, perfil público/privado y configuración. ✅
2. **Seguimiento:** búsqueda de usuarios, seguir, solicitudes y aprobación. ✅
3. **Presencia manual:** `listen_entry` para artista, álbum y canción. ✅
4. **Diario:** historial propio y filtros básicos. ✅
5. **Favoritos y listas:** señales curatoriales y colecciones personales. ✅ (cambio `add-favorites-and-lists`)
6. **Feed:** composición, paginación y filtrado por seguimiento y audiencia. 🟡 v1 implementado
   (escuchas + favoritos + eventos de listas); materialización y deduplicación se evalúan con volumen.
7. **Scrobbling:** integración opcional con proveedores de streaming. Pendiente.

El orden puede ajustarse después de resolver las decisiones pendientes, pero no se recomienda
implementar diario, listas y feed en un único cambio.

## 14. Decisiones pendientes antes de los OpenSpec

- Default de privacidad para perfiles nuevos.
- **Cerrada (add-diary-social-surfaces):** una actividad pública de un perfil privado solo es
  visible para seguidores aprobados y el dueño. El visitante anónimo o sin relación aprobada no ve
  ninguna entrada, incluidas las públicas. Fuente: `audiencesForProfile` en
  `src/services/diary/visibility.ts`.
- Configuración predeterminada por tipo de actividad.
- Listas mixtas o de un solo tipo de entidad — **Cerrada (add-favorites-and-lists):** cada lista
  es de un solo tipo de entidad (`artist`/`release-group`/`recording`), fijo al crear.
- Listas colaborativas o propiedad individual únicamente — **Cerrada (add-favorites-and-lists):**
  propiedad de un único usuario en v1.
- Bloqueo y reporte en la primera entrega social.
- **Parcialmente cerrada (add-diary-social-surfaces):** el feed v1 usa offset + tiebreaker `id DESC`
  y se calcula bajo demanda; materialización y deduplicación se evalúan con volumen real.
  **Cerrada (add-favorites-and-lists):** el feed incluye escuchas, favoritos y eventos de listas
  (creación y actualización de metadatos, no por ítem).
- Comportamiento al cambiar la audiencia de una actividad ya publicada.
- Alcance y filtros del historial del diario.
- Reglas de privacidad y frecuencia del scrobbling automático.

Una vez resueltas estas decisiones, el primer OpenSpec debe cubrir privacidad, perfil y seguimiento,
o bien presencia manual si se decide priorizar el valor individual antes del grafo social.
