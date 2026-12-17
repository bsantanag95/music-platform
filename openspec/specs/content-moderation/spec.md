# Content Moderation

## Purpose

Reportes de contenido, moderación de comentarios y reseñas, y sanciones limitadas sobre usuarios.
## Requirements
### Requirement: Reportar contenido social

Un usuario autenticado SHALL poder reportar un comentario o una reseña visible indicando un motivo
válido. El reporte SHALL conservar autor, objetivo, motivo y fecha, y SHALL evitar duplicados
abiertos del mismo autor sobre el mismo objetivo.

#### Scenario: Reporte válido
- **WHEN** un usuario autenticado reporta una reseña visible con un motivo válido
- **THEN** se crea un reporte pendiente asociado a la reseña y al usuario que reporta

#### Scenario: Reporte anónimo
- **WHEN** una persona sin sesión intenta reportar contenido
- **THEN** la API responde `401` y no crea el reporte

### Requirement: Moderar comentarios y reseñas

Un moderador SHALL poder ocultar y restaurar comentarios o reseñas mediante acciones reversibles
desde una superficie web protegida y mediante sus endpoints correspondientes. La acción SHALL
registrar actor, objetivo, tipo de acción, motivo y fecha. El borrado físico del autor SHALL seguir
siendo distinto de la ocultación por moderación.

#### Scenario: Moderador oculta contenido
- **WHEN** un moderador oculta un comentario reportado con un motivo desde la cola o su endpoint
- **THEN** el contenido deja de aparecer en listados públicos y queda registrada la acción

#### Scenario: Moderador restaura contenido
- **WHEN** un moderador restaura contenido oculto desde la cola o su endpoint
- **THEN** vuelve a ser elegible para listados públicos y queda registrada la restauración

#### Scenario: Usuario común intenta ocultar contenido ajeno
- **WHEN** un usuario sin permiso de moderación intenta ocultar una reseña ajena por UI o HTTP
- **THEN** la API responde `403` y el contenido no cambia

### Requirement: Sanciones limitadas sobre usuarios

Un moderador SHALL poder crear y revocar una restricción temporal `social_activity` mediante una
superficie web protegida y sus endpoints, con motivo, fecha de inicio y expiración. Esta acción
SHALL no permitir modificar credenciales, identidades, email, username, roles ni eliminar la
cuenta.

#### Scenario: Suspensión temporal aplicada
- **WHEN** un moderador aplica una restricción social con expiración futura
- **THEN** se registra la restricción y las mutaciones sociales del usuario quedan bloqueadas al iniciar

#### Scenario: Moderador intenta administrar una cuenta
- **WHEN** un moderador intenta cambiar la contraseña, email o roles de un usuario desde la superficie
- **THEN** la operación es rechazada por falta de permiso

### Requirement: Reportar un perfil de usuario

Un usuario autenticado SHALL poder reportar el perfil de otro usuario con un motivo, y ese reporte
SHALL alimentar la misma cola de moderación que los reportes de comentarios y reseñas.

#### Scenario: Usuario reporta un perfil
- **WHEN** un usuario autenticado envía un reporte con `targetType: "user"`, `targetId` y motivo
- **THEN** se crea un reporte pendiente con objetivo usuario, sin duplicar reportes pendientes del
  mismo autor sobre el mismo perfil

#### Scenario: Auto-reporte
- **WHEN** un usuario intenta reportar su propio perfil
- **THEN** la API responde `400` con `VALIDATION_ERROR` y no crea el reporte

#### Scenario: Perfil inexistente
- **WHEN** se reporta un `targetId` que no corresponde a ningún usuario
- **THEN** la API responde `404` con `USER_NOT_FOUND`

### Requirement: Cola de moderación con reportes de perfil

La cola SHALL listar reportes de perfil con el estado, el motivo, el autor del reporte y el usuario
reportado, y SHALL permitir resolverlos/descartarlos con auditoría.

