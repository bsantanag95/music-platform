# Onboarding guiado (cuatro pasos)

**Fase 1 de `redefine-content-hierarchy` · cambios `add-two-door-onboarding`,
`improve-welcome-onboarding`, `redesign-welcome-flow`, `harden-welcome-flow`,
`extend-welcome-steps`, `redesign-welcome-phase1`, `redesign-welcome-phase2` y `redesign-welcome-phase3` · Estado: ✅
implementado**

Un usuario recién registrado aterriza en **`/[locale]/welcome`**: cuatro pasos con un
indicador «Paso N de 4», ninguno obligatorio. Solo un paso es visible a la vez; se puede
avanzar, retroceder y saltar cualquiera, y lo elegido se conserva al ir y volver (los cuatro
pasos viven montados y el inactivo se oculta con `hidden`). **Todo lo que se elige se guarda en el momento**,
en los cuatro pasos: cerrar la pestaña o salir a Inicio no pierde nada.

**Rediseño en tres fases** (auditoría del 2026-12-01 con una cuenta nueva, informe y mockups en
`mockups/welcome-2026-12/`; dirección «A · Guía afinada» con el cierre de «C»). Fase 1 (`redesign-welcome-phase1`):
corregir el flujo sin cambio visual. Fase 2 (`redesign-welcome-phase2`): la estructura de A (abajo). Fase 3
(`redesign-welcome-phase3`): conexiones entre pasos, buscadores con teclado, canciones con contexto y el cierre con la
estantería (abajo). Plan completo en el `design.md` de la Fase 1. El
flujo nació como «dos puertas» (de ahí los nombres «Puerta 1» y «Puerta 2», que se conservan en código, docs e
historial):

1. **Puerta 1 — "Discos que te definen"** (identidad): *"¿qué música te representa?"*
2. **Paso de artistas — "Artistas a seguir"**: alimenta «De tus artistas» en los
   lanzamientos de Inicio.
3. **Puerta 2 — "Qué suena ahora"** (presente): *"¿qué está pasando contigo
   ahora?"*
4. **Paso de Pendientes — "Para después"**: guardar discos y artistas en Pendientes.

## Estructura de cada paso (Fase 2)

Cada paso es `WelcomeStepLayout`: la **tarea** (buscador y resultados) a la izquierda y un **panel de lo construido** a
la derecha; por debajo de `lg`, el panel va primero. El contenedor de `/welcome` es `max-w-6xl`.

- **Paso 1 — «Tu estantería»** (`WelcomeShelf`): seis huecos que se llenan con la carátula de cada elegido (con «Quitar
  <título>» de 44 px), los vacíos numerados (el 6.º punteado, opcional) y un medidor hacia la sugerencia de 3–5.
- **Pasos 2–4** (`BuiltList`): «Tu radar», «Hoy en tu diario» y «Pendientes», con su acción para deshacer y un vacío
  explícito. Lo registrado y lo guardado muestran la carátula si es un álbum.
- **«Para empezar»** (`WelcomeStarters`, solo en el paso 1 y con el campo vacío): teselas «Añadir <título> de <artista>»
  con `aria-pressed`. Las carga el servidor con `listWelcomeStarters` (`src/services/onboarding/starters.ts`): lo mejor
  valorado de la comunidad entre los álbumes de estudio (`listTopRated`) y, si no llena las 10, la lista curada
  `WELCOME_STARTERS` (`src/lib/config/welcome-starters.ts`) resuelta solo contra el catálogo propio por `mbid`; nunca sale
  a MusicBrainz. Sin ninguno disponible, el bloque se omite.
- **Verbos explícitos** (`ResultRow`): cada resultado lleva un botón «Añadir», «Seguir», «Registrar» o «Guardar» con
  el elemento en su nombre accesible («Añadir In Rainbows · Radiohead · 2007»); tocar el texto no escribe en la cuenta.
  En curso, el botón dice «Guardando…».
- **Indicador navegable**: cuatro botones con la etiqueta del paso y lo hecho en él («3 elegidos», «Sigues a 2»); abrir un
  paso lleva el foco a su título.
- **Barra fija** (`sticky` al pie del flujo, no `fixed`, para no tapar el pie de atribución): Atrás, el estado del paso
  (`aria-live`) y «Siguiente: <paso>», «Saltar este paso» con el paso vacío o «Terminar» en el 4.

