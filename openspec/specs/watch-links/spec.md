# watch-links Specification

## Purpose
Define el bloque «Dónde verlo» de un video de concierto: enlaces a una lista cerrada de proveedores legales, su origen
(MusicBrainz, quien cura o la comunidad), su gestión y la salida que cuenta clics sin datos personales. El sitio enlaza y
no inserta ni reproduce video.
## Requirements
### Requirement: Bloque "Dónde verlo"

La página de un video de concierto SHALL mostrar un bloque "Dónde verlo" con sus enlaces visibles agrupados por tipo de
oferta en este orden: Gratis, Suscripción, Alquiler o compra, Edición física. Cada enlace SHALL mostrar el nombre del
proveedor, indicar que abre otro sitio y abrirse en una pestaña nueva. El bloque SHALL mostrar como máximo 8 enlaces y
"Ver N más" para el resto, y SHALL incluir el aviso "La disponibilidad puede variar según tu país." Sin enlaces, el
bloque SHALL decir "Todavía no sabemos dónde verlo." y, con sesión y sin el disco en Pendiente, SHALL ofrecer agregarlo
a Pendiente. Un disco que no es video de concierto SHALL NOT mostrar el bloque. El sitio SHALL NOT insertar ni
reproducir video.

#### Scenario: Video con opciones

- **WHEN** una persona abre un video con un enlace de YouTube gratis y uno de Amazon de edición física
- **THEN** ve "Gratis: YouTube ↗" antes de "Edición física: Amazon ↗" y el aviso de disponibilidad por país

#### Scenario: Video sin opciones

- **WHEN** un usuario abre un video sin enlaces que no tiene en Pendiente
- **THEN** el bloque dice "Todavía no sabemos dónde verlo." y ofrece agregarlo a Pendiente

#### Scenario: Álbum de estudio

- **WHEN** una persona abre un álbum de estudio
- **THEN** la página no muestra el bloque

### Requirement: Proveedores permitidos

Un enlace SHALL apuntar por `https` a un proveedor de la lista cerrada: YouTube, Stingray Qello, nugs.net, Veeps, Prime
Video, Amazon, Bandcamp o el sitio oficial del artista del disco (el dominio de su enlace oficial o un subdominio de él, como su tienda). Un mismo producto de Amazon en varios países SHALL guardarse como un solo enlace por disco. El proveedor SHALL
derivarse del dominio de la URL; una URL de otro dominio SHALL rechazarse con `400 WATCH_LINK_PROVIDER_NOT_ALLOWED`, y la
sincronización con MusicBrainz SHALL ignorarla. Cada enlace SHALL tener un origen (MusicBrainz, quien cura o una sugerencia aprobada de la comunidad) y un tipo de oferta (gratis, suscripción,
alquiler o compra, edición física), con un valor por defecto según el proveedor.

#### Scenario: Dominio no permitido

- **WHEN** quien cura agrega una URL de un sitio de descargas
- **THEN** la API responde `400 WATCH_LINK_PROVIDER_NOT_ALLOWED` y no se guarda nada

#### Scenario: Sitio oficial

- **WHEN** quien cura agrega una URL del dominio del enlace oficial del artista
- **THEN** se guarda como proveedor "sitio oficial" de tipo Gratis

### Requirement: Enlaces desde MusicBrainz

Al sincronizar las ediciones de un disco, el sistema SHALL tomar, en la misma petición, las relaciones de URL de
streaming gratuito, streaming, compra digital, compra por correo y ASIN de Amazon de sus ediciones oficiales con medio
de video cuyo dominio sea un proveedor permitido, y SHALL reemplazar con ellas los enlaces de origen MusicBrainz del
disco. Un enlace que quien cura ocultó SHALL seguir oculto aunque MusicBrainz lo vuelva a declarar. La sincronización
SHALL NOT modificar los enlaces que agregó quien cura.

#### Scenario: MusicBrainz declara un enlace de YouTube

- **WHEN** una edición oficial en DVD declara streaming gratuito en un video de YouTube
- **THEN** el disco muestra ese enlace en Gratis

#### Scenario: MusicBrainz retira un enlace

- **WHEN** MusicBrainz deja de declarar un enlace y se vuelven a sincronizar las ediciones
- **THEN** ese enlace deja de mostrarse

#### Scenario: Enlace oculto

- **WHEN** quien cura ocultó un enlace de MusicBrainz y la sincronización lo trae de nuevo
- **THEN** sigue sin mostrarse

### Requirement: Gestión de enlaces por quien cura

Con el permiso `catalog.curate`, el bloque SHALL ofrecer "Gestionar enlaces" para agregar un enlace (URL y tipo de
oferta), ocultar uno de MusicBrainz o borrar uno propio. Agregar a un disco que no es video SHALL responder
`409 WATCH_LINK_NOT_VIDEO`; una URL ya presente en el disco, `409 WATCH_LINK_DUPLICATE`. Cada acción SHALL quedar en el
registro de curación con quién, qué y cuándo. Sin el permiso, la API SHALL responder `403` y el control SHALL NOT
mostrarse.

#### Scenario: Agregar un enlace de Stingray Qello

- **WHEN** quien cura agrega la URL de Stingray Qello de un video
- **THEN** aparece en Suscripción y el registro de curación guarda la acción

#### Scenario: Persona sin permiso

- **WHEN** un usuario sin `catalog.curate` llama a la API de enlaces
- **THEN** recibe `403`

### Requirement: Salida contada sin datos personales

Cada enlace del bloque SHALL apuntar a una redirección propia por id de enlace que responde `302` a la URL guardada y
suma un clic al total del enlace en el día. La redirección SHALL aceptar solo ids de enlaces visibles (`404` para los
demás) y SHALL NOT aceptar una URL de destino como parámetro. El conteo SHALL NOT guardar usuario, IP, agente de usuario
ni cookie, y SHALL excluir las peticiones `HEAD` y los agentes que se declaran bot.

#### Scenario: Clic en un enlace

- **WHEN** una persona pulsa "YouTube ↗" en un video
- **THEN** se abre YouTube en otra pestaña y el total de ese enlace en el día sube en 1

#### Scenario: Enlace oculto

- **WHEN** alguien abre la redirección de un enlace oculto
- **THEN** recibe `404`

#### Scenario: Bot declarado

- **WHEN** un rastreador que se declara bot sigue la redirección
- **THEN** recibe el `302` y el total no cambia

