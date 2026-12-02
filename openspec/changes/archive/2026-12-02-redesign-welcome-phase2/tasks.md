## 1. Sugerencias «Para empezar»

- [x] 1.1 `src/lib/config/welcome-starters.ts` con ~16 mbids curados de álbumes de estudio (variedad de géneros y épocas) y su título/artista solo como referencia
- [x] 1.2 `listWelcomeStarters(limit)` en `src/services/onboarding/starters.ts`: `listTopRated` acotado a estudio + respaldo curado resuelto solo en local, sin duplicados; tests del servicio (comunidad suficiente, respaldo, vacío, sin MusicBrainz)
- [x] 1.3 `welcome/page.tsx` carga las sugerencias en el servidor y las pasa a `WelcomeFlow`

## 2. Estructura y panel

- [x] 2.1 `WelcomeStepLayout` (tarea + panel; panel primero en móvil) y contenedor `max-w-6xl` en `/welcome`
- [x] 2.2 `WelcomeShelf`: 6 huecos con carátula, «Quitar <título>», huecos numerados, medidor 0–5 y aviso de audiencia
- [x] 2.3 `WelcomeStarters`: cuadrícula de teselas «Añadir <título> de <artista>» con `aria-pressed`, visible solo con el campo vacío
- [x] 2.4 Pasos 2–4: lista de lo hecho en el panel, con vacío explícito y carátulas de álbum en 3 y 4
- [x] 2.5 Tests de cada picker con la nueva estructura (panel, teselas, vacíos)

## 3. Verbos, stepper y barra

- [x] 3.1 Filas de resultado con botón de verbo («Añadir», «Seguir», «Registrar», «Guardar»; «Guardando…» en curso); el texto deja de ser clicable
- [x] 3.2 `WelcomeStepper` navegable con conteos y etiquetas nuevas; foco al título al saltar de paso
- [x] 3.3 `WelcomeActionBar` fija (`sticky`) con Atrás, estado `aria-live` y «Siguiente: <paso>» / «Saltar este paso» / «Terminar»; `scroll-padding-bottom`
- [x] 3.4 Quitar «Saltar por ahora» y «Terminar ahora»; tests del flujo (navegar por el stepper, cerrar en el paso 4 sin hacer nada)

## 4. Cabecera y aviso

- [x] 4.1 Header de foco con «Terminar más tarde» → Inicio (sin llamar a la API); test
- [x] 4.2 `EmailVerificationNotice` variante `strip` y uso en `/welcome`; test
- [x] 4.3 «Quitar» sin color de peligro en los pasos

## 5. Textos y documentación

- [x] 5.1 Mensajes `es`/`en` (etiquetas de pasos, verbos, «Para empezar», panel, barra, salida, franja); `pnpm run i18n:client-messages`
- [x] 5.2 `docs/05-features/onboarding.md` (estructura, sugerencias, verbos, salida sin cerrar); revisar la Ayuda (`messages/{es,en}/info.json`) por menciones a «Saltar»

## 6. Verificación

- [x] 6.1 `pnpm run typecheck && pnpm run lint` y `pnpm run build`; tests relacionados vía `verify` (3237); la suite completa no se corrió aparte
- [x] 6.2 `pnpm run verify`
- [x] 6.3 Recorrido con una cuenta nueva en la BD de scratch a 1440, 1024 y 375 px: elegir desde «Para empezar», buscar y «Añadir», navegar con el stepper, «Terminar más tarde» (sigue pendiente, Inicio ofrece retomar), cerrar en el paso 4 (1440 y 375 px; 1024 no se recorrió)
