# ADR 0090 — Un torneo de músicos es uno de artistas con un instrumento

## Estado

Aceptado (2026-12-17, `add-musician-tournaments`).

## Contexto

- Un cuadro de artistas ya admitía personas, pero nada decía que la pregunta era quién toca mejor un instrumento.
- El catálogo guarda instrumentos de MusicBrainz por período de banda (`membership_period`), por músico de apoyo (`artist_support`) y por
  crédito de disco (`personnel_credit`), con nombres en inglés sin normalizar. La cobertura es parcial: depende de qué se visitó, y los
  solistas no tienen formación. Jimi Hendrix y Prince pueden no tener ninguno.

## Decisión

1. **`tournament.instrument`** (migración `0120`), nulo salvo en un torneo de músicos y solo con `entity_type = 'artist'`. No hay un tipo de
   entidad nuevo: un músico es un artista y las restricciones, uniones y enlaces existentes valen igual. Los cuadros lo leen de su torneo, así
   que no puede contradecirse, y es fijo como los participantes.
2. **Cinco instrumentos**: guitarra, bajo, batería, teclados y voz. Los nombres de MusicBrainz se asignan con una tabla explícita
   (`src/lib/musicians.ts`). Los coros no cuentan como voz.
   - Descartado: usar los nombres de MusicBrainz. Separan `guitar` de `electric guitar` y partirían la misma pregunta en varias.
   - Descartado: buscar por texto. «bass» está en `bassoon`.
3. **El instrumento registrado sugiere, no exige.** Las sugerencias salen de formaciones y músicos de apoyo; el buscador admite a cualquier
   persona, o artista cuyo tipo todavía no se conoce. Se rechazan grupos y «varios artistas».
   - Descartado: sugerir por créditos de discos. Duplica la lista con quien tocó una vez en una canción.
4. **La nota de artista no participa**: ni siembra ni resuelve cruces, y la API no la devuelve en estos cuadros. Valorar a un artista no dice
   cómo toca. La siembra es el orden en que se eligió.

## Consecuencias

- El mismo músico puede estar en un torneo de guitarristas y en uno de bateristas: son torneos distintos y los votos no se mezclan.
- Un sexto instrumento pide una migración pequeña, su fila en la tabla y sus textos.
- Una tier list de músicos, si se hace, reutiliza las decisiones 1, 2 y 4.
- Ligas, torneos en vivo y enfrentamientos directos siguen sin instrumento.
