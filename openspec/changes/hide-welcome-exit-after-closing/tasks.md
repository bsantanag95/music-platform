## 1. Estado compartido y uso

- [x] 1.1 `src/lib/welcome-exit.ts`: `setWelcomeClosed`, `useWelcomeClosed` (`useSyncExternalStore`, `false` en el servidor); tests
- [x] 1.2 `WelcomeFlow` marca cerrado al mostrar el resumen y lo reinicia al montarse
- [x] 1.3 El Header de foco oculta «Terminar más tarde» cuando está cerrado; test

## 2. Documentación y verificación

- [x] 2.1 `docs/05-features/onboarding.md`
- [ ] 2.2 `pnpm run verify` y comprobación en el navegador (cerrar el flujo: la cabecera queda con logo e idioma)
