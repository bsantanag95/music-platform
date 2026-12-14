## Context

Maqueta aprobada el 2026-12-12 (lámina "Mis juegos"). Hoy `/me/cards` carga cinco lecturas y tres formularios; `listMyLaminas` trae todas las Láminas
sin paginar. Un cuadro, una tier list o un Top son `user_list` con `updated_at` al día en cada cambio; una liga, un torneo en vivo y un duelo viven
en sus tablas, con dueño nulo si la cuenta se borró.

## Goals / Non-Goals

**Goals:** encontrar en un lugar lo propio, saber qué falta y seguirlo en un toque; no romper ningún enlace compartido.

**Non-Goals:** Inicio y cruces entre juegos (fase 3); una lista de lo votado; borrar o editar ligas, en vivo y duelos desde aquí; cambiar editores,
audiencias o reglas de voto.

## Decisions

**D1. Ruta nueva `/me/games`; `/me/cards` queda para crear.** Las intenciones de registro, login y Google terminan en `/me/cards?desde=<id>`, y
"Crear" usa `?nueva=`: moverlas tocaría la autenticación sin ganar nada. Sin `nueva` ni `desde` válidos, la página redirige a `/me/games` con una
redirección temporal: la dirección sigue viva con parámetros y un 308 guardado por el navegador estorbaría. Alternativa descartada: rediseñar
`/me/cards` en su sitio, porque una liga no es una "card" y la dirección mentiría.

**D2. "Juegos" en el menú, "Mis juegos" en la página.** `cross-view-navigation` prohíbe posesivos en los accesos (el grupo ya se llama "Tu música") y
el par "Conciertos" / "Mis conciertos" es el precedente. La maqueta decía "Mis juegos" en los dos sitios; es el único cambio respecto a ella.

**D3. Solo lo creado.** Entra lo que la persona armó o creó, no lo que votó: es lo que dice el título y lo que tiene dueño en la base. Un
enfrentamiento directo es único por par, así que pertenece a quien lo abrió primero.

**D4. Una consulta `UNION ALL` para "Todo".** Trae solo tipo, id y fecha de las cuatro tablas, ordena y recorta a 24; después cada tipo lee el detalle
de sus ids por lote. Ordenar cinco listados en memoria obligaría a traerlos enteros. La fecha es la última modificación propia (`updated_at` de una Lámina; el inicio de la
última temporada de una liga; el alta de un torneo en vivo o un duelo, cuyo `updated_at` cambia al cerrar rondas): un voto ajeno no reordena la página. La misma lectura da los totales por pestaña.

**D5. Pestañas `?tab=`.** `brackets`, `rankings`, `leagues`, `live` y `duels`; un valor inválido abre "Todo". `?type=` ya significa tipo de ítem en
Torneos. Reutiliza `SectionTabs`, `PageNav` y `listing.ts`.

**D6. Qué es "a medias".** Solo lo que la persona puede terminar sola: un cuadro sin campeón, una tier list con ítems en la bandeja y un Top con
puestos libres. El aviso toma el más reciente de cuadros y tier lists; un Top de 4 sobre 5 puede ser a propósito, así que lo dice su tarjeta pero
no el aviso. Los cruces que faltan salen de la misma función de rondas que usa el editor, no de una cuenta aparte.

**D7. Lo oculto por moderación.** Una liga o un torneo en vivo ocultos dan 404 también a su dueño. La tarjeta se muestra con "Oculta por moderación"
y sin enlace, en vez de desaparecer o llevar a un 404. Las Láminas siguen abriendo su editor.

**D8. Resúmenes en Progreso.** Van al pie de la pestaña Discografías, no en una cuarta pestaña: la spec exige que las tres quepan en una fila a
375 px. El bloque se llama "Para compartir" y separa "Tu año en discos" de "Tus discografías valoradas", para no confundirlas con los
recorridos de arriba. Solo se lee en esa pestaña.

**D9. Un solo "Crear".** El mismo menú de Torneos con dos opciones más, Tier list y Top. Reemplaza los dos botones de la maqueta, que no cubrían liga
ni en vivo, y cada opción llega a su formulario.

## Risks / Trade-offs

- **Quien buscaba "Láminas" no la encuentra** → `/me/cards` redirige y el ícono y el lugar en el menú no cambian.
- **El año y las discografías pierden visibilidad** → conservan sus entradas desde el diario y la página del artista; Mis juegos enlaza a Progreso.
- **"Lámina" sigue en textos de los editores y de la Ayuda** → nombra la imagen para compartir, que es su sentido correcto; solo cambia donde
  nombraba la página.
- **Contar votos por duelo y liga** → solo para los 24 de la página, por lote. Medir con 2 000 elementos de una cuenta en scratch.

## Migration Plan

Sin migración de datos. Revertir el cambio deja `/me/games` en 404; `/me/cards` vuelve a listar.

## Open Questions

- Ninguna que bloquee. D2 se aparta de la maqueta aprobada y conviene confirmarlo antes de implementar.
