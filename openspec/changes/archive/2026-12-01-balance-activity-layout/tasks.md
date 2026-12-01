## 1. Riel

- [x] 1.1 `ActivityContextRail` recibe `following: FeedAuthor[] | null`; módulo «Gente que sigues» con 3 o más (6 personas, total, «Ver su actividad»); mensajes es/en
- [x] 1.2 Tests: módulo con 10 seguidos, «Sigue a más gente» con 2, nada nuevo sin sesión

## 2. Página

- [x] 2.1 Feed `max-w-[52rem]`, riel `300px` desde `lg` y `360px` desde `xl`; pasa `following` al riel; con sesión, el riel visible por debajo de `lg`
- [x] 2.2 Tests de la página

## 3. Documentación y verificación

- [x] 3.1 `docs/05-features/activity-feed.md`
- [x] 3.2 `pnpm run verify` y `pnpm run build`; navegador a 1440 y 390 px sin sesión (con sesión, por tests)
