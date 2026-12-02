## 1. Artistas de la estantería (paso 2)

- [x] 1.1 Servicio `listShelfArtists(userId, limit = 8)` en `src/services/onboarding/`: artistas principales de los álbumes favoritos no seguidos, por cantidad y nombre; tests
- [x] 1.2 `GET /api/me/onboarding/suggested-artists` con `withErrorHandling` y sesión (`401` sin ella); test de la ruta; `docs/04-api/contracts.md`
- [x] 1.3 Cliente `getSuggestedArtists()` + esquema; `ArtistFollowPicker` muestra «De tu estantería» con «Seguir» antes del buscador, lo pide al mostrarse el paso y al cambiar la estantería; tests

## 2. Pasos 3 y 4 con lo que ya hay

- [x] 2.1 `NowPlayingPicker` recibe la estantería y, con el campo vacío y Álbum activo, la ofrece con «Registrar» (sin lo ya registrado); test
- [x] 2.2 `WantToListenPicker` recibe las sugerencias y, con el campo vacío y Álbum activo, ofrece las que no están en la estantería ni guardadas, con «Guardar»; test

## 3. Buscadores con teclado

- [x] 3.1 `useResultsCombobox` (↑↓, Enter, Escape, `aria-activedescendant`, reinicio al cambiar el texto) y `ResultRow`/`ResultList` como `option`/`listbox`; tests del hook
- [x] 3.2 Aplicarlo en los cuatro buscadores; tests de teclado en cada picker (elegir con ↓ + Enter, Escape vacía)

## 4. Canciones con contexto

- [x] 4.1 `useTargetSearch` guarda el álbum de contexto de cada canción (preferencia de estudio) y lo completa en las sugerencias locales cuando llega la búsqueda completa; tests
- [x] 4.2 La fila de canción muestra «de <álbum> · <año>» y su carátula; test

## 5. Cierre de «C»

- [x] 5.1 `WelcomeSummary`: abanico de la estantería (decorativo, sin animación con `prefers-reduced-motion`), cifras, «Ir a Inicio» y «Ver mi perfil», «También puedes» sin depender de las escuchas
- [x] 5.2 `welcome/page.tsx` pasa el `username`; tests del resumen y de la página

## 6. Textos y documentación

- [x] 6.1 Mensajes `es`/`en`; `pnpm run i18n:client-messages`
- [x] 6.2 `docs/05-features/onboarding.md` (conexiones, teclado, canciones, cierre)

## 7. Verificación

- [ ] 7.1 `pnpm run typecheck && pnpm run lint` y `pnpm run build`
- [ ] 7.2 `pnpm run verify`
- [x] 7.3 Recorrido con una cuenta nueva en la BD de scratch a 1440 y 375 px: estantería → artistas sugeridos → registrar uno de la estantería → guardar un popular → todo con teclado en un paso → «Terminar» y el cierre en abanico (1440 y 375 px; el contexto de canción solo aparece en canciones ya conocidas por el catálogo, ver design.md)
