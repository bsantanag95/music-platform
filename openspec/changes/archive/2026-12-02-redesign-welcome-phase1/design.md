## Context

`/welcome` es un asistente de cuatro pasos (`WelcomeFlow`): álbumes que te definen (Puerta 1), artistas a seguir, qué estás escuchando
(Puerta 2) y Pendientes. Los pasos 2–4 escriben en la base en el momento; el paso 1 guarda su selección en `sessionStorage`
(`welcome:<userId>:albums`) y crea los favoritos al cerrar, con `POST /api/me/onboarding`. La auditoría del 2026-12-01 (cuenta
`audit_welcome_1201`, BD `music_platform_scratch`, informe y mockups en `mockups/welcome-2026-12/`) verificó en la base que lo que se guarda es
correcto (audiencias incluidas), pero encontró once fallos y comparó tres direcciones: **A · Guía afinada**, B · Perfil en vivo y C · Una
pregunta a la vez. Se eligió **A con el cierre de C**. Decisiones tomadas con el usuario el mismo día:

1. **Favoritos al instante**, como los demás pasos; quitar de la selección borra el favorito solo si lo creó la bienvenida.
2. **Sugerencias «Para empezar» (Fase 2):** lo más valorado de la comunidad (`listTopRated`, ya usado en Inicio) y, si no alcanza, una lista
   curada en configuración, como las carátulas del hero.
3. **«Terminar más tarde» (Fase 2) sale sin cerrar:** el onboarding queda pendiente e Inicio ofrece retomarlo. Para que eso no devuelva a
   `/welcome` en cada login con Google, el callback desvía solo tras el alta (esta fase).

## Plan en tres fases

| Fase | Cambio | Alcance |
| --- | --- | --- |
| 1 | `redesign-welcome-phase1` (este) | Sin cambio visual. Favoritos al instante; enlace a la bienvenida desde Inicio también con actividad; Google desvía a `/welcome` solo tras el alta; `category` en las sugerencias locales; no vaciar el campo si cambió durante un guardado; foco; marcador de posición hasta hidratar; Pendientes marca los favoritos recién elegidos; textos y docs. |
| 2 | `redesign-welcome-phase2` | Estructura de A (`mockups/welcome-2026-12/a-guia.html`): cada paso a dos columnas — tarea a la izquierda (buscador + **sugerencias «Para empezar»** con carátula: comunidad con respaldo curado en `src/lib/config/`) y **panel lateral** de lo construido a la derecha («Tu estantería» con 6 huecos y medidor 3–5, «Tu radar», «Hoy en tu diario», «Pendientes»); en móvil el panel va arriba. **Verbos explícitos** en cada resultado (Añadir, Seguir, Registrar, Guardar) con el estado en la misma fila. **Stepper navegable** con conteos y etiquetas claras («Discos que te definen», «Artistas a seguir», «Qué suena ahora», «Para después»). **Barra fija** con Atrás, estado y «Siguiente: <paso> →»; «Saltar este paso» solo sin contenido. **«Terminar más tarde»** en la cabecera de foco, que sale sin cerrar (reemplaza «Saltar por ahora»/«Terminar ahora»); el último paso cierra con «Terminar». Aviso de email como franja fina bajo la cabecera. «Quitar» deja de ir en rojo. |
| 3 | `redesign-welcome-phase3` | Conexiones y cierre: el paso 2 empieza por **los artistas de tu estantería**; el 3 ofrece **registrar uno de tus discos** antes de buscar; el 4 sugiere populares que aún no elegiste. Los cuatro buscadores pasan a **combobox con ↑↓, Enter y Escape**, como el del Header. Canciones con álbum y año para distinguir versiones. **Cierre de C** (`c-una-pregunta.html?i=4`): «Todo listo» con la estantería en abanico, conteos, «Ir a Inicio» como acción principal y «Ver mi perfil»; «También puedes» sin depender de si hubo escuchas. |

Cada fase se archiva, se fusiona y se publica antes de abrir la siguiente.

## Goals / Non-Goals

**Goals:**
- Ninguna elección se pierde al cerrar la pestaña, salir a Inicio o recargar; siempre hay vuelta a la bienvenida mientras esté pendiente.
- Los buscadores respetan su filtro, no borran texto ajeno ni pierden el foco.
- Sin esquema nuevo ni dependencias; la apariencia no cambia.

**Non-Goals:**
- Todo lo visual (Fase 2) y las conexiones entre pasos, el teclado de los combobox y el cierre (Fase 3).
- La búsqueda por nombre de artista sin tilde y los resultados sin artista o duplicados (auditoría, bugs 7 y 9): son de `catalog-search` y
  van en un cambio aparte.

## Decisions

### Favoritos al instante con el endpoint existente

