## Why

Desde `redesign-welcome-phase2`, la cabecera de foco de `/welcome` ofrece «Terminar más tarde»: salir a Inicio **sin cerrar** el
onboarding. Al terminar, la bienvenida muestra el resumen «Todo listo» en la misma ruta, y la cabecera —que decide solo por la ruta—
sigue ofreciendo «Terminar más tarde» cuando el onboarding ya está cerrado. Seguido de detectar en el recorrido de
`redesign-welcome-phase3`.

## What Changes

- Al mostrarse el resumen, la cabecera de foco deja de ofrecer «Terminar más tarde» (queda el logo y el idioma); el resumen ya tiene
  «Ir a Inicio» y «Ver mi perfil».
- El flujo avisa a la cabecera con un estado compartido del cliente (`src/lib/welcome-exit.ts`, `useSyncExternalStore`): el Header vive en
  el layout, fuera del árbol de la bienvenida.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `onboarding`: la salida «Terminar más tarde» solo se ofrece mientras el onboarding sigue abierto.

## Impact

Nuevo `src/lib/welcome-exit.ts`; `src/components/onboarding/WelcomeFlow.tsx`; `src/components/layout/Header.tsx`; tests de ambos y del
módulo; `docs/05-features/onboarding.md`. Sin API, esquema ni dependencias.
