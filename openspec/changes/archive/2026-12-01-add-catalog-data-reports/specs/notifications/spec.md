## ADDED Requirements

### Requirement: Aviso de cierre de un reporte de datos

Cuando un reporte de datos se cierra (resuelto, rechazado o duplicado), el sistema SHALL crear en la misma transacción
una notificación `catalog_report` para quien lo envió, sin actor, que muestre el resultado, a qué se refería y la nota
del curador, y que enlace a la ficha cuando la hay. SHALL aparecer en "Para ti", SHALL NOT poder desactivarse, SHALL
NOT emitirse al pasar a "en espera" ni cuando quien cierra es quien reportó, y SHALL NOT identificar a quien cerró.

#### Scenario: Reporte resuelto

- **WHEN** quien cura cierra como resuelto el reporte de Ana sobre un álbum
- **THEN** Ana tiene una notificación `catalog_report` en "Para ti" que dice que se resolvió y enlaza al álbum

#### Scenario: Reporte rechazado

- **WHEN** se rechaza el reporte de Ana con una nota
- **THEN** Ana ve el rechazo con esa nota y sin el nombre de quien lo cerró

#### Scenario: Reporte propio

- **WHEN** quien cura cierra un reporte que él mismo envió
- **THEN** no recibe ninguna notificación

#### Scenario: Intentar desactivarlo

- **WHEN** una petición intenta desactivar `catalog_report`
- **THEN** la API responde `400` con código `VALIDATION_ERROR`
