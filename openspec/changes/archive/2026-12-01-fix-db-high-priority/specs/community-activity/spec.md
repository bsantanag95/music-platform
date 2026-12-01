## ADDED Requirements

### Requirement: Paginación por cursor de "Recientes" y "Tú"

`GET /api/activity/recent` (fuente "Recientes") y `GET /api/me/recent-activity` (fuente "Tú" y "Tu rastro reciente" de
Inicio) SHALL paginar por cursor: la primera página se pide sin `cursor` y cada página siguiente con el `nextCursor` de la
anterior, y la respuesta SHALL tener la forma `{ entries, pageSize, nextCursor, hasNext }`. El cursor SHALL ser opaco para
el cliente. Recorrer las páginas siguiendo `nextCursor` SHALL devolver cada entrada exactamente una vez, de la más reciente
a la más antigua, sin importar cómo se repartan las entradas entre las fuentes que componen la lista (valoraciones,
comentarios, reseñas, escuchas y demás), con o sin filtro de tipo. `nextCursor` SHALL ser `null` en la última página. Un
cursor que no fue emitido por el sistema o un tamaño de página fuera de rango SHALL responder `400` con código
`VALIDATION_ERROR`.

#### Scenario: "Cargar más" recorre toda la actividad reciente

- **WHEN** una persona abre "Recientes" con el filtro de valoraciones y pulsa "cargar más" hasta que no quedan más
- **THEN** ve todas las valoraciones visibles de perfiles públicos exactamente una vez, de la más reciente a la más antigua

#### Scenario: "Cargar más" en el rastro propio

- **WHEN** una persona con sesión abre la pestaña "Tú" y pulsa "cargar más" hasta que no quedan más
- **THEN** ve toda su actividad propia exactamente una vez, aunque una sola fuente (por ejemplo, sus valoraciones) tenga
  más entradas que una página

#### Scenario: Cursor inválido

- **WHEN** un cliente pide `GET /api/activity/recent?cursor=xyz`
- **THEN** recibe `400` con `{ error, code: "VALIDATION_ERROR" }`