## Conexiones entre pasos y teclado (Fase 3)

- **Paso 2 — «De tu estantería»:** con el campo vacío, los artistas principales de los álbumes favoritos que la persona
  aún no sigue (`GET /api/me/onboarding/suggested-artists`, `listShelfArtists`: hasta 8, por cuántos de esos álbumes
  firman; solo lecturas locales). Se piden al mostrarse el paso y de nuevo si cambió la estantería; lo seguido sale.
- **Paso 3 — «¿Uno de tu estantería?»:** con el campo vacío y Álbum, los discos del paso 1 sin registrar, con
  «Registrar».
- **Paso 4 — «Populares que aún no elegiste»:** con el campo vacío y Álbum, las sugerencias «Para empezar» que no están
  en la estantería ni en Pendientes, con «Guardar».
- **Combobox** (`useResultsCombobox`): los cuatro campos son `role="combobox"` con `aria-activedescendant`; ↑/↓
  recorren lo que se ve (resultados o sugerencias del paso), Enter ejecuta la acción del activo y Escape vacía el
  campo. Sin activo, Enter no hace nada: la acción escribe en la cuenta.
- **Canciones con contexto:** cada canción muestra «de <álbum> · <año>» y la carátula de ese álbum (el primero de
  estudio del grupo, o el primero), tomado de `albums` de la búsqueda completa; las sugerencias locales lo reciben
  cuando llega esa búsqueda. La bienvenida busca en modo de elección (`purpose=pick`), que solo trae las apariciones
  que el catálogo ya conoce (sin solicitudes ni escrituras). Una canción que solo llega de MusicBrainz toma el álbum
  de las ediciones que ya trae la búsqueda (`add-pick-song-release-context`): con carátula si ese álbum ya está en el
  catálogo y, si no, **solo texto** (`releaseContext`), sin crear stubs.

## Puerta 1 — los álbumes elegidos se guardan como favoritos

"¿Qué álbumes te definen?" y "¿cuáles son tus álbumes favoritos?" son la misma pregunta
(IQ5): no hay colección temporal aparte. El usuario busca álbumes y elige entre 3 y 5
(tope 6). **Cada álbum es favorito en cuanto se elige** (cambio `redesign-welcome-phase1`; antes la selección vivía
en la pestaña hasta pulsar Terminar y se perdía al cerrarla): el picker llama a `POST /api/me/favorites` sin
audiencia. Ese `POST` alterna: si responde `null`, el álbum ya era favorito y se acaba de quitar, así que vuelve a
llamar para dejarlo como estaba y anota la elección como **preexistente**. «Quitar» borra el favorito
(`DELETE /api/me/favorites`) solo si lo creó la bienvenida; uno preexistente solo sale de la selección. Un doble clic
no repite la solicitud y un fallo se dice como error sin listar la elección. Al cerrar, `POST /api/me/onboarding`
sigue recibiendo los ids y crea los que falten (red de seguridad: una selección guardada en una pestaña abierta antes
de este cambio). En todos los casos:

- se crea el `favorite` de álbum de cada uno que falte, con la audiencia que resuelve
  `resolveNewContentAudience(userId, "favorite")` (preferencia del usuario o, sin ella, `public`),
  la misma de un favorito creado después. Antes se insertaba sin audiencia y la columna caía en su
  `DEFAULT 'followers'`; los favoritos ya sembrados no se reescriben (se cambian desde Favoritos); no se fijan ni se ordenan: se ven en la sección Favoritos del perfil (el cambio
  `simplify-profile-curation` retiró la sección "Álbumes favoritos" y la tabla `user_album_pin`);
- **no** se crea ningún `rating` ("esto me representa" ≠ "5 estrellas");
- **no** se crea ninguna entrada de diario (el onboarding construye identidad, no registra
  consumo).

Los álbumes que definen al usuario se eligen después desde la Tarjeta de Identidad del perfil.

