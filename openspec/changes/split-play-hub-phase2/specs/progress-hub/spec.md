## ADDED Requirements

### Requirement: Resúmenes para compartir en Progreso

La pestaña Discografías de `/me/progress` SHALL mostrar al pie, bajo el rótulo "Para compartir", dos bloques: "Tu año en discos", con los años que
tienen escuchas, y "Tus discografías valoradas", con hasta 12 artistas con 3 discos valorados o más, de mayor a menor cantidad. Cada uno MUST enlazar a
su página. Un bloque sin datos MUST omitirse, y el rótulo también si faltan los dos. Las otras dos pestañas MUST NOT mostrarlos ni leerlos. Los
filtros de los recorridos MUST NOT afectarlos.

#### Scenario: Con escuchas y discos valorados
- **WHEN** una persona con escuchas de 2026 y 4 discos valorados de un artista abre `/me/progress`
- **THEN** ve su año 2026 y ese artista al pie de la pestaña Discografías

#### Scenario: Sin recorridos
- **WHEN** no tiene ningún recorrido pero sí escuchas de 2026
- **THEN** ve el estado vacío de los recorridos y, debajo, su año 2026

#### Scenario: Otra pestaña
- **WHEN** abre `/me/progress?tab=lists`
- **THEN** el bloque no aparece
