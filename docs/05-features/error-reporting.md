# Aviso de fallos técnicos

Cambio `add-error-report-link` (2026-12). Qué puede hacer una persona cuando una página falla. Es distinto de los
[reportes de datos del catálogo](./catalog-reports.md): aquí no hay un dato equivocado, hay algo que no funcionó, y quien
tiene que enterarse es quien opera el servicio.

## La pantalla de error

Toda pantalla de error de ruta (`error.tsx`) usa `src/components/ui/RouteError.tsx`; un test
(`RouteError.enforcement.test.ts`) falla si una nueva no lo hace. Muestra:

- El título, una explicación sin el mensaje técnico y **Reintentar**.
- El **código de referencia**, solo si el error trae `digest` (errores ocurridos en el servidor). No se genera otro.
- **Copiar los datos del fallo** y el desplegable **Ver los datos del aviso**, con exactamente el texto que se copia o va
  en el correo. Si el navegador no permite copiar, el desplegable se abre.
- **Reportar el fallo** (correo ya escrito, con la dirección a la vista), solo si hay casilla de soporte configurada.

Los estados de error dentro de una página (búsqueda, usuarios) conservan solo el reintento.

## Qué lleva el aviso

| Dato | Detalle |
|---|---|
| Código de referencia | Si existe. Sale también en el asunto |
| Página | Solo la ruta: sin consulta ni fragmento, donde viajan tokens y búsquedas. Puede nombrar un perfil o un elemento |
| Fecha y hora | UTC, ISO 8601, del momento en que apareció la pantalla |
| Navegador | `navigator.userAgent`, recortado a 300 caracteres |
| Lo que la persona escriba | El cuerpo termina con «¿Qué estabas haciendo?» |

Nunca van el mensaje ni la traza del error, cookies, tokens ni datos de la cuenta: `src/lib/error-report.ts` ni siquiera
recibe el objeto del error. **La aplicación no envía ni guarda nada**; el aviso sale del correo de la persona.

## Relacionar un aviso con el log

El `digest` se calcula a partir del error: identifica **qué** falló, no cada vez que falló, y dos personas pueden ver el
mismo. El filtro que oculta los parámetros de las consultas fallidas (`src/db/errors.ts`) conserva el `digest`, con un
test: sin él, los fallos de la base quedaban en el log sin código. En la consola del servidor, buscar
`"digest":"<código>"` (registro JSON en producción; ver `docs/06-operations/observability.md`) o `digest: '<código>'` en la
salida de Next, y usar la fecha del aviso para ubicar la ocurrencia. Los fallos ocurridos solo en el navegador no tienen código: quedan la página, la hora y el navegador.

## Configuración

`NEXT_PUBLIC_SUPPORT_EMAIL` (`.env.example`). Vacía o sin forma de dirección, no se ofrece correo ni se muestra ninguna
dirección. Se fija al construir. **Hoy no hay una casilla real:** `CONTACT_EMAIL` (`src/lib/site-links.ts`), que publican la
Ayuda y Privacidad, sigue siendo un marcador de posición; conviene crear ambas a la vez, antes de abrir al público.

## Pendiente

- Captura automática de errores: **en el servidor, hecha (ADR 0071)**. `onRequestError` registra cada fallo de página o de
  server action con su `digest` (`"digest":"<código>"` en el registro JSON) y lo cuenta en `app_server_errors_total`; un 500
  de la API trae `requestId` (docs/04-api/errors.md). Falta elegir un servicio de seguimiento de errores, si los logs y las
  alertas no alcanzan, y actualizar Privacidad al hacerlo (`docs/06-operations/observability.md`).
- Formulario dentro de la aplicación, solo si el correo no alcanza.
- `global-error.tsx` (fallos del layout raíz; el servidor ya los registra) y mostrar el `requestId` de un 500 de la API en
  los estados de error dentro de una página.