**Búsqueda** (cambio `improve-welcome-onboarding`): usa el mismo motor que el diálogo «Añadir»
(`useTargetSearch`: coincidencias locales primero, búsqueda completa después, con cancelación) y
acota la búsqueda a **álbumes de estudio** (`category=studio`) en sus dos fases: la completa y, desde
`redesign-welcome-phase1`, también las coincidencias locales (`GET /api/search/suggest?…&category=studio`; antes «toto»
mostraba «The Best of Toto» sin rótulo). Sin el filtro, «dark side of the moon» no traía el disco de Pink Floyd entre
33 sencillos y versiones. Cada fila muestra artista, año y —si no es de estudio— el tipo, para distinguir homónimos.
Al elegir un álbum el texto se limpia (salvo que ya se haya escrito otra búsqueda mientras se guardaba) y el foco
vuelve al campo; al llegar al tope el campo desaparece y el foco pasa al aviso «Llegaste al máximo de 6», y al quitar
uno desde ahí vuelve al campo. El ranking de la búsqueda completa sigue sin poner primero al álbum conocido cuando hay
cientos de homónimos, y buscar al artista sin tilde («rosalia») no trae sus discos: trabajo aparte sobre
`catalog-search`.

## Puerta 2 — registrar el presente

El usuario busca un álbum o una canción y, al elegirlo, se crea una **entrada de diario**
con el flujo existente: contexto inferido, audiencia por defecto, **sin pedir reacción ni
impresión** (OQ1 — se agregan después desde el diario, cuando el usuario quiera expresar
algo más). Puede registrar varias. La Puerta 2 por sí sola **no cierra** el onboarding.

Con «Canción» la lista ofrece **todas** las canciones registrables (`purpose: "pick"`), no solo la
primera: antes «Bohemian Rhapsody» ofrecía la versión de Rolf Harris y «Blinding Lights» no dejaba
registrar la de The Weeknd. Lo registrado sale de los resultados y se lista aparte con **Deshacer**
(`DELETE /api/me/diary/{id}`): un clic repetido no duplica la entrada y un clic errado se corrige. Un
fallo de búsqueda se dice como error, nunca como «Sin resultados». Tras registrar, el texto se conserva (suelen
registrarse varias del mismo artista) y el foco vuelve al campo.

## Pantalla de foco

`/welcome` se muestra con navegación reducida (cambio `focus-chrome-on-welcome`, hallazgo 19 de la
auditoría): el **Header** queda en el logo, la salida **«Terminar más tarde»** (Fase 2; las dos llevan a Inicio sin
cerrar el onboarding: lo elegido ya está guardado e Inicio sigue ofreciendo «completar tu perfil musical») y el
selector de idioma, sin buscador, navegación
general, acciones rápidas ni menú de usuario; el **pie** queda en la atribución de fuentes de datos y los
enlaces legales (sin los grupos Explorar, Cuenta, Recursos ni redes). La atribución no se recorta: la
pantalla muestra carátulas y datos de MusicBrainz y del Cover Art Archive, y el pie es donde se cumple
la licencia (`docs/03-data/data-licensing.md`). El criterio es `isFocusRoute`
(`src/lib/focus-routes.ts`, hoy solo `/welcome`); el Header lo aplica por dentro y el layout elige el pie
con `FooterSlot` entre `<Footer>` y `<Footer variant="minimal">`. Un salto al contenido global sigue siendo
un cambio aparte: no hay un `id` común en el `<main>` de las páginas.

## Recargar no pierde el trabajo

El paso actual, los álbumes elegidos, los artistas seguidos, las escuchas registradas y lo guardado en Pendientes (con el id de la
entrada, para poder deshacerlas) se guardan en `sessionStorage` bajo `welcome:<userId>:…`
(`src/lib/session-state.ts`, cambio `harden-welcome-flow`): recargar la pestaña no devuelve al paso 1 ni
permite registrar de nuevo la misma escucha. Se hidrata tras el primer render, un valor con otra forma
se descarta, sin almacenamiento el flujo sigue en memoria, otra cuenta en la misma pestaña empieza de
cero y todo se borra al cerrar el onboarding. Como el servidor solo conoce el paso 1 vacío, hasta leer lo
guardado el flujo muestra un **marcador de posición** de alto estable (`aria-busy`) y los pasos montados pero
ocultos (`useSessionState` devuelve `hydrated`): antes se pintaba «Paso 1 de 4, 0 álbumes» y luego saltaba al paso
guardado, y lo tocado en ese intervalo caía en otro paso. Lo que guarda la pestaña es la **vista** del flujo; los
datos ya están en la base desde que se eligen.

