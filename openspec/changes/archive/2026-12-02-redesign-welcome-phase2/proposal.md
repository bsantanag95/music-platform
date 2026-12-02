## Why

La Fase 1 (`redesign-welcome-phase1`, archivada) dejó la bienvenida sin perder trabajo y con buscadores correctos, pero la experiencia
sigue siendo la que señaló la auditoría del 2026-12-01 (`mockups/welcome-2026-12/`): cada paso **arranca en frío** (un campo vacío, ni un
disco a la vista), **tocar una fila ya escribe** en la cuenta sin un verbo visible, lo elegido se apila en filas a todo el ancho y empuja el
buscador, el progreso no se puede navegar, conviven **dos «Saltar»** con significados distintos y el aviso de email compite con el título.
Esta es la **Fase 2 de tres**: la estructura de la dirección elegida, **A · Guía afinada** (`mockups/welcome-2026-12/a-guia.html`).

## What Changes

- **Cada paso a dos columnas** (una debajo de la otra en móvil, con lo construido arriba): a la izquierda la tarea (buscador y resultados),
  a la derecha un **panel de lo construido**: «Tu estantería» (6 huecos con carátula y un medidor de 3–5) en el paso 1, «Tu radar» en el 2,
  «Hoy en tu diario» en el 3 y «Pendientes» en el 4. Las listas de elegidos, seguidos, registrados y guardados se mudan a ese panel.
- **«Para empezar» en el paso 1:** antes de escribir, una cuadrícula de álbumes de estudio con carátula para elegir con un toque: lo mejor
  valorado de la comunidad (`listTopRated`) y, si no alcanza, una **lista curada** en `src/lib/config/welcome-starters.ts` (solo los que
  ya estén en el catálogo local; nunca se pide nada a MusicBrainz al pintar).
- **Verbos explícitos:** cada resultado lleva su acción con nombre —«Añadir», «Seguir», «Registrar», «Guardar»— y su estado en la misma
  fila; tocar el título deja de escribir en la cuenta.
- **Stepper navegable** con conteos («3 elegidos», «Sigues a 2») y etiquetas claras: «Discos que te definen», «Artistas a seguir», «Qué
  suena ahora», «Para después».
- **Barra de acciones fija** al pie: Atrás, el estado del paso y «Siguiente: <paso> →»; «Saltar este paso» solo con el paso vacío; el
  último paso cierra con «Terminar».
- **Una sola salida: «Terminar más tarde»** en la cabecera de foco, que lleva a Inicio **sin cerrar** el onboarding (Inicio ofrece
  retomarlo, Fase 1). Desaparecen «Saltar por ahora» y «Terminar ahora».
- **Aviso de email como franja fina** bajo la cabecera, en lugar de la caja antes del título.
- «Quitar» deja de ir en rojo: es una acción normal, no un peligro.

### Goals

- Que alguien sin un título en la cabeza pueda armar su estantería sin escribir, y que vea lo que construye mientras lo hace.
- Que ninguna escritura en la cuenta ocurra sin un verbo visible.
- Una sola salida, sin ambigüedad.

### Non-Goals

- Artistas sugeridos desde la estantería, «uno de tus discos» en el paso 3, populares en el paso 4, combobox con teclado (↑↓/Enter),
  canciones con álbum y año, y el cierre con la estantería en abanico: **Fase 3**.
- Cambiar tipografías o tokens; cambiar endpoints o el modelo de datos.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `onboarding`: estructura de dos columnas con panel de lo construido, sugerencias «Para empezar» en el paso 1, verbos explícitos, stepper
  navegable con conteos, barra fija, salida única «Terminar más tarde» sin cerrar, aviso de email en franja.

## Impact

`src/components/onboarding/*` (WelcomeFlow, los cuatro pickers, nuevos `WelcomeStepLayout`, `WelcomeShelf`, `WelcomeStarters`,
`WelcomeStepper`, `WelcomeActionBar`), `src/components/layout/Header.tsx` (variante de foco con «Terminar más tarde»),
`src/components/auth/EmailVerificationNotice.tsx` (variante en franja), `src/app/[locale]/welcome/page.tsx` (carga de sugerencias),
nuevo `src/services/onboarding/starters.ts` + `src/lib/config/welcome-starters.ts`; mensajes `messages/{es,en}/onboarding.json` y
`layout`/`auth` del Header y el aviso; `src/i18n/client-messages.json`; tests; `docs/05-features/onboarding.md`. Sin API nueva, esquema ni
dependencias. La Ayuda ya describe la guía como opcional; se revisa su texto por si nombra «Saltar».
