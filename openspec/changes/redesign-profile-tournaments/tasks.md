## 1. Datos

- [x] 1.1 `my-games.ts`: fuentes con filtro de visibilidad, `faces` por lote para cuadros, en vivo y ligas; «Mis juegos» sin cambios
- [x] 1.2 `listProfileGames` y `countProfileGames` con las reglas de D2; tests de visibilidad (perfil privado, para seguidores, audiencia, moderación, lo votado)
- [x] 1.3 Quitar `listProfileBrackets` si queda sin uso

## 2. Tarjeta y sección

- [x] 2.1 `ProfileGameCard`: imagen (campeón, mosaico, duelo), estado, tipo, audiencia para la dueña, oculto, un solo enlace
- [x] 2.2 `TournamentsRail`: hasta 6, total, «Ver todo», tira en el teléfono, «Crear» y aviso vacío para la dueña, créditos de las fotos
- [x] 2.3 Tests de componente de la tarjeta y la sección

## 3. Página

- [x] 3.1 `/users/<nombre>/games`: miga, pestañas con cuenta, grilla, paginación, perfil no visible, metadatos, créditos
- [x] 3.2 Tests de la página

## 4. Textos y documentación

- [x] 4.1 Textos es/en, quitar los que queden sin uso, `pnpm run i18n:client-messages` si hace falta
- [x] 4.2 Privacidad es/en («Quién ve tus datos»: lo que creas en Torneos se ve en tu perfil) y su fecha en `info-pages.ts`; revisar la Ayuda
- [x] 4.3 `tournaments.md`, `data-licensing.md`

## 5. Verificación

- [x] 5.1 `openspec validate --strict`, `pnpm run verify`, `npx vitest run src/test src/i18n`, build
- [x] 5.2 Recorrido a 1440, 1024, 820 y 390 px: visita, seguidora y dueña; perfil público, para seguidores y privado; 0, 1, 6 y más de 6 juegos de cada tipo;
  sin avisos nuevos del contador de consultas