Al cambiar de paso, el foco va al título del paso nuevo (el botón pulsado puede desaparecer, como «Atrás» en el
paso 1).

## Paso de artistas

El usuario busca artistas y, al elegir uno, lo sigue de inmediato (`PUT /api/artists/{id}/follow`,
idempotente y sin tope). Lo seguido sale de los resultados y se lista aparte con «Dejar de seguir»
(`DELETE`), igual que la Puerta 2 con «Deshacer»; un clic repetido no repite la solicitud. No pide
mínimo ni máximo y no cierra el onboarding. Un seguimiento fallido se dice como error y no se lista. Si mientras
se confirma el seguimiento se escribe otra búsqueda, el campo la conserva (antes se vaciaba al confirmarse).

## Paso de Pendientes

Busca álbumes o artistas (un tipo por búsqueda, mismo conmutador y motor que la Puerta 2) y, al elegir
uno, lo guarda en Pendientes (Want to Listen; `POST /api/me/want-to-listen`). Lo guardado sale de los
resultados y se lista aparte con «Quitar» (`DELETE`). Es una lista **solo del usuario** (no tiene
audiencia) y el paso lo dice. El `POST` es un *toggle* —repetir quita—: por eso el picker oculta lo ya
guardado, protege el doble clic y, si la respuesta es `null` (el objetivo ya estaba y se acaba de quitar),
vuelve a llamar para dejarlo guardado. Sin mínimo ni máximo; no cierra el onboarding. Se conserva al
recargar como los demás pasos (`welcome:<userId>:wanted`). Un álbum elegido en el paso 1 aparece en los resultados
como «Ya es favorito», sin acción; lo registrado hoy en el paso 3 sí se puede guardar (volver a escucharlo es
legítimo). Como en el paso de artistas, el texto escrito durante un guardado se conserva.

## Aviso de audiencia

Los pasos de álbumes y de escucha dicen con quién se comparte lo que se elige («Visibilidad de tus
favoritos: Todos», «Visibilidad de tu diario: Solo tú») y enlazan a Privacidad y audiencia en
una pestaña nueva (no pierde lo elegido). La página resuelve las audiencias en el servidor con
`resolveNewContentAudience`, la misma función que usan los servicios al crear contenido, así que el
aviso nunca contradice lo que se guarda. El paso de artistas aclara que seguir puede aparecer en la
actividad según la privacidad del perfil.

## Salida y resumen

Desde la Fase 2 hay **una sola salida antes del final**: «Terminar más tarde» en la cabecera, que lleva a Inicio sin
cerrar el onboarding (no llama a la API). Solo se ofrece mientras el onboarding sigue abierto: al mostrarse el resumen,
`WelcomeFlow` avisa a la cabecera con `setWelcomeClosed` (`src/lib/welcome-exit.ts`, estado del cliente; el Header vive en el
layout y decide su variante por la ruta) y la cabecera queda en el logo y el idioma (cambio `hide-welcome-exit-after-closing`).
«Saltar por ahora» y «Terminar ahora» desaparecieron. El onboarding se cierra
solo con **«Terminar» en el paso 4**; cerrar sin hacer nada sigue siendo posible saltando los pasos. Tras el cierre
(`POST /api/me/onboarding`) se muestra el **resumen** (`WelcomeSummary`, cierre de «C» desde `redesign-welcome-phase3`):
«Todo listo» con la **estantería en abanico** (hasta 5 carátulas de lo elegido, decorativas, ocultas a lectores, con
una entrada solo de opacidad bajo `motion-safe`), las **cifras** de lo hecho (favoritos, artistas seguidos, escuchas,
Pendientes; solo las mayores que cero), una **única acción principal**, «Ir a Inicio», y «Ver mi perfil»
(`/users/<usuario>`) como secundaria; después, la lista «También puedes»: «Elegir tus géneros» (Ajustes → Perfil) y
«Valorar un disco» (buscador de álbumes) **siempre** —antes solo si no había escuchas, una condición sin relación con
valorar—, y luego Explorar (si `EXPLORE_ENABLED` lo permite) y Buscar gente. Los géneros y la valoración no son pasos
del flujo: con ellos serían seis y duplicarían pantallas que ya existen. Es estado del cliente, sin ruta propia: recargar redirige a Inicio.

