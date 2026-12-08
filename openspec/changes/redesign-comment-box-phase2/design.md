## Context

Tras la Fase 1, `Comments` (`src/components/social/Comments.tsx`) pinta cada comentario con `CommentRow`, pero el resto de la sección
sigue como antes:

- Con sesión, un `<form>` siempre abierto: rótulo visible «Comentario», `textarea` de 4 filas, en artista un `<select>` de tema con su
  rótulo «Tema», y «Publicar comentario». El error de publicar va en el `errorCode` de la sección, entre el formulario y la lista.
- Sin sesión, un enlace «Inicia sesión para comentar» (`/auth/login`, sin retorno) arriba de la lista; sin comentarios, una sola frase
  «Todavía no hay comentarios. Inicia sesión para comentar» (`modernize-album-page-phase3`, requisito de `album-page-layout`).
- Vacío con sesión, «Todavía no hay comentarios.» (o el texto propio del tema activo). En artista, los chips de filtro se ven siempre.

El login no tiene un retorno genérico. Lo que existe es una **intención** cerrada (`BuildIntent` en `src/lib/laminas/intent.ts`, ADR
0052, 0054 y 0055): el cliente solo aporta un identificador (`lamina`, `discografia`, `anio`), el destino lo arma el servidor con la
persona ya autenticada, y viaja por login, registro y Google (en la cookie del flujo, revalidada con `normalizeBuildIntent`).

## Plan en tres fases

| Fase | Cambio | Alcance |
| --- | --- | --- |
| 1 | `redesign-comment-box-phase1` (en `main`) | Fila del comentario, una fila de acciones con «⋯», `ConfirmDialog`, errores en la fila, respuestas compactas, `user.avatarUrl`. |
| 2 | `redesign-comment-box-phase2` (este) | Formulario plegado con pregunta por página, pastillas de tema, contador, Directrices, `Ctrl/⌘+Enter`, error en el formulario; invitación «Únete a la conversación» con iniciar sesión y crear cuenta; intención «comentar» para volver al formulario tras autenticarse; estado vacío con los temas como atajos; chips ocultos sin comentarios. |
| 3 | `redesign-comment-box-phase3` | API: total y conteo por tema («Comentarios · N», cifras en los chips, chips ocultos si todo cae en un tema), orden «Más apreciados», bloque «Comunidad» de álbum y canción contando comentarios, valoración del autor visible solo si quien mira ya puede verla (regla a confirmar al abrir la fase). Revisión final en 1440/1024/820/390. |

## Goals / Non-Goals

**Goals:**
- Que escribir empiece con una pregunta sobre la página y no con un formulario de cuatro filas.
- Que quien no tiene sesión entienda qué gana con una cuenta y pueda crearla, y vuelva al formulario de esa misma página.
- Que una sección vacía invite a escribir y, en artista, sugiera de qué hablar.
- Sin cambios en la API de comentarios, sin esquema nuevo, sin dependencias nuevas y sin un `?next=` libre (redirección abierta).

**Non-Goals:**
- Conteos, orden por likes, bloque «Comunidad», valoración del autor (Fase 3).
- Borradores guardados entre visitas, menciones, formato o vista previa del texto.
- Cambiar el formulario de respuesta del hilo (sigue como en la Fase 1).
- La intención «comentar» desde otras superficies (feed, comentarios populares): solo la usa la sección de comentarios.

## Decisions

### D1. `CommentComposer` con dos estados, plegado y abierto
Componente cliente propio, con `Comments` como dueño del estado de la lista. Plegado: una fila con el avatar de quien mira (36 px, como la
fila de comentario) y un botón con apariencia de campo que muestra la pregunta (`aria-expanded="false"`, rótulo accesible «Escribir un
comentario»). Abrirlo (clic, `Enter`/`Espacio`, la intención `#comentar` o un atajo de tema) lo reemplaza por el formulario y enfoca el
`textarea`. *Alternativa descartada:* un `textarea` de una fila que crece al enfocar; con lectores de pantalla el foco caería en un campo
cuyo formulario todavía no existe (temas, publicar).

Abierto: `textarea` con rótulo `sr-only`, `placeholder` con la misma pregunta, altura automática de 3 a 12 filas (por `scrollHeight`,
sin dependencia). Debajo, una barra que se envuelve en móvil: pastillas de tema (artista), contador, enlace «Directrices» (`/guidelines`,
misma pestaña), «Cancelar» y «Publicar».

- **Contador:** `n / 5000` en `font-data`, `aria-live="polite"` solo al cruzar 4500 y 5000 (no en cada tecla); en ámbar desde 4500. El
  `maxLength` sigue en 5000.
- **Publicar:** deshabilitado con texto vacío o solo espacios; `Ctrl+Enter` o `⌘+Enter` publica. Al terminar: el texto se vacía, el
  formulario se pliega, el comentario nuevo aparece arriba y un `role="status"` dice «Comentario publicado»; el foco va a la fila nueva
  (`li` con `tabIndex=-1`, ya existe).
- **Error:** el código de error de publicar se muestra con `role="alert"` dentro del formulario, bajo la barra; el texto no se pierde.
- **Cancelar:** sin texto, pliega y devuelve el foco al campo plegado. Con texto, `ConfirmDialog` («¿Descartar el comentario?»,
  «Descartar»/«Seguir escribiendo», `danger`); al confirmar se vacía y pliega. `Escape` dentro del `textarea` equivale a «Cancelar».

