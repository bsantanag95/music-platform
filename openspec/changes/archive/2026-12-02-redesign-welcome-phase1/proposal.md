## Why

La auditoría de la bienvenida (2026-12-01, `/welcome` recorrido de punta a punta con una cuenta nueva en la BD de scratch; informe y mockups en
`mockups/welcome-2026-12/`) encontró que el flujo **pierde trabajo** y que sus buscadores tienen fallos de comportamiento: los álbumes del
paso 1 solo existen en la pestaña hasta pulsar Terminar, mientras los pasos 2–4 ya escribieron en la base; Inicio deja de ofrecer la vuelta a
la bienvenida en cuanto la cuenta tiene una escucha (y el paso 3 la crea), aunque la spec `onboarding` exige el enlace mientras esté pendiente;
el login con Google devuelve a `/welcome` en cada inicio de sesión mientras siga pendiente; el filtro «solo de estudio» del paso 1 no alcanza a
las coincidencias locales; un guardado lento borra lo que la persona ya escribió; el foco cae al `<body>` en cuatro situaciones; y al recargar,
el servidor pinta el paso 1 vacío antes de saltar al paso guardado. Se eligió la dirección **A · Guía afinada** con el cierre de **C**; esta es la
**Fase 1 de tres**: corregir el flujo sin cambio visual.

## What Changes

- **Favoritos al instante:** elegir un álbum en el paso 1 crea su favorito en ese momento (audiencia por defecto) y «Quitar» lo borra, igual que
  los pasos 2–4. Si el álbum ya era favorito antes de la bienvenida, quitarlo de la selección no borra el favorito. Terminar solo cierra el
  onboarding; `POST /api/me/onboarding` sigue creando los favoritos que falten como red de seguridad.
- **Vuelta a la bienvenida desde Inicio:** mientras `onboarded_at` sea nula, la cabecera de Inicio ofrece «completa tu perfil musical» también
  a una cuenta con actividad (hoy solo a una sin actividad).
- **Google solo desvía tras el alta:** el callback de Google lleva a `/welcome` únicamente cuando acaba de crear la cuenta; un inicio de sesión
  posterior con el onboarding pendiente va al destino habitual (Inicio ofrece el enlace).
- **Filtro de categoría en las sugerencias locales:** `GET /api/search/suggest` acepta `category` para álbumes y cada sugerencia de álbum
  informa su categoría; el paso 1 la usa en las dos fases de su búsqueda.
- **No borrar lo que se escribe:** tras seguir, guardar o registrar, el campo se vacía solo si su texto no cambió mientras se guardaba.
- **Foco:** nunca cae al `<body>`: al llegar al tope de 6, al quitar desde el tope, tras registrar una escucha (vuelve al campo) y al cambiar de
  paso (va al título del paso nuevo).
- **Sin salto de paso al recargar:** hasta leer el estado guardado, el flujo muestra un marcador de posición del mismo alto, no el paso 1.
- **Pendientes y favoritos:** un álbum elegido en el paso 1 aparece en los resultados del paso 4 como «Ya es favorito», sin acción.
- **Textos:** la consigna del paso 1 deja de repetir «entre 3 y 5» y dice el tope de 6; comentarios y docs desactualizados («tres pasos»,
  «pasos 1 y 2», «Público» frente a «Todos») se corrigen.

### Goals

- Que nada de lo que la persona elige se pierda por cerrar la pestaña, salir a Inicio o recargar, y que siempre pueda volver a la bienvenida
  mientras esté pendiente.
- Buscadores que respetan su filtro, no borran texto ajeno y no pierden el foco.

### Non-Goals

- Cambios visuales (sugerencias con carátula, panel lateral, verbos, stepper navegable, barra fija, salida «Terminar más tarde»): **Fase 2**.
- Artistas desde la estantería, combobox con teclado y el cierre con la estantería: **Fase 3** (incluye el resumen que hoy solo sugiere
  «Valorar un disco» sin escuchas).
- Búsqueda por nombre de artista sin tilde («rosalia») y resultados sin artista o duplicados: cambio aparte sobre `catalog-search`.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `onboarding`: favoritos al instante; redirección de Google solo tras el alta; enlace desde Inicio con actividad; filtro de categoría en ambas
  fases; texto conservado durante un guardado; foco; sin salto al hidratar; Pendientes marca los favoritos recién elegidos.
- `home`: la cabecera de una cuenta con actividad ofrece la bienvenida mientras esté pendiente.
- `search-typeahead`: `category` opcional para sugerencias de álbum y categoría en la respuesta.

## Impact

`src/components/onboarding/{WelcomeFlow,AlbumIdentityPicker,ArtistFollowPicker,NowPlayingPicker,WantToListenPicker}.tsx`,
`src/lib/session-state.ts` (indicador de hidratación), `src/components/quick-actions/use-target-search.ts`,
`src/components/home/SignedInHero.tsx`, `src/app/api/auth/google/callback/route.ts` y `resolveOrCreateOAuthUser` (saber si creó la cuenta),
`src/app/api/search/suggest/route.ts` + `src/services/catalog/search/suggest.ts` + `src/lib/api/{catalog,schemas}.ts`; mensajes
`messages/{es,en}/onboarding.json` y `home.json`; tests de los pickers, `WelcomeFlow`, `SignedInHero`, la ruta de sugerencias y
`scripts/smoke-test-google-oauth.ts`; docs `docs/05-features/onboarding.md`, `docs/04-api/contracts.md` (sugerencias),
`docs/02-architecture/auth.md` (destino tras Google). Sin esquema nuevo ni dependencias. Las páginas informativas no cambian: la Ayuda ya dice
que la guía es opcional y que se marcan favoritos.
