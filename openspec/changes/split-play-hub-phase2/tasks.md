## 1. Servicio

- [x] 1.1 `my-games.ts`: `UNION ALL` con tipo, id y fecha, totales por pestaña y recorte a 24; pestaña por `?tab=`
- [x] 1.2 Detalle por lote de cada tipo: cruces que faltan y campeón (cuadro, con grupos), bandeja (tier list), puestos (Top), jornada (liga), ronda
      (en vivo), votos (duelo); oculto por moderación
- [x] 1.3 Pendiente más reciente (cuadro o tier list)
- [x] 1.4 Tests: orden, pestañas, páginas, estados, solo lo creado, oculto y sin N+1

## 2. Página y navegación

- [x] 2.1 `/me/games`: pestañas, aviso, tarjetas, paginación, estados vacíos y metadatos
- [x] 2.2 `CreateMenu` con seis opciones en Mis juegos; enlace a Mis juegos en Torneos
- [x] 2.3 Menú de usuario (escritorio, panel móvil): "Juegos" → `/me/games`, marcado también en `/me/cards`
- [x] 2.4 `/me/cards`: solo altas, redirección sin parámetros; vuelta y borrado de los tres editores; quitar `listMyLaminas` si queda sin uso

## 3. Progreso

- [x] 3.1 Bloque "Para compartir" al pie de Discografías, leído solo en esa pestaña

## 4. Textos y documentación

- [x] 4.1 Mensajes es/en; `pnpm run i18n:client-messages` y `pnpm run api:contracts`
- [x] 4.2 Ayuda (es/en) y su fecha: dónde están las Láminas, los juegos y los resúmenes
- [x] 4.3 `tournaments.md`, `sharing.md`, `feature-map.md`, `docs/README.md` si corresponde
- [ ] 4.4 Purpose de `progress-hub` (hoy "TBD") y `my-games` al archivar

## 5. Verificación

- [x] 5.1 Tests de páginas y componentes
- [x] 5.2 Smoke contra scratch: cada tipo, a medias y terminado, oculto; `smoke-tests.md` y `ci-list.ts`
- [x] 5.3 E2E: alta desde Mis juegos, cuadro a medias que se sigue desde el aviso, redirección de `/me/cards`
- [x] 5.4 Medir con 2 000 elementos de una cuenta; sin avisos de N+1
- [x] 5.5 Recorrido en el navegador, 1280, 1024 y 390 px, comparado con la maqueta
- [x] 5.6 `pnpm run verify -- --full`
