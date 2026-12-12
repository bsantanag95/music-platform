## 1. Servicios

- [x] 1.1 Página, total y filtro por tipo en los listados de cuadros (`play.ts`), enfrentamientos (`duels.ts`), ligas (`leagues.ts`) y en vivo (`live.ts`, con los
      terminados), sin cambiar el orden ni la visibilidad de los estantes
- [x] 1.2 `getPlayHub` sin tier lists ni Tops; torneo en vivo destacado con los cruces de su ronda, y duelo del momento
- [x] 1.3 Listado de tier lists y Tops de la comunidad con filtros, total y vistas previas por lote; extraer de `artist-tier-lists.ts` lo que se comparte
- [x] 1.4 Tier list destacada (30 días, más ítems ubicados)
- [x] 1.5 Tests de servicios: orden, visibilidad, bloqueo, filtros, última página y parámetros inválidos

## 2. Torneos

- [x] 2.1 Pestañas de la sección como enlaces y menú "Crear" accesible (teclado, Escape, foco)
- [x] 2.2 Portada `/tournaments`: destacados, estantes con "Ver todos" y estado vacío
- [x] 2.3 Vistas `/tournaments/brackets`, `/live`, `/duels` y `/leagues` con filtro, paginación, estado vacío y metadatos
- [x] 2.4 `/play` → `/tournaments` (308); cambiar los enlaces internos y las migas de ligas, en vivo, cuadros y duelos
- [x] 2.5 Header: "Torneos" marcado en toda la sección; medir a 1024 px en es/en, con y sin sesión

## 3. Tier lists en Listas

- [x] 3.1 Pestañas en `/lists`, también con búsqueda y filtros
- [x] 3.2 Página `/lists/tier-lists`: destacada, invitación, filtros, tarjetas (tier list y Top), paginación y metadatos
- [x] 3.3 `/me/cards?nueva=cuadro|tier|top`: ese formulario primero y los demás plegados; `desde` tiene prioridad

## 4. Textos y documentación

- [x] 4.1 Mensajes es/en; `pnpm run i18n:client-messages`
- [x] 4.2 Ayuda (es/en) y su fecha en `INFO_PAGES`, si menciona Jugar o dónde ver las tier lists
- [x] 4.3 `tournaments.md` (T9 y las fases de esta reorganización), `sharing.md`, `home.md`, `feature-map.md` (F9, F11, F12) y `docs/README.md` si corresponde
- [x] 4.4 Purpose de `play-hub`, `home-play` y `league-page` al archivar (el delta no lo cambia)

## 5. Verificación

- [x] 5.1 Tests de páginas y componentes
- [x] 5.2 Smoke `play` ampliado contra scratch (paginación, filtros, tier lists); `smoke-tests.md`
- [x] 5.3 E2E: F9 por Torneos, altas desde "Crear" (F11, F12), redirección de `/play` y pestaña de tier lists
- [x] 5.4 Medir los listados con datos sintéticos y revisar que no haya avisos de N+1
- [x] 5.5 Recorrido en el navegador, escritorio y teléfono, comparado con la maqueta
- [x] 5.6 Verificación completa: `verify` se detiene en R04 (la fecha de Ayuda ya es la del día); typecheck, lint, tests, build y E2E corridos por separado