**«Terminar» fija `onboarded_at`** aunque no se haya hecho nada. Salir sin cerrar es posible porque, desde
`redesign-welcome-phase1`, Google solo desvía a `/welcome` tras el alta (ver «Una sola vez»): un `onboarded_at` nulo ya
no devuelve a la persona al flujo en cada inicio de sesión.

## Una sola vez

`app_user.onboarded_at` (nulo = pendiente). Se fija al **completar o saltar** el flujo,
mediante `POST /api/me/onboarding` (que también crea los favoritos de la Puerta 1 que falten).
Mientras sea nulo:

- la redirección post-**alta** (formulario local y Google) lleva a `/welcome`; un **login** posterior va al destino
  habitual (Inicio), también con Google desde `redesign-welcome-phase1` (`resolveOrCreateOAuthUserOutcome` dice si
  creó la cuenta);
- Inicio ofrece "completar tu perfil musical" → `/welcome` en su cabecera: en la bienvenida de una cuenta sin
  actividad y, desde `redesign-welcome-phase1`, también con actividad («Tu bienvenida quedó a medias: puedes
  completar tu perfil musical»). Antes solo se ofrecía sin actividad, y el paso 3 crea escuchas: quien registraba
  una y salía se quedaba sin camino de vuelta.

Una vez fijado, `/welcome` redirige a Inicio y los dos accesos anteriores desaparecen. Los
usuarios que ya existían cuando se introdujo la capacidad quedaron marcados como
onboardeados (`onboarded_at = created_at`): nunca ven `/welcome`.

`POST /api/me/onboarding` es idempotente: llamarlo para un usuario ya onboardeado devuelve
`200` sin re-sembrar ni re-marcar.

## Aviso de verificación de email en bienvenida

Si el usuario recién registrado tiene el email sin verificar (`email_verified_at` nulo),
`/welcome` muestra un aviso discreto antes del primer paso. El aviso explica que la
cuenta puede usarse antes de verificar, ofrece reenviar el enlace de verificación y no
bloquea el onboarding. Desde la Fase 2 es una **franja de una línea** antes del título (`EmailVerificationNotice`
variante `strip`: «Confirma tu email · …» y «Reenviar enlace»), para que no compita con el título ni empuje los pasos. El usuario puede completar o saltar el flujo normalmente. Ver
`docs/02-architecture/auth.md` sección 9 para el detalle del modo soft.

## Distinto del onboarding social de Inicio

`AuthenticatedHome` ya muestra un bloque de onboarding **social** (`OnboardingPrompt`)
cuando el usuario no sigue a nadie: buscar gente, explorar listas públicas, registrar la
primera escucha. Ese bloque se conserva y es otra preocupación:

| | Onboarding guiado (`/welcome`) | Bloque social de Inicio |
|---|---|---|
| Pregunta | "¿quién sos musicalmente?" | "¿con quién te conectás?" |
| Se muestra | una vez, tras el alta | mientras no sigas a nadie |
| Escribe | Favoritos de álbum / seguimientos de artista / entrada de diario | nada (solo enlaces) |

## Modelo de datos

| Tabla / columna | Qué |
|---|---|
| `app_user.onboarded_at` | `TIMESTAMPTZ` nullable (migración 0020). Nulo = onboarding pendiente. Se fija al completar o saltar `/welcome`. |
| `favorite` | Escrito por la Puerta 1 (`seedFavoriteAlbums`, solo crea los que faltan). Sin cambios de esquema. |
| `listen_entry` | Escrito por la Puerta 2 (reusa `createListenEntry`). Sin cambios de esquema. |

## Móvil y accesibilidad

Controles de 44 px de alto y campos de 16 px en móvil (iOS hace zoom con menos). Las carátulas de las
listas de resultados son decorativas y se ocultan a los lectores de pantalla (cada una era una región
`status` vacía); el estado de la búsqueda y el contador de elegidos se anuncian (`aria-live`); «Quitar» y
«Deshacer» nombran el elemento.
