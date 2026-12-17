# ADR 0091 — Enlaces «Escuchar» por participante, guardados como identificador

## Estado

Aceptado (2026-12-17, `add-tournament-listen-links`).

## Contexto

- En un torneo, quien no conoce a los participantes vota al azar. La idea es que quien lo crea deje una referencia en YouTube o Spotify.
- Un cuadro, una liga y un torneo en vivo guardan sus participantes en tablas distintas. Un duelo directo es único por par y no tiene dueño.
- Publicar una dirección escrita por una persona abre la puerta a destinos engañosos. La CSP no permite marcos de terceros (`frame-src 'none'`) y la
  Ayuda dice que la aplicación no reproduce contenido ajeno.

## Decisión

1. **El enlace es del participante dentro de su torneo**, no de un cruce: se pone una vez y sirve en todas las rondas y temporadas. Una sola tabla
   (`listen_link`) para los tres tipos de torneo. Los duelos directos solo ofrecen búsquedas.
2. **«Escuchar» abre un menú, no un enlace:** el del creador primero y, siempre, las búsquedas en los dos servicios. Los dos lados se ven iguales.
3. **Se guarda el identificador, nunca la dirección:** servicio, tipo y id, con su forma exigida también por un `CHECK`. La dirección se construye en el
   código (`src/lib/listen-links.ts`), así que no existe un destino fuera de YouTube y Spotify ni parámetros de seguimiento.
4. **Se abre en otra pestaña**, sin reproductor incrustado. No se registra quién escuchó y escuchar no es requisito para votar.
5. **Cambiar un enlace retira la fila y crea otra**, para que un reporte siga apuntando a lo reportado. Lo que moderación retira no se puede volver a
   poner a ese participante.

## Alternativas descartadas

- Enlace por cruce: se repite en cada ronda, y en un cuadro personal los cruces siguientes cambian según quién juega.
- Buscar el enlace solo, con la API de YouTube o de Spotify: cuotas, credenciales y una elección que nadie revisó.
- Reproductor incrustado: abre la CSP, suma cookies de terceros y contradice lo que prometen las páginas legales.

## Consecuencias

- No hay garantía de que se vote con conocimiento, solo menos fricción para tenerlo.
- El servidor no visita el enlace: uno caído o equivocado se descubre al abrirlo o por un reporte.
- Sumar otro servicio exige una migración (el `CHECK`) además del módulo.
