## 1. Orden con las vacías al final

- [x] 1.1 `listMyLists`: opción `emptyLast` (fijadas, con elementos, vacías; cada grupo según `sort`)
- [x] 1.2 `GET /api/me/lists`: leer `emptyLast` (`true`/`false`, otro valor `400`); `getMyLists` lo envía cuando se pide
- [x] 1.3 `me/lists/page.tsx` y `MyListsTab` lo piden; los selectores de «Añadir a lista» no
- [x] 1.4 Tests: orden con fijadas vacías y con `sort=alpha`, paginación, sin el parámetro el orden no cambia, valor inválido

## 2. Página y tarjeta

- [x] 2.1 `max-w-6xl`, título más grande, variante de `ListsGrid` de 2/3/5 columnas para Mis listas y Guardadas
- [x] 2.2 `ListsToolbar`: una sola fila en pantallas anchas
- [x] 2.3 `ListCard`: acción junto al título y línea de datos única con ícono de audiencia; mensajes de cantidad por tipo
- [x] 2.4 `ListCoverMosaic`: fotos cuadradas en `/me/lists`
- [x] 2.5 Tests de tarjeta y mosaico (nombre accesible del ícono, círculo por defecto)

## 3. «Por empezar»

- [x] 3.1 Sección con filas: título, chip de tema, enlace al buscador según el tipo, menú ⋯, error y «Guardando…»
- [x] 3.2 Vacías fijadas siguen en «Fijadas»; encabezados según D2
- [x] 3.3 Tests de `MyListsTab`: separación, sin sección cuando no hay vacías, clasificar y eliminar desde una fila

## 4. Crear y detalle

- [x] 4.1 `ListsSection`: al crear, abrir `/me/lists/{id}` (también desde Guardadas y con `?new=1`)
- [x] 4.2 `ListDetail`: enlace al buscador en el estado vacío del dueño
- [x] 4.3 Tests de ambos

## 5. Textos y documentación

- [x] 5.1 `messages/{es,en}/lists.json` y `pnpm run i18n:client-messages`; revisar `/help`
- [x] 5.2 `docs/04-api/contracts.md` (`emptyLast`) y `docs/05-features/lists-and-favorites.md`

## 6. Verificación

- [x] 6.1 Recorrido a 390, 820, 1024 y 1440 px con listas llenas, vacías y fijadas vacías: barra, columnas, filas, crear una lista
- [x] 6.2 `pnpm run verify` sobre el árbol final y `pnpm run build`
