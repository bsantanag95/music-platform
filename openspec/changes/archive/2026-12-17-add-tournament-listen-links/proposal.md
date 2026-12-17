## Why

En un torneo siempre hay artistas, discos o canciones que quien vota no conoce. Hoy solo puede pasar («No conozco a ninguno»), salir a buscar por su cuenta
o votar al azar, y un voto al azar ensucia el resultado de la comunidad. Falta una forma corta de escuchar antes de elegir.

## What Changes

- **«Escuchar» en cada lado**, en el juego de un cuadro, la página de un enfrentamiento, la tanda de la portada, Inicio y los cruces en vivo. Abre un menú con
  la búsqueda ya armada en YouTube y en Spotify. No usa API ni necesita que nadie haga nada.
- **Enlace del creador:** quien creó un cuadro, una liga o un torneo en vivo puede poner un enlace de YouTube o Spotify por participante. Sale primero en el
  menú y vale para todos sus cruces, también en «Arma la tuya» y en las temporadas siguientes de una liga.
- **Se puede cambiar o quitar en cualquier momento**, también empezado el torneo. Los votos no se tocan.
- **Solo contenido de YouTube y Spotify:** se guarda el identificador, no la dirección pegada. Otro sitio, un canal o un enlace acortado se rechaza.
- **Reportar un enlace:** moderación puede retirarlo y restaurarlo. Retirado, queda la búsqueda.
- **Enfrentamientos directos:** solo la búsqueda, porque cada pareja tiene una única página y no es de quien la creó.

Escuchar es opcional: no se exige para votar ni se registra si alguien lo hizo.

Fuera de esta fase: el reproductor dentro del cruce (fase 2: cambia la política de seguridad, Cookies y Privacidad), más de un enlace por participante,
otros servicios, enlaces sugeridos por la comunidad y contar clics.

## Capabilities

### New Capabilities

- `listen-links`: menú «Escuchar», búsqueda automática, enlaces del creador, qué direcciones valen y quién los edita.

### Modified Capabilities

- `content-moderation`: reportar y retirar un enlace de escucha.

## Impact

- **Base:** migración nueva con `listen_link` y `content_report.listen_link_id`; `src/db/schema.ts` y `sql-model.md`.
- **Servicios:** `src/services/listen-links/` (nuevo); lecturas en lote en `laminas/brackets.ts`, `duels/duels.ts` y `live/live.ts`; moderación.
- **API:** `GET` y `PUT /api/listen-links`, `listen` en los lados de un duelo, los participantes de un cuadro y los cruces en vivo (aditivo), y el reporte;
  `docs/04-api/contracts.md` y `errors.md`.
- **UI:** `DuelCard`, `BracketPlay`, `LiveMatchCard`, un editor compartido en las páginas del cuadro, la liga y el torneo en vivo, y la cola de moderación.
- **Textos y docs:** `messages/{es,en}`, Ayuda, Directrices, Términos y Privacidad con su fecha, `tournaments.md`, `feature-map.md`, `business-rules.md` y un ADR.
- Sin dependencias nuevas, sin llamadas a YouTube ni a Spotify desde el servidor y sin cambios en la CSP.
