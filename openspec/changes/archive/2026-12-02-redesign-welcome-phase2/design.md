## Context

Fase 2 del plan de `redesign-welcome-phase1` (ver su `design.md` archivado en
`openspec/changes/archive/2026-12-02-redesign-welcome-phase1/`). Tras la Fase 1, los cuatro pasos escriben en el momento, el progreso de la
vista vive en `sessionStorage`, Google solo desvía a `/welcome` tras el alta e Inicio ofrece retomar la bienvenida mientras esté pendiente.
Eso permite ahora la salida «Terminar más tarde» sin cerrar. La referencia visual es `mockups/welcome-2026-12/a-guia.html` (capturas
`shots/a-paso1.png`, `a-paso2.png`, `a-busqueda.png`, `movil-tres.png`).

Decisiones ya tomadas con el usuario (2026-12-01): dirección A con el cierre de C; sugerencias de la comunidad con respaldo curado; «Terminar
más tarde» sale sin cerrar. Tipografías y tokens actuales.

## Goals / Non-Goals

**Goals:** empezar sin escribir en el paso 1; ver lo construido en cada paso; ninguna escritura sin verbo; una sola salida; móvil de 375 px
sin desbordes, con lo construido arriba y la barra fija sin tapar el último resultado.

**Non-Goals:** todo lo de la Fase 3 (conexiones entre pasos, combobox con teclado, canciones con contexto, cierre en abanico); API nueva.

## Decisions

### Estructura: `WelcomeStepLayout`

Cada picker deja de ser una tarjeta única y se compone con `WelcomeStepLayout` (`task` + `panel`): `lg:grid-cols-[7fr_5fr]` en
escritorio; en móvil, una columna con el **panel primero** (lo construido arriba, como en el mockup). El contenedor de `/welcome` pasa de
`max-w-3xl` a `max-w-6xl`. El título del paso (`h2`, destino del foco al cambiar de paso desde la Fase 1) queda en la columna de la tarea.

### Panel de lo construido

- **Paso 1 — «Tu estantería»** (`WelcomeShelf`): 6 huecos en cuadrícula de 3 (2 filas); cada elegido muestra su carátula
  (`ReleaseGroupCover`, con la carátula que ya guarda la elección) con el título encima y un botón «Quitar <título>» de 44 px; los huecos
  vacíos van numerados y el 6.º punteado (opcional). Debajo, un medidor 0–5 y el aviso de audiencia de favoritos. Al llegar a 6 el aviso del
  máximo sigue siendo el destino del foco (Fase 1).
- **Pasos 2–4:** la lista actual de seguidos / registrados / guardados, con sus acciones «Dejar de seguir», «Deshacer», «Quitar», y un
  vacío explícito («Aún no sigues a nadie»). Las carátulas aparecen en los pasos 3 y 4 cuando el objetivo es un álbum.

### «Para empezar» (paso 1)

Servicio `listWelcomeStarters(limit = 10)` en `src/services/onboarding/starters.ts`: `listTopRated(limit, category = 'studio')` y, si
devuelve menos de `limit`, completa con la lista curada `WELCOME_STARTERS` (mbids de release-groups de estudio, variados en género y época)
resueltos **solo contra la base local** por `mbid`; los que no estén cacheados se omiten. Sin duplicados y en ese orden. La página lo carga en
el servidor junto con las audiencias y lo pasa a `WelcomeFlow`. Se muestra solo mientras el campo está vacío; al escribir, los resultados
ocupan su lugar. Cada tesela es un botón «Añadir <título> de <artista>» con `aria-pressed`; elegir usa el mismo `pick` del picker (favorito
al instante). Con la lista vacía (catálogo vacío), el bloque no se pinta.

Alternativa descartada: sugerencias por género (dirección C): exige un paso de géneros y datos por género que no existen.

### Verbos explícitos

Las filas de resultado pasan a `grid-cols-[auto_1fr_auto]`: carátula, texto y un botón con el verbo («Añadir», «Seguir», «Registrar»,
«Guardar»), con nombre accesible que incluye el título. El texto de la fila deja de ser clicable. Con la acción en curso el botón muestra
«Guardando…» y queda deshabilitado (el `inFlight` existente). Lo ya hecho sale de los resultados, como hoy.

### Stepper navegable y barra fija

`WelcomeStepper`: cuatro botones (no `li` decorativos) con `aria-current="step"`, «N de 4», la etiqueta nueva y el conteo del paso; ir a
cualquier paso usa el mismo `goTo` (foco al título). `WelcomeActionBar`: `sticky bottom-0` dentro del flujo (no `fixed`, para no tapar el
pie de atribución) con fondo translúcido; Atrás (si no es el paso 1), un mensaje de estado `aria-live` y el botón principal «Siguiente:
<paso>» o «Saltar este paso» (si el paso está vacío) o «Terminar» (paso 4). Se añade `scroll-padding-bottom` para que el último resultado
enfocado no quede bajo la barra.

### Salida única «Terminar más tarde»

La variante de foco del Header suma un enlace «Terminar más tarde» a Inicio entre el logo y el idioma. No llama a la API: el onboarding sigue
pendiente e Inicio ofrece retomarlo. Se quitan «Saltar por ahora» y «Terminar ahora» del flujo. Cerrar sin hacer nada sigue siendo posible:
saltar los pasos y «Terminar» en el 4.

### Aviso de email en franja

`EmailVerificationNotice` suma la variante `strip`: una línea bajo la cabecera, a todo el ancho del contenedor, con «Confirma tu email · te
ayuda a recuperar la cuenta. Puedes seguir sin hacerlo.» y «Reenviar enlace». La página la usa en lugar de `welcome`. Cumple el requisito
de no empujar el primer campo fuera de la pantalla en móvil con más margen.

## Risks / Trade-offs

- [`listTopRated` vacío en instalaciones pequeñas] → respaldo curado; si tampoco hay ninguno en caché, el bloque se omite y el paso funciona
  como hoy.
- [Una tesela elige con un toque = escribe en la cuenta] → la tesela es un botón con verbo («Añadir …») y el resultado se ve de inmediato en
  la estantería, con «Quitar» al lado.
- [Salir sin cerrar deja `onboarded_at` nula para siempre si la persona no vuelve] → es lo decidido: Inicio ofrece retomarla; el alta por
  Google ya no fuerza `/welcome` en cada login (Fase 1).
- [Muchos cambios de DOM rompen tests por texto/rol] → se actualizan los tests de los pickers y del flujo en el mismo cambio.

## Migration Plan

Sin migraciones. Lo guardado en `sessionStorage` mantiene su forma.

## Open Questions

_(ninguna)_
