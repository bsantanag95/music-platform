# error-reporting Specification

## Purpose
Define qué ve y qué puede hacer una persona cuando una página falla: la pantalla de error común, el código de
referencia que la enlaza con el log del servidor y el aviso que puede copiar o enviar por correo. La aplicación no
recoge ni guarda fallos por su cuenta; los reportes de datos del catálogo son una capacidad aparte.

## Requirements
### Requirement: Pantalla de error de ruta común

Toda pantalla de error de ruta SHALL mostrar un título, una explicación sin el mensaje técnico del error, la acción
"Reintentar" y la forma de avisar del fallo. Todas las pantallas de error de ruta de la aplicación SHALL compartir ese
comportamiento, y la suite de tests SHALL fallar si una pantalla de error de ruta no lo usa.

#### Scenario: Falla una página
- **WHEN** una página lanza un error no controlado
- **THEN** se muestran el título, la explicación, "Reintentar" y el acceso a los datos del aviso
- **AND** el mensaje y la traza del error no aparecen en pantalla

#### Scenario: Reintentar
- **WHEN** la persona pulsa "Reintentar"
- **THEN** se vuelve a intentar mostrar la página

#### Scenario: Pantalla de error nueva sin el comportamiento común
- **WHEN** se agrega una pantalla de error de ruta que no usa el comportamiento común
- **THEN** la suite de tests falla

### Requirement: Código de referencia

Cuando el error trae un identificador del servidor, la pantalla SHALL mostrarlo como código de referencia, el mismo que
queda registrado en el log del servidor. Cuando no lo trae, la pantalla SHALL NOT mostrar ni generar un código.

#### Scenario: Error ocurrido en el servidor
- **WHEN** la página falla en el servidor y el error trae identificador
- **THEN** la pantalla muestra ese código y los datos del aviso lo incluyen

#### Scenario: Error ocurrido solo en el navegador
- **WHEN** el error no trae identificador
- **THEN** no se muestra ningún código y el aviso se puede copiar o enviar igual, sin línea de código

### Requirement: Contenido del aviso

El aviso de un fallo SHALL contener solo el código de referencia (si existe), la ruta de la página sin parámetros de
consulta ni fragmento, la fecha y hora en UTC y la identificación del navegador, con sus etiquetas en el idioma de la
interfaz y un espacio para que la persona describa qué hacía. El aviso SHALL NOT incluir el mensaje ni la traza del error,
cookies, tokens ni datos de la cuenta. La persona SHALL poder ver ese contenido en la pantalla antes de enviarlo.

#### Scenario: Página con un token en la dirección
- **WHEN** falla una página cuya dirección lleva `?token=…` o un fragmento
- **THEN** el aviso incluye la ruta sin nada de lo que sigue a `?` o `#`

#### Scenario: Error con un mensaje que contiene datos
- **WHEN** el mensaje del error contiene datos de una consulta o de una persona
- **THEN** ese mensaje no aparece en el aviso

#### Scenario: Revisar los datos
- **WHEN** la persona despliega los datos del aviso
- **THEN** ve exactamente el texto que se copiaría o iría en el correo

### Requirement: Copiar los datos del fallo

La pantalla SHALL ofrecer copiar el aviso al portapapeles y SHALL confirmar el resultado. Si el navegador no permite
copiar, SHALL decirlo y dejar el texto a la vista y seleccionable.

#### Scenario: Copia correcta
- **WHEN** la persona pulsa "Copiar los datos del fallo" y el navegador lo permite
- **THEN** el aviso queda en el portapapeles y la pantalla lo confirma

#### Scenario: Copia rechazada
- **WHEN** el navegador rechaza la copia
- **THEN** la pantalla lo indica y muestra el texto para seleccionarlo a mano

### Requirement: Reportar el fallo por correo

Solo cuando hay una casilla de soporte configurada, la pantalla SHALL ofrecer "Reportar el fallo", que abre en el programa
de correo de la persona un mensaje dirigido a esa casilla con asunto y cuerpo ya escritos, y SHALL mostrar la dirección.
Sin casilla configurada, o con un valor que no es una dirección, la pantalla SHALL NOT ofrecer el correo ni mostrar
ninguna dirección. La aplicación SHALL NOT enviar ni guardar el aviso por su cuenta.

#### Scenario: Con casilla configurada
- **WHEN** falla una página y hay una casilla de soporte configurada
- **THEN** "Reportar el fallo" abre un correo a esa casilla con el código en el asunto, si existe, y el aviso en el cuerpo

#### Scenario: Sin casilla configurada
- **WHEN** falla una página y no hay casilla de soporte configurada
- **THEN** solo se puede ver y copiar el aviso, y no aparece ninguna dirección de correo

#### Scenario: Nada sale sin la persona
- **WHEN** se muestra la pantalla de error y la persona no hace nada
- **THEN** la aplicación no envía ni registra ningún aviso

