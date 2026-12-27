## MODIFIED Requirements

### Requirement: Bloque "Sobre el género"

El Resumen SHALL mostrar, después de sus demás secciones y antes de los créditos de las fotos, el bloque "Sobre el género" con el texto del idioma de la ruta; si falta,
el del otro idioma indicando cuál es. SHALL mostrar el primer párrafo, de hasta unos 600 caracteres cortados en límite
de oración, y el resto tras un control desplegable. El bloque SHALL incluir de forma visible la atribución "Fuente:
Wikipedia" con enlace al artículo (con su título) y a la licencia CC BY-SA 4.0. Un género sin texto SHALL NOT mostrar
el bloque ni un hueco.

#### Scenario: Texto en el idioma de la ruta

- **WHEN** una persona abre `/es/genre/shoegaze` y existe el texto en español
- **THEN** ve el primer párrafo, "Leer más" y "Fuente: Wikipedia" enlazando al artículo y a la licencia

#### Scenario: Respaldo en otro idioma

- **WHEN** no hay texto en español pero sí en inglés
- **THEN** el bloque muestra el texto en inglés indicando que está en inglés

#### Scenario: Título del artículo distinto del nombre

- **WHEN** el artículo se titula "Música culta" y el género se muestra como "música clásica"
- **THEN** la atribución nombra el título del artículo

#### Scenario: Género sin texto

- **WHEN** el género no tiene texto en ningún idioma
- **THEN** el Resumen no muestra el bloque
