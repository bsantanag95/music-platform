## Context

Hay cuatro `error.tsx` (`src/app/[locale]/` y los de `album`, `artist` y `song`), todos componentes cliente con la misma
firma `{ error: Error & { digest?: string }; reset: () => void }` y el mismo contenido: título, explicación y
"Reintentar" mediante `ErrorState`. Ninguno usa `error`. `ErrorState` también sirve a estados de error dentro de la
búsqueda.

En un build de producción, Next.js oculta el mensaje de un error ocurrido en el servidor, entrega al cliente un `digest`
y escribe el error con ese mismo `digest` en la consola del servidor, que hoy es toda la observabilidad
(`docs/02-architecture/scalability-infrastructure.md`). Los errores ocurridos solo en el navegador no traen `digest`.

La única dirección de contacto del código es `CONTACT_EMAIL` en `src/lib/site-links.ts`, declarada ahí mismo como marcador
de posición que no recibe nada.

## Goals / Non-Goals

**Goals:**

- Un solo componente para la pantalla de error de ruta, con código de referencia, datos copiables y enlace de correo.
- Nada se envía ni se guarda desde la aplicación; sin migraciones, API ni dependencias.
- Comportamiento seguro por defecto: sin casilla configurada no se muestra ninguna dirección.

**Non-Goals:**

- Los de la propuesta: captura automática, formulario propio, `global-error.tsx`, estados de error dentro de la página,
  códigos en la API y creación de la casilla.

## Decisions

### 1. Un componente compartido `RouteError`, exigido por un test

`src/components/ui/RouteError.tsx` (cliente) recibe `error` y `reset`, compone `ErrorState` y añade el bloque del aviso.
`ErrorState` gana un `children` opcional para ese bloque; sus usos dentro de la búsqueda no cambian. Cada `error.tsx` queda
como envoltorio mínimo que conserva su contenedor actual.

Un test recorre `src/app` y falla si algún `error.tsx` no usa `RouteError`. Es la forma de que la regla viva en el código
y no solo en un documento. Alternativa descartada: repetir el bloque en los cuatro archivos (se desalinean).

### 2. El código es el `digest` de Next, sin inventar otro

Se muestra `error.digest` cuando existe. No se genera un identificador propio: uno creado en el navegador no aparecería en
ningún log y daría una falsa sensación de rastreo.

El `digest` se calcula a partir del error, así que identifica **qué falló**, no **cada vez** que falló: dos personas con el
mismo fallo pueden ver el mismo código. Por eso el aviso incluye la fecha y hora en UTC (ISO 8601), comparable con los logs,
y los textos dicen "código de referencia", no "número de caso".

### 3. Contenido del aviso: lista cerrada, armada por funciones puras

`src/lib/error-report.ts` arma el texto y el enlace a partir de `{ digest, pathname, date, userAgent }` y de etiquetas ya
traducidas. La función no recibe el objeto `Error`, de modo que el mensaje y la traza no pueden colarse.

- Página: solo la ruta. Se cortan consulta y fragmento porque ahí van los tokens de verificación, cambio de email,
  restablecimiento y baja de correos, además de lo que se buscó.
- La ruta sí puede nombrar un perfil o un elemento (`/users/<usuario>/…`); la persona lo ve antes de enviarlo.
- Navegador: `navigator.userAgent` recortado a un largo máximo.
- El cuerpo termina con un espacio para que la persona cuente qué estaba haciendo.

Los datos se leen del navegador después de montar (efecto), no durante el render, para no depender de `window` en el
servidor.

### 4. Correo si hay casilla; copiar siempre

`NEXT_PUBLIC_SUPPORT_EMAIL`, leída en `src/lib/site-links.ts` como `SUPPORT_EMAIL: string | null`. Un valor vacío o que no
parezca una dirección equivale a no configurada.

- Siempre: un desplegable nativo con los datos del aviso (texto seleccionable) y "Copiar los datos del fallo". Si el
  portapapeles lo rechaza, se dice y el texto queda a la vista.
- Con casilla: además "Reportar el fallo" (`mailto:` con asunto y cuerpo codificados) y la dirección visible, porque en un
  equipo sin programa de correo el enlace no hace nada.

Alternativas descartadas:

- Usar `CONTACT_EMAIL`: hoy los avisos se perderían sin que nadie lo note.
- Un formulario que envíe desde el servidor: necesita proveedor, límites contra abuso y retención; es la fase 3, y además
  la pantalla de error suele aparecer cuando el servidor está fallando.
- Un issue en un repositorio público: exige cuenta ajena y publica la información.

`NEXT_PUBLIC_*` se fija al construir: cambiar la casilla exige un build nuevo. Se acepta; es la única forma sin pasar el
valor por el layout, y no es un secreto.

### 5. Textos informativos

- Ayuda (`info.json`, sección de reportes): un párrafo nuevo que describe la pantalla de error, sin prometer respuesta ni
  plazos; la frase "Si es un error técnico, escríbenos" se conserva para los errores que no son una página caída.
- Privacidad (`legal.json`): fila nueva en la tabla de datos para el aviso que la persona envía por correo (qué lleva, para
  qué, quién lo ve) y un punto en "Por definir" sobre dónde se guardan esos correos y por cuánto tiempo.

### 6. El filtro de errores de consulta conserva el `digest`

La comprobación con un build de producción mostró que `installQueryErrorRedaction` (`src/db/errors.ts`) reemplaza la
impresión de un `DrizzleQueryError` y dejaba fuera el `digest`: justo los fallos de la base, los más probables, quedaban
sin forma de relacionarse con el aviso. La impresión redactada agrega solo esa propiedad; consulta sin parámetros, pila y
causa no cambian.

## Risks / Trade-offs

- [Sin casilla configurada, nadie recibe nada salvo que la persona escriba por otro medio] → la pantalla no promete envío;
  la casilla real queda como pendiente visible antes de abrir al público.
- [La dirección publicada puede recibir spam] → usar una casilla de rol dedicada.
- [Pocas personas escriben; muchos fallos pasan sin aviso] → es el límite conocido de la fase 1; lo cubre la captura
  automática.
- [El `digest` podría no coincidir con lo que se ve en el log] → una tarea lo comprueba con un build de producción y un
  fallo provocado antes de dar el cambio por terminado.
- [Un fallo en el propio bloque del aviso rompería la pantalla de error] → lógica mínima, funciones puras con tests y
  lectura del navegador protegida; "Reintentar" no depende del bloque.

## Migration Plan

Sin migraciones. Se despliega con la variable vacía (solo copiar) y se activa el correo configurándola y reconstruyendo.
Revertir es revertir el commit.

## Open Questions

- ¿Cuál es la casilla real de soporte? No bloquea la implementación. Conviene que coincida con la que reemplace a
  `CONTACT_EMAIL`, que es la que publican la Ayuda y Privacidad.
