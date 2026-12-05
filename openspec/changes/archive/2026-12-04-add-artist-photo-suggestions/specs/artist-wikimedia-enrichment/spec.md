## MODIFIED Requirements

### Requirement: Foto libre con crédito

La foto del artista SHALL provenir de un archivo de Wikimedia Commons: el de la propiedad de imagen (P18) de su entidad
de Wikidata o, si quien cura el catálogo publicó otra a partir de una sugerencia, el archivo elegido, que SHALL tener
prioridad. El sistema SHALL aceptar la foto solo si los metadatos del archivo en Commons declaran una licencia libre de
una lista permitida (dominio público, CC0, CC BY y CC BY-SA en cualquier versión) y SHALL rechazar cualquier archivo
marcado como no libre o con licencia desconocida. Por cada foto aceptada el sistema SHALL guardar el nombre del
archivo, el autor, el nombre corto de la licencia, el enlace a la licencia y el enlace a la página del archivo, para
mostrar el crédito que exige la licencia. El sistema SHALL servir una miniatura de Commons de a lo sumo 500 px de ancho
y SHALL NOT usar nunca la miniatura del resumen de Wikipedia.

#### Scenario: Foto CC BY-SA

- **WHEN** la imagen de Wikidata de Kuervos del Sur es un archivo de Commons con licencia
  CC BY-SA 4.0 y autora Carolina Marlene Gatica Molina
- **THEN** el artista guarda la foto con autora, licencia "CC BY-SA 4.0" y los enlaces a la
  licencia y al archivo

#### Scenario: Foto en dominio público

- **WHEN** la imagen de Wikidata está en dominio público
- **THEN** se acepta y se guarda con la licencia "Dominio público" y el autor declarado

#### Scenario: Miniatura no libre del resumen de Wikipedia

- **WHEN** el resumen de Wikipedia en inglés de un artista trae como miniatura una imagen de
  uso justo alojada fuera de Commons
- **THEN** el sistema no la usa como foto del artista

#### Scenario: Licencia no permitida

- **WHEN** el archivo de Commons declara una licencia fuera de la lista permitida o no
  declara licencia
- **THEN** el artista queda sin foto

#### Scenario: Foto elegida frente a Wikidata

- **WHEN** un artista tiene una foto elegida y su entidad de Wikidata declara otra imagen
- **THEN** la ficha sigue mostrando la elegida

### Requirement: Actualización y aislamiento de fallos

El enriquecimiento desde Wikimedia SHALL ejecutarse en segundo plano cuando el artista nunca
se enriqueció o su último enriquecimiento tiene más de 30 días, y SHALL NOT bloquear la
respuesta de la página. Un fallo de Wikimedia (red, límite de uso, entidad borrada) SHALL
conservar los datos guardados anteriormente y SHALL NOT impedir que la página se construya.
Si una actualización encuentra que la foto ya no existe o dejó de tener una licencia
permitida, SHALL quitarla. Una foto elegida SHALL verificarse por su propio archivo, también
en un artista sin enlace a Wikidata; si deja de cumplir, SHALL quitarse y el artista SHALL
volver a regirse por la imagen de Wikidata. Un script de backfill SHALL enriquecer los
artistas existentes en lote, con opciones de límite y de simulación sin escritura.

#### Scenario: Wikimedia no responde

- **WHEN** Wikidata responde con error durante la actualización de un artista ya
  enriquecido
- **THEN** el artista conserva su foto y su resumen anteriores

#### Scenario: Foto borrada de Commons

- **WHEN** una actualización encuentra que el archivo de la foto fue borrado de Commons
- **THEN** el artista queda sin foto

#### Scenario: La foto elegida se conserva

- **WHEN** se actualiza un artista cuya foto elegida sigue existiendo y siendo libre
- **THEN** la foto se conserva y su crédito se actualiza

#### Scenario: La foto elegida se borra de Commons

- **WHEN** una actualización encuentra que el archivo elegido fue borrado
- **THEN** la foto elegida se quita y el artista muestra la imagen libre de Wikidata, o ninguna

#### Scenario: Elegida en un artista sin Wikidata

- **WHEN** se actualiza un artista sin enlace a Wikidata que tiene una foto elegida
- **THEN** la foto se verifica y se conserva mientras siga libre

### Requirement: Retiro de una foto a pedido

El sistema SHALL permitir retirar la foto de un artista a pedido mediante un script
operativo, dejando una marca que impide volver a asignarle esa foto en actualizaciones
posteriores hasta que la marca se quite. El retiro SHALL quitar también una foto elegida, y
mientras la marca exista SHALL NOT aceptarse ni publicarse sugerencias para ese artista.

#### Scenario: Retiro

- **WHEN** se retira la foto de un artista con el script
- **THEN** la foto deja de mostrarse y la siguiente actualización no la vuelve a asignar

#### Scenario: Sugerencia sobre una foto retirada

- **WHEN** alguien sugiere una foto para un artista con la marca de retiro
- **THEN** la API responde `409` y no crea la sugerencia
