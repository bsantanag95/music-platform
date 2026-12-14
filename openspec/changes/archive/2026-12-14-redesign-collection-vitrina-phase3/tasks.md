## 1. Color de la carátula

- [x] 1.1 Migración con `cover_color` (con `CHECK` de formato hex) y `cover_color_source` en `release_group`; espejo en `src/db/schema.ts` y en `docs/03-data/sql-model.md`; aplicarla en la BD de scratch
- [x] 1.2 Mover la lectura de píxeles y el contraste de `profiles/tone.ts` a un módulo común, sin cambiar el tono del perfil (sus tests siguen igual)
- [x] 1.3 Función pura del color dominante (D6): cuenta negros, blancos y grises, y ajusta hasta 4,5:1 con tinta o papel; tests con tapa negra, blanca, gris medio, de un color y de dos, y test de propiedades del contraste
- [x] 1.4 Servicio que calcula y guarda con su origen (D7): no guarda ante fallo de red, marca la imagen ilegible y no pisa un cambio simultáneo; tests
- [x] 1.5 Programación en segundo plano al listar (D8), cálculo en el espejo y en la revalidación, y limpieza en el retiro; tests
- [x] 1.6 `scripts/backfill-cover-color.ts` con `--dry-run`, idempotente

## 2. API y orden

- [x] 2.1 `album.coverColor` opcional en el esquema y en la serialización de copias: solo si el origen coincide con la carátula vigente
- [x] 2.2 Orden `artist` con desempate por año, título e id (D4)
- [x] 2.3 Smoke test contra Postgres de scratch: color vigente, color de una carátula anterior, retiro, orden y paginación sin repetidos; `runSmoke`, `ci-list.ts` y `docs/06-operations/smoke-tests.md`
- [x] 2.4 `docs/04-api/contracts.md`

## 3. Vistas

- [x] 3.1 Modos `shelf`, `spines`, `list` con lectura de los valores retirados (D1); conmutador con sus íconos y nombres
- [x] 3.2 El modo en la consulta (D2, D3): parámetros efectivos, páginas de 50, marcador al cambiar y filtros conservados; las mutaciones y el deshacer actualizan la consulta visible
- [x] 3.3 "Filtros" en Lomos: sin Agrupar ni Orden, con la línea que lo explica y la cifra correcta
- [x] 3.4 `SpineShelf` (D5): medidas, repisa, texto vertical, candado, selección, grosor con puntero grueso y movimiento reducido
- [x] 3.5 `EntriesList` (D9) y retiro de `EntriesDetailed` y `EntriesIndex`
- [x] 3.6 Menú `⋯` en `CollectionCopySheet` y aviso de error con el nombre del álbum en Lomos (D10); nada de esto en modo lectura
- [x] 3.7 Lo buscado en Lomos y en Lista (D11)
- [x] 3.8 Textos en español e inglés y `pnpm run i18n:client-messages`
- [x] 3.9 Tests: preferencias antiguas, orden pedido en Lomos, filtros intactos al volver, totales por formato, nombre accesible del lomo, selección, ficha y foco, modo lectura sin gestión

## 4. Documentación

- [x] 4.1 `docs/05-features/physical-collection.md` (también la frase que niega la ruta `/users/[username]/collection`, que ya existe) y `docs/05-features/README.md`
- [x] 4.2 `DESIGN.md`: colores de carátula en los lomos como parte de la excepción de los objetos de la colección
- [x] 4.3 `docs/03-data/data-licensing.md`: se guarda un color derivado de la miniatura, que se borra con el retiro
- [x] 4.4 Revisar Ayuda, Fuentes de datos, Privacidad y Cookies; actualizar en ambos idiomas solo si lo que dicen cambia

## 5. Verificación

- [x] 5.1 Navegador: 1440, 1024 y 375 px, español e inglés; las tres vistas con pocas copias y con 200, títulos largos y en japonés; teclado, selección, quitar con deshacer y movimiento reducido
- [x] 5.2 Revisar los colores con las carátulas reales de la colección del usuario
- [x] 5.3 Colección ajena en Lomos y Lista: sin candados, audiencia, acciones ni rastro de lo buscado
- [x] 5.4 Sin avisos de N+1 y sin que la respuesta espere al cálculo
- [x] 5.5 `pnpm run verify -- --full` y los smoke tests de la colección en la BD de scratch