#### Scenario: Moderador revisa un reporte de perfil
- **WHEN** un moderador abre la cola con reportes de perfil
- **THEN** ve el usuario reportado enlazado a su perfil y puede resolver o descartar el reporte

#### Scenario: Resolución con auditoría
- **WHEN** un moderador resuelve un reporte de perfil
- **THEN** se registra una `moderation_action` con `report_resolve` y el `user_id` del objetivo

### Requirement: Acciones desde comentarios y reseñas ajenos

Un usuario autenticado SHALL poder reportar un comentario o reseña ajena con motivo directamente
desde el posteo, sin navegar al perfil. En los comentarios, reportar, bloquear y suspender SHALL
abrirse desde el menú «⋯» del comentario (ver `comment-box`), y el formulario de motivo o de
suspensión SHALL abrirse bajo el comentario, con el foco en su primer campo. Un usuario sin
permisos de moderación SHALL ver únicamente las acciones de reportar y bloquear, y nunca
ocultar/restaurar ni suspender.

#### Scenario: Usuario reporta un comentario ajeno
- **WHEN** un usuario autenticado elige «Reportar» en el menú «⋯» de un comentario ajeno, escribe
  un motivo y confirma
- **THEN** se crea un reporte pendiente de ese comentario y la interfaz confirma el envío en la fila
  del comentario

#### Scenario: Usuario normal no ve acciones de moderación
- **WHEN** un usuario sin permisos de plataforma ve un posteo ajeno
- **THEN** solo ve reportar y bloquear, nunca ocultar/restaurar ni suspender

#### Scenario: Reseñas sin cambios
- **WHEN** un usuario autenticado ve una reseña ajena
- **THEN** las acciones de reportar y bloquear se muestran como hasta ahora

### Requirement: Cola de reportes para moderación

La superficie de moderación SHALL listar reportes autorizados con estado, tipo de objetivo, motivo,
autor, fecha y referencia al contenido. La consulta SHALL exigir `moderation.review_content`.

#### Scenario: Moderador consulta reportes pendientes
- **WHEN** un moderador abre la cola sin filtros
- **THEN** recibe reportes pendientes ordenados por fecha descendente con paginación

#### Scenario: Usuario normal consulta la cola
- **WHEN** un usuario sin `moderation.review_content` solicita la cola
- **THEN** la API responde `403` con un código de permiso insuficiente y no devuelve reportes

### Requirement: Acciones reversibles desde la cola

La interfaz SHALL permitir a un moderador ocultar o restaurar comentarios, reseñas y listas con un
motivo obligatorio. El backend SHALL reutilizar los servicios de moderación y registrar la acción.

#### Scenario: Moderador oculta contenido
- **WHEN** un moderador confirma ocultar un objetivo con un motivo válido
- **THEN** la API actualiza el estado, registra actor/motivo/fecha y la cola refleja el nuevo estado

#### Scenario: Motivo ausente
- **WHEN** se intenta ocultar o restaurar contenido sin motivo
- **THEN** la API responde `400` con `VALIDATION_ERROR` y no cambia el contenido

#### Scenario: Usuario sin permiso intenta ocultar contenido
- **WHEN** un usuario sin permiso llama directamente al endpoint de ocultación
- **THEN** la API responde `403` y no modifica el objetivo

### Requirement: Gestión operativa de suspensión social

La superficie de moderación SHALL permitir crear y revocar restricciones `social_activity` con motivo
y expiración, sin permitir cambiar roles, credenciales o identidad del usuario.

#### Scenario: Moderador suspende actividad social
- **WHEN** un moderador confirma una suspensión con expiración futura
- **THEN** se crea la restricción y la interfaz muestra su estado y fecha de expiración

#### Scenario: Moderador revoca suspensión
- **WHEN** un moderador revoca una restricción activa
- **THEN** se registra la revocación y el usuario puede volver a ejecutar mutaciones sociales permitidas