### D2. La pregunta depende de la página
`Comments` recibe `targetName` (nombre del artista o título del álbum o la canción, ya cargado por cada página). Claves:
`composerPrompt.artist` («¿Qué le dirías a alguien que llega a {name}?»), `composerPrompt.album` y `composerPrompt.song` («¿Qué te parece
{name}?»). Sin `targetName` (por si otra superficie monta `Comments`), «Escribe un comentario».

### D3. Pastillas de tema como `radiogroup`
Las cuatro pastillas reemplazan al `<select>`: `role="radiogroup"` rotulado «Tema», cada una `role="radio"` con `aria-checked`, foco
itinerante (`tabIndex` 0 solo en la elegida) y flechas izquierda/derecha. Arrancan en el chip activo o en General (regla actual de
`artist-comment-topics`). Comparten estilo con los chips de filtro, en tamaño menor.

### D4. `viewer` desde la sesión, sin consulta repetida
Las páginas ya resuelven la sesión. Pasan `viewer = { username, name, avatarUrl }` a `Comments`; el avatar sale de
`resolveImageUrl(session.user.avatarImageId)`, el mismo que usa `src/app/[locale]/layout.tsx`. Se envuelve en un helper con `cache()` de
React (`getSessionAvatarUrl`) usado por el layout y por las tres páginas, así el render hace una sola consulta. `viewer` reemplaza la
necesidad de `authenticated`/`userId` para el formulario, pero esas props se conservan (las usa `CommentRow`).

### D5. Invitación sin sesión: un solo bloque
`CommentsInvite` reemplaza al enlace y a la frase única. Bloque con borde fino (no tarjeta llena), en dos columnas desde `sm`: a la
izquierda «Únete a la conversación» y la línea de por qué; a la derecha «Iniciar sesión» (secundario) y «Crear cuenta» (ámbar). Sin
comentarios, la línea empieza por «Todavía no hay comentarios.» y el bloque ocupa el lugar del estado vacío: sigue habiendo una sola
invitación por sección, como exige `album-page-layout`. Con comentarios, va arriba de la lista. Los enlaces se construyen con
`buildIntentAuthHref` y la intención «comentar».

### D6. Intención «comentar» (ADR 0076)
Cuarta forma de `BuildIntent`: `{ kind: "comment"; target: "artist" | "album" | "song"; id: string }`, parámetro
`comentar=<tipo>:<uuid>` (`album:5e0c…`). `parseBuildIntent` acepta solo esos tres tipos y un UUID válido; cualquier otra cosa se
descarta. Prioridad: Lámina, discografía, año, comentario (es la menos específica). Destino: `/artist/<id>#comentar`,
`/album/<id>#comentar` o `/song/<id>#comentar`; la redirección canónica por slug (308) conserva el fragmento en el navegador. Viaja en el
estado del flujo de Google como las otras y se revalida con `normalizeBuildIntent`. Manda sobre `onboarded_at` nula, como las demás.

`Comments`, al montarse con sesión y `location.hash === "#comentar"`, abre el formulario, lo lleva a la vista y lo enfoca, y limpia el
fragmento con `history.replaceState` para que recargar no lo reabra. *Alternativa descartada:* `?next=<ruta>` validado por prefijo; es
más general pero abre la puerta a redirecciones abiertas y rompe la regla de los ADR anteriores (el cliente solo aporta identificadores).

El módulo sigue en `src/lib/laminas/intent.ts` para no duplicar el transporte; el nombre `BuildIntent` queda, con un comentario que dice
que también cubre «comentar».

### D7. Estado vacío
- **Con sesión, sin filtro, sin comentarios:** bajo el formulario plegado, «Todavía no hay comentarios» (`font-display`) y una línea
  («El primer comentario marca el tono.» en álbum y canción; «¿Por dónde empezarías? ¿Qué disco está infravalorado?» en artista).
- **Artista:** además, una lista de los cuatro temas con su descripción (de la dirección B: «Para empezar · Por dónde entrar a su
  música», «Álbumes · Discos, ediciones, comparaciones», «Canciones · Temas, versiones, letras», «General · Conciertos, historia, todo lo
  demás»). Cada uno es un botón que abre el formulario con ese tema elegido.
- **Tema activo sin comentarios:** el texto propio del tema (`topicEmpty.*`, ya existe) y los chips siguen visibles.
- **Chips de filtro:** se ocultan cuando el filtro es «Todos» y la lista está vacía. Con comentarios, siguen como hoy (la Fase 3 los
  oculta si todo cae en un tema, con los conteos).

## Risks / Trade-offs

- **Un clic más para escribir** → el campo plegado ya muestra la pregunta y abrirlo enfoca el texto; la intención `#comentar` lo abre
  sola al volver del login. En la auditoría el formulario abierto empujaba los comentarios medio viewport hacia abajo en móvil.
- **Intención nueva en un módulo de Láminas** → se acepta para reutilizar el transporte probado (registro, login, Google); el ADR 0076
  lo deja escrito y los tests de `intent.ts` cubren la forma nueva.
- **Pérdida de texto al cancelar** → confirmación con texto escrito; navegar fuera de la página sigue perdiendo el borrador (no
  guardamos borradores, Non-Goal).
- **Fragmento perdido en la redirección canónica** → los navegadores conservan el fragmento en una redirección 3xx sin `Location` con
  fragmento propio; se verifica en el navegador con un id no canónico.

## Migration Plan

Sin migración ni datos nuevos. La intención nueva es aditiva: un enlace viejo sin `comentar` se comporta como hoy. Revertir el commit
basta.
