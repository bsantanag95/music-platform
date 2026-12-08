## MODIFIED Requirements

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