#### Scenario: Suspensión inválida
- **WHEN** se envía una expiración pasada o un motivo vacío
- **THEN** la API responde `400` y no crea la restricción

### Requirement: Reportar un concierto

Un usuario autenticado SHALL poder reportar un concierto que puede ver con `POST /api/concerts/{id}/report` y un motivo
(`did_not_happen`, `duplicate` o `wrong_data`) con un texto opcional. SHALL existir a lo sumo un reporte abierto por
persona y concierto. Sin sesión la API SHALL responder `401`.

#### Scenario: Reporte

- **WHEN** una persona reporta un concierto como "no ocurrió"
- **THEN** se crea un reporte pendiente que aparece en la cola de moderación

#### Scenario: Reporte repetido

- **WHEN** la misma persona vuelve a reportarlo mientras el primero sigue abierto
- **THEN** no se crea otro reporte

### Requirement: Moderar conciertos

Con permiso de moderación SHALL poder ocultarse un concierto, restaurarse (vuelve a confirmado si alguna vez se confirmó,
si no a por confirmar) y fusionarse en otro concierto: los recuerdos enlazados pasan al destino; si la persona ya estaba
en el destino, su recuerdo del origen SHALL quedar sin enlace y no borrarse. El origen SHALL quedar oculto con el enlace
al destino y el destino SHALL reevaluar su confirmación. Cada acción SHALL quedar auditada con su motivo y resolver los
reportes abiertos del concierto.

#### Scenario: Fusionar duplicados

- **WHEN** una moderadora fusiona un concierto con 2 personas en otro donde una de ellas ya estaba
- **THEN** el destino suma a la otra persona, el recuerdo repetido queda sin enlace y el origen queda oculto

#### Scenario: Sin permiso

- **WHEN** una persona sin permiso de moderación intenta ocultar un concierto
- **THEN** la API responde `403`

### Requirement: Reportar un enlace de escucha
Una cuenta con sesión SHALL poder reportar el enlace del creador desde el menú «Escuchar», con un motivo, y MUST NOT tener más de un reporte abierto sobre el
mismo enlace. Las búsquedas automáticas MUST NOT poder reportarse. Si el creador cambia el enlace, el reporte SHALL seguir apuntando al que se reportó.

#### Scenario: Reportar
- **WHEN** una cuenta reporta el enlace de un participante
- **THEN** queda un reporte pendiente y el enlace sigue visible hasta que se revise

#### Scenario: Sin sesión
- **WHEN** se reporta sin sesión
- **THEN** la API responde `401` y no crea el reporte

#### Scenario: Cambiado después del reporte
- **WHEN** el creador cambia el enlace antes de la revisión
- **THEN** moderación ve el contenido reportado y que ya no está en uso

### Requirement: Retirar un enlace de escucha
Quien modera SHALL ver en la cola el enlace reportado con su dirección, el participante y el torneo, y SHALL poder retirarlo y restaurarlo, con registro de la
acción. Retirado, el participante SHALL ofrecer solo las búsquedas, su creador SHALL ver que moderación lo retiró, y ese mismo contenido MUST NOT poder ponerse
otra vez para ese participante en ese torneo. Otro contenido SHALL poder ponerse.

#### Scenario: Retirar
- **WHEN** moderación retira un enlace
- **THEN** deja de verse en todos los cruces y quedan las búsquedas

#### Scenario: Volver a poner lo retirado
- **WHEN** el creador pega el mismo video, aunque sea con otra forma de dirección
- **THEN** se rechaza con el motivo

#### Scenario: Restaurar
- **WHEN** moderación restaura el enlace y el creador no puso otro
- **THEN** vuelve a verse en el menú

#### Scenario: Restaurar con otro puesto
- **WHEN** moderación restaura un enlace y el creador ya había puesto otro
- **THEN** sigue en uso el nuevo, y el restaurado se puede volver a poner

