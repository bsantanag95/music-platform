## Context

La página del artista es un layout con cabecera, pestañas (Discografía, Integrantes, Biografía, Premios, Conciertos) y,
debajo, el botón de reportar y los comentarios. El tier de la comunidad era la vista «Tier» de la discografía
(`add-artist-community-tiers`), recordada por sección en `localStorage`; el estante de tier lists iba al final de la
pestaña Discografía.

## Decisions

- **D1 — Sección en el layout, no en una pestaña.** «Comunidad» va en el layout, entre el contenido de las pestañas y
  el botón de reportar/comentarios, así se ve desde cualquier pestaña y queda junto a lo otro social (comentarios).
  Alternativas descartadas: solo en Discografía (sigue escondida para quien entra por Integrantes) y pestaña propia
  (escondida tras un clic).
- **D2 — Qué discos.** Los de Principal, o los de la primera sección con discos, igual que la sección por defecto de la
  discografía. Sin selector de sección: el tier de un artista es el de su obra principal.
- **D3 — Sin persistencia.** Al dejar de ser una vista no hay nada que recordar; `parseStoredView` ya trata cualquier
  valor desconocido como «sin elección», así que un «tier» guardado cae en la vista por defecto sin migración.
- **D4 — Carga.** La sección es un componente de servidor dentro de `<Suspense fallback={null}>`: usa `loadDiscography`
  (con `cache`), así en Discografía no repite la consulta y en las demás pestañas no demora el contenido.
- **D5 — Sin discos, sin sección.** Un artista sin discos no tiene tier ni tier lists posibles.
- **D6 — Lugar para lo que viene.** La sección tiene su encabezado «Comunidad» con una `section` por bloque; los torneos
  se suman como otro bloque, sin cambiar el lugar.

## Risks / Trade-offs

- Las pestañas que no son Discografía ahora cargan la discografía: es la misma lectura que ya hace la cabecera para el
  resumen de la comunidad en la mayoría de los casos y va en streaming, así que no demora la pestaña.
- El tier ya no se atenúa con el filtro personal: era una consecuencia de vivir dentro de la discografía.
