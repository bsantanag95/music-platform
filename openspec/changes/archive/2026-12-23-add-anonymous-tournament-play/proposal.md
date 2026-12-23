## Why

Compartir un torneo en TikTok o X es la vía principal de llegada (docs/05-features/tournaments.md), pero quien abre el enlace sin cuenta no
puede jugar: en `/tournaments/<id>` no ve ningún botón para jugar (solo una invitación a registrarse si alguien compartió su cuadro). Se le pide
crear una cuenta antes de saber si el juego le interesa. Jugar primero y guardar después convierte un enlace compartido en alguien jugando.

## What Changes

- En la página de un torneo con página (de la comunidad u oficial), un visitante sin sesión ve **«Jugar»** y juega el cuadro entero en la misma
  pantalla de juego que con cuenta (duelo a duelo, campeón al final), sin escribir nada en el servidor.
- Las elecciones se guardan **solo en el navegador** (`localStorage`, una entrada por torneo, sin datos personales, caduca a los 30 días), así que
  recargar o volver otro día no las pierde.
- Al terminar (o en cualquier momento) ofrece **«Guarda tu cuadro»**: registro o inicio de sesión con una intención nueva `torneo=<uuid>`. Al volver
  con sesión, la página del torneo crea el cuadro propio con esas elecciones en una sola petición y lleva a él; la copia local se borra.
- `POST /api/tournaments/[id]/play` acepta `picks` opcionales (por participante del torneo, no por id de ítem) y las valida con las mismas reglas
  que el editor: entran todas o ninguna. Si la persona ya tenía cuadro en ese torneo no se pisa: va al suyo y se le avisa.
- Lo jugado sin cuenta **no cuenta** en el resultado de la comunidad hasta guardarse: solo votan cuadros de cuentas, como hoy.
- Páginas informativas: `/cookies` (nueva entrada de almacenamiento local) y Ayuda (se puede jugar sin cuenta).

## Capabilities

### New Capabilities
<!-- ninguna -->

### Modified Capabilities
- `tournaments`: «Arma la tuya» sin sesión pasa de «ir al registro» a «jugar en el navegador y guardar al volver con sesión».

## Impact

- Cliente: `src/components/laminas/use-bracket-game.ts` (un juego local con la misma forma que `BracketGame`), `BracketPlay` sin cambios de
  comportamiento, botón en `src/app/[locale]/tournaments/[id]/page.tsx`, guardado al volver (`?guardar=1`).
- `src/lib/laminas/intent.ts`: intención `tournament` (`torneo=<uuid>`) y su destino.
- Servicio `playTournament` + ruta `POST /api/tournaments/[id]/play` + esquema zod (`picks` opcional); `docs/04-api/contracts.md`.
- Sin migración. Textos ES/EN; `messages/{es,en}/{legal,info}.json` + fechas en `src/lib/info-pages.ts`.
- Feature map + E2E nuevo (jugar sin cuenta, registrarse, ver el cuadro guardado).
