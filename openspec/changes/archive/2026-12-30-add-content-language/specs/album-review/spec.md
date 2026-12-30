## ADDED Requirements

### Requirement: Idioma de la reseña elegido por su autor

El formulario de reseña SHALL ofrecer un selector de idioma con «Detectar automáticamente» como valor inicial y la lista cerrada de idiomas. Al editar, SHALL
mostrar el idioma elegido antes por el autor, o «Detectar automáticamente» si lo detectó el sistema. La API SHALL aceptar `language` opcional al crear y editar
una reseña, con un código de la lista o `"auto"`. Un idioma elegido por el autor SHALL conservarse al editar el cuerpo sin enviar `language`; uno detectado
SHALL volver a detectarse. No enviar `language` al crear o reemplazar una reseña SHALL equivaler a `"auto"`.

#### Scenario: Publicar sin tocar el selector
- **WHEN** alguien publica una reseña de un párrafo en italiano sin cambiar el selector
- **THEN** la reseña queda con idioma `it`, detectado por el sistema

#### Scenario: Elegir el idioma
- **WHEN** alguien escribe una reseña en gallego y elige «gallego»
- **THEN** la reseña queda con idioma `gl`, elegido por su autor

#### Scenario: Editar el cuerpo de una reseña con idioma elegido
- **WHEN** el autor de esa reseña corrige una frase por la API sin enviar `language`
- **THEN** la reseña conserva `gl`

#### Scenario: Volver a la detección automática
- **WHEN** el autor edita su reseña y elige «Detectar automáticamente»
- **THEN** el sistema detecta el idioma sobre el cuerpo vigente

#### Scenario: Editar solo el título
- **WHEN** el autor cambia solo el título de su reseña
- **THEN** el idioma no cambia

#### Scenario: Idioma no admitido
- **WHEN** una petición envía un `language` que no es `"auto"` ni un código de la lista
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no escribe nada
