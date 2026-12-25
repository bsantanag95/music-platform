## Context

`crownedTotals(type)` suma `tournament.stats` por participante con el umbral. `listing.ts` deduce las familias de los participantes de cada
torneo dentro de una consulta (`ref_genres` → `ref_families`, 3 primeras etiquetas de estilo).

## Decisions

- **D1. Familias de los participantes del ranking.** Una función `entityFamilies(type, refs)` en `src/services/genres/` con la misma lógica
  que `listing.ts` (que pasa a usarla en su CTE vía un fragmento SQL compartido) devuelve las familias de cada ref. Se consulta solo para
  los que pasan el umbral: unas decenas de refs, una consulta.
- **D2. Filtrar en memoria.** `loadMostCrowned(type, limit, genre?)` calcula los totales del tipo, las familias de esos refs y filtra; los
  géneros ofrecidos son los que tienen a alguien. Un género pedido sin nadie muestra el estado vacío con «Todos» elegible (no cae en otro
  género). El puesto se calcula dentro del género.
- **D3. URL.** `?genre=<familia>` en la página completa, validado contra `GENRE_FAMILIES`; un valor desconocido se ignora.
- **D4. Compartir.** Ref `<tipo>` o `<tipo>.<familia>`; título «Los más coronados · {tipo} · {género}» (igual en inglés: nombres como «Punk y
  hardcore» no admiten «de …» en minúscula). El enlace canónico lleva el género. Género sin nadie → sin objetivo (imagen genérica).
- **D5. Bloque sin cambios.** El bloque de Cuadros sigue compacto: tipos y «Ver todo» (que lleva al tipo, sin género).

## Risks / Trade-offs

- Los participantes sin géneros (stubs sin etiquetas) solo aparecen en «Todos».
