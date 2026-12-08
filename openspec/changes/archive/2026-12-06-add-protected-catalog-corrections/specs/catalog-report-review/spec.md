## MODIFIED Requirements

### Requirement: Estados y cierre de un reporte

Un reporte SHALL nacer `pending` y SHALL poder pasar a `on_hold` y volver. SHALL cerrarse como `resolved` (código
`corrected`, `already_available`, en un disco que faltaba `added_manually` con el disco creado, en una sugerencia de
foto `photo_applied`, o en un dato corregido en la aplicación `corrected_here`), `rejected` (código `no_evidence`,
`not_an_error` o `not_supported`, con nota obligatoria) o `duplicate` (con el reporte original). El código
`photo_applied` SHALL alcanzarse solo publicando la foto, y una sugerencia de foto SHALL NOT cerrarse como `corrected`.
El código `corrected_here` SHALL alcanzarse solo aplicando una corrección sobre la ficha y el dato del reporte. La nota
SHALL tener hasta 500 caracteres y la verá quien reportó. Un reporte cerrado SHALL NOT cambiar de estado
(`409 CATALOG_REPORT_CLOSED`), tampoco con dos cierres simultáneos. Cuando un reporte resuelto tiene disco resultante, el
aviso a quien reportó SHALL enlazar a ese disco.

#### Scenario: Resolver

- **WHEN** quien cura cierra un reporte como resuelto con código `corrected`
- **THEN** el reporte queda resuelto con quién y cuándo, y sale de la cola de pendientes

#### Scenario: Rechazar sin nota

- **WHEN** se intenta rechazar un reporte sin nota
- **THEN** la API responde `400` con `VALIDATION_ERROR` y el reporte no cambia

#### Scenario: En espera

- **WHEN** quien cura pone un reporte en espera
- **THEN** sigue abierto, se ve con el filtro "En espera" y no se avisa a quien reportó

#### Scenario: Duplicado de sí mismo

- **WHEN** se intenta marcar un reporte como duplicado de sí mismo o de uno inexistente
- **THEN** la API responde `400` o `404` y el reporte no cambia

#### Scenario: Dos cierres a la vez

- **WHEN** dos personas con permiso cierran el mismo reporte a la vez
- **THEN** solo una lo cierra, la otra recibe `409` y se emite un solo aviso

#### Scenario: Resuelto agregando el disco

- **WHEN** quien cura crea el disco desde un reporte "Falta un disco" y lo cierra como agregado a mano
- **THEN** quien reportó recibe un aviso que enlaza al disco nuevo

#### Scenario: Agregado a mano sin disco

- **WHEN** se intenta cerrar como `added_manually` sin un disco manual del artista del reporte
- **THEN** la API responde `400` con `VALIDATION_ERROR` y el reporte no cambia

#### Scenario: Foto aplicada sin publicarla

- **WHEN** se intenta cerrar una sugerencia de foto con código `photo_applied` desde el cierre genérico
- **THEN** la API responde `400` con `VALIDATION_ERROR` y el reporte no cambia

#### Scenario: Corregido aquí

- **WHEN** quien cura aplica una corrección desde un reporte sobre ese dato
- **THEN** el reporte queda resuelto como corregido aquí y quien reportó recibe un aviso que enlaza a la ficha

#### Scenario: Corregido aquí sin corrección

- **WHEN** se intenta cerrar un reporte como `corrected_here` desde el cierre genérico, o aplicar una corrección con un
  reporte de otra ficha o de otro dato
- **THEN** la API responde `400` con `VALIDATION_ERROR`, y ni el reporte ni el dato cambian

### Requirement: Registro de las acciones de curación

Cada cambio de estado, cada actualización desde la fuente y cada corrección aplicada, mantenida o quitada SHALL quedar
registrada con quién, cuándo, la ficha, el reporte de origen si lo hay y un resumen del resultado. El registro SHALL NOT
generar avisos de moderación.

#### Scenario: Auditoría de una actualización

- **WHEN** quien cura actualiza un álbum desde un reporte
- **THEN** queda una acción con su cuenta, el álbum, el reporte y el resumen de lo que cambió

#### Scenario: Auditoría de una corrección

- **WHEN** quien cura quita la corrección del título de una canción
- **THEN** queda una acción con su cuenta, la canción y los valores antes y después