El paso 1 usa `POST /api/me/favorites` (alterna) sin audiencia: el servicio resuelve la audiencia por defecto con la misma regla que hoy usa
`seedFavoriteAlbums`. Como el `POST` alterna, si responde `null` el álbum ya era favorito y se acaba de quitar: el picker vuelve a llamar para
dejarlo como estaba y anota la elección como **preexistente** (mismo patrón que `WantToListenPicker`). «Quitar» llama a
`DELETE /api/me/favorites` solo para elecciones creadas por la bienvenida; las preexistentes solo salen de la selección. La forma guardada en
`sessionStorage` suma `preexisting: boolean`; un valor antiguo sin ese campo se lee como «aún no creado» y Terminar lo crea, porque
`POST /api/me/onboarding` sigue recibiendo los ids y creando los que falten (idempotente). Un doble clic no repite la solicitud (`inFlight`).
Alternativa descartada: borrador en el servidor (estado nuevo en la base para algo que el endpoint de favoritos ya resuelve).

### Vuelta a la bienvenida desde Inicio

`SignedInHero` muestra hoy el enlace solo dentro de la bienvenida de una cuenta sin actividad (`isNew`). Con actividad, la cabecera suma una línea
en prosa bajo la ayuda del campo («Tu bienvenida quedó a medias: completa tu perfil musical») mientras `onboardingPending`. Sin bloque nuevo ni
caja: cumple la regla de `home` de no poner un enlace suelto fuera de la cabecera.

### Google solo desvía tras el alta

`resolveOrCreateOAuthUser` informa si creó la cuenta. El callback usa `/welcome` solo en ese caso (y sin intención de Lámina o discografía); un
login posterior va a Inicio aunque `onboarded_at` sea nula. Elimina el motivo por el que «Saltar» tenía que fijar `onboarded_at` y permite que
la Fase 2 salga sin cerrar. El formulario local ya se comporta así (alta → `/welcome`, login → `/`).

### Categoría en las sugerencias

`GET /api/search/suggest` acepta `category` (`studio`, `single_ep`, `compilation`, `live_other`) solo con `type=album`; otro valor o tipo → `400`
`VALIDATION_ERROR`. Cada sugerencia de álbum suma `category`. `useTargetSearch` pasa la categoría también a la fase local, y la categoría
local permite rotular sencillos y recopilaciones en los pasos 3 y 4. Contrato actualizado en `docs/04-api/contracts.md`; el Header y `/search`
no envían `category` y no cambian.

### Conservar lo escrito durante un guardado

Seguir, guardar y registrar recuerdan la consulta del momento del clic; al terminar, el campo se vacía solo si su texto sigue siendo el mismo.
Registrar (paso 3) mantiene su comportamiento de no vaciar, pero devuelve el foco al campo.

### Foco

- Tras elegir, seguir, registrar o guardar: al campo de su paso (el paso 3 suma `inputRef`).
- Al llegar a 6 álbumes, el campo se desmonta: el foco va al aviso «Llegaste al máximo de 6», enfocable con `tabIndex={-1}`. Al quitar desde el
  tope, el campo reaparece y recibe el foco tras el render (efecto que observa el cambio de tope, no `inputRef` en el clic).
- Al cambiar de paso: al título del paso nuevo (`tabIndex={-1}`), además del desplazamiento actual.

### Marcador de posición hasta hidratar

`useSessionState` devuelve también `hydrated`. `WelcomeFlow` no pinta el indicador ni los pasos hasta que el paso guardado esté leído: muestra un
bloque de altura estable con `aria-busy`. Elimina el «Paso 1 de 4, 0 álbumes → Paso 4» y que algo escrito en ese intervalo caiga en otro paso.
Alternativa descartada: guardar el paso en una cookie para que lo lea el servidor (más superficie para un intervalo de milisegundos en producción).

### Pendientes y favoritos

`WantToListenPicker` recibe los ids elegidos en el paso 1; un resultado de álbum con ese id muestra «Ya es favorito» sin botón. No se impide
guardar en Pendientes algo registrado hoy en el paso 3 (escucharlo de nuevo después es legítimo).

## Risks / Trade-offs

- [Un favorito creado al elegir aparece en el perfil antes de terminar] → Es el comportamiento de los demás pasos y lo que pide la decisión 1; si
  la persona abandona, conserva lo que eligió.
- [Quitar un favorito preexistente desde la bienvenida no lo borra] → Es intencional: la bienvenida no deshace lo que la persona hizo antes; se
  gestiona desde Favoritos.
- [Cuentas con onboarding pendiente que entran con Google dejan de ver `/welcome` al iniciar sesión] → Inicio ofrece el enlace en la cabecera;
  `smoke-test-google-oauth.ts` cubre alta nueva e identidad existente.
- [`category` nuevo en el endpoint de sugerencias] → Parámetro opcional; respuesta con un campo más; sin cambios para Header y `/search`.

## Migration Plan

Sin migraciones. Las selecciones del paso 1 guardadas en pestañas abiertas antes del despliegue se crean al terminar, como hoy.

## Open Questions

_(ninguna)_
