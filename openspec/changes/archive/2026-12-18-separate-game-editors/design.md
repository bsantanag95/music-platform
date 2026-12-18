## Contexto

`/me/cards` decide por `?nueva=` cuál de tres formularios muestra y pliega los otros dos; con `?desde=<id>` averigua con tres lecturas
(Top, tier list, invitación a un cuadro) de qué tipo es la Lámina ajena y abre el formulario correspondiente. Las intenciones de registro y
de Google guardan solo el id (`laminaBuildHref`), así que el tipo no se conoce hasta leerlo.

## Decisiones

**D1. Direcciones planas y en inglés, como las de los demás juegos.** `/brackets/new`, `/tier-lists/new` y `/tops/new`, igual que
`/live/new`, `/leagues/new` y `/duels/new`. Descartado anidarlas bajo `/lists/tier-lists/new` o `/tournaments/new`: `lists/tier-lists`
es una pestaña de la comunidad y `tournaments/[id]` ya ocupa ese segmento. Un Top no es una tier list, así que no cuelga de ella.

**D2. `?from=<id>` por editor; `/me/cards?desde=<id>` despacha.** Cada editor lee `from` y solo resuelve su tipo (la tier list lee
`getTierInspiration`, el Top `getLaminaInspiration`, el cuadro `getBracketInvitation`). El despachador hace las tres lecturas que ya hacía y
redirige (temporal) al editor del tipo que devuelva algo; si ninguna devuelve algo (Lámina privada o inexistente) no revela nada y manda al
Top, que era el formulario por omisión. Así el contrato de las intenciones de registro y de Google no cambia.

**D3. `?nueva=` sigue funcionando como redirección temporal.** Enlaces guardados y correos viejos llegan al editor nuevo. Sin parámetros
válidos, `/me/cards` sigue mandando a Mis juegos.

**D4. Sin formularios plegados.** Cada editor muestra solo su formulario. El bloque «Arma un Top / tier list / cuadro» plegado desaparece:
las otras altas están en el menú Crear y en Mis juegos.

**D5. «Enfrentamientos» abre `/duels/new` sin `a`.** `DuelStarter` (cliente) ofrece tres segmentos (artista, disco, canción) y el mismo
buscador de sugerencias locales de `DuelCreator`; al elegir va a `/duels/new?a=<tipo>:<id>`, que ya sabe pedir el segundo lado. Sin sesión
se pide entrar (como los demás altas). Con `a` inválido se mantiene el 404 que ya existía; sin `a` ya no.

**D6. Mis juegos sigue marcado en el menú de usuario** en los tres editores nuevos (`isCurrentMenuHref`), como lo estaba en `/me/cards`.
