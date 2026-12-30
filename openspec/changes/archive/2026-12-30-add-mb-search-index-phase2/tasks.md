## 1. Índice

- [x] 1.1 Índice parcial de discos notorios y búsqueda en dos tramos (D7)
- [x] 1.2 Filtros rápidos: Solista o Grupo, categorías y década, con las mismas reglas que `mapReleaseGroupCategory`
- [x] 1.3 Devolver nivel, notoriedad, total acotado y número de nombres exactos; notoriedad de los candidatos (D4, D5, D6)
- [x] 1.4 Corte de 1 s y pausa tras fallos seguidos (D2)
- [x] 1.5 Cambiar los índices del índice real (sin recargarlo) y medir en frío; decidir los filtros según la meta de D7

## 2. Búsqueda

- [x] 2.1 `remote-source.ts`: elección de fuente y motivos (D1, D2)
- [x] 2.2 `searchArtists` y `searchAlbums` con la fuente elegida y el orden de D4
- [x] 2.3 `source` y `totalCapped` en la API: esquema, manifiesto y `contracts.md`
- [x] 2.4 Métrica y registro (D8)

## 3. Página

- [x] 3.1 «Más de 200», «Cargar más» con su fuente y redirección con la cifra del índice
- [x] 3.2 Enlace «Buscar también en MusicBrainz», en los dos idiomas

## 4. Comprobación

- [x] 4.1 Lista nueva de consultas, evaluación a través de la búsqueda (D9)
- [x] 4.2 Tests unitarios y smoke test con el volcado mínimo, en el CI
- [x] 4.3 Prueba de carga con y sin índice
- [x] 4.4 Recorrido en el navegador, con el índice y sin él (los enlaces de la lista a veces no responden: ya pasa en `main` y va aparte)

## 5. Cierre

- [x] 5.1 ADR nuevo y documentos, con Fuentes de datos en los dos idiomas y su fecha
- [x] 5.2 `pnpm run verify`, build, E2E y smoke tests contra scratch
