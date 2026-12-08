## Why

Cuando una página falla, la aplicación solo muestra "Algo salió mal" y un botón de reintento: la persona no tiene cómo
avisar y quien opera el servicio no se entera ni puede relacionar un aviso con lo que quedó en el log del servidor. Next.js
ya entrega a la pantalla de error un identificador (`digest`) que hoy se descarta. La Ayuda dice "Si es un error técnico,
escríbenos", pero la pantalla de error no ofrece ni el camino ni los datos que harían útil ese mensaje.

Es la fase 1 del reporte de fallos técnicos, separada a propósito de los reportes de datos del catálogo: otro destinatario
(quien opera el servicio, no quien cura el catálogo) y otra información.

## Goals

- Que la pantalla de error muestre un código de referencia cuando exista, el mismo que queda en el log del servidor.
- Que desde esa pantalla se pueda preparar un aviso con los datos útiles (código, página, fecha y navegador) sin tener que
  describirlos a mano.
- Que la persona vea y controle todo lo que envía: el aviso sale desde su propio correo.
- Que nunca se ofrezca escribir a una casilla que no existe.
- Que las cuatro pantallas de error se comporten igual y una nueva no pueda quedarse atrás sin que falle un test.

## Non-Goals

- Captura automática de errores ni proveedor externo de monitoreo (fase 2).
- Formulario dentro de la aplicación, cola de fallos, tablas o migraciones (fase 3).
- Códigos de referencia en las respuestas de error de la API y en los estados de error dentro de una página (búsqueda,
  usuarios): conservan su reintento actual.
- Fallos del layout raíz (`global-error.tsx`).
- Elegir o crear la casilla de soporte y reemplazar los demás marcadores de posición de `src/lib/site-links.ts`.
- Reportes de datos del catálogo y moderación: no cambian.

## What Changes

- Las cuatro pantallas de error de ruta (general, álbum, artista y canción) pasan a usar una sola pantalla compartida que
  conserva el título, la explicación y "Reintentar".
- Si el error trae identificador, la pantalla muestra el código de referencia. Los errores ocurridos solo en el navegador
  no lo traen y no se inventa uno.
- La pantalla permite ver los datos del aviso y copiarlos; el texto queda seleccionable por si el navegador no permite
  copiar.
- Si hay una casilla de soporte configurada (variable de entorno pública nueva, vacía por defecto), aparece además
  "Reportar el fallo": abre un correo con destinatario, asunto y cuerpo ya escritos. Sin ella no se muestra ninguna
  dirección, y menos la de marcador de posición.
- El aviso contiene solo: código (si existe), ruta de la página sin parámetros ni fragmento, fecha y hora, y navegador.
  Nunca el mensaje ni la traza del error, ni datos de la cuenta. La aplicación no envía ni guarda nada.
- La Ayuda explica qué hacer ante un fallo y qué datos van en el aviso; Privacidad agrega el aviso por correo a los datos
  tratados y deja su plazo de conservación en "Por definir" (ambos idiomas, con la fecha de cada página).

## Capabilities

### New Capabilities

- `error-reporting`: qué muestra la pantalla de error de una ruta, qué datos lleva el aviso de un fallo, cómo se entrega
  (correo o copia) y qué no se incluye nunca.

### Modified Capabilities

Ninguna: no cambian requisitos de las capacidades existentes. La actualización de la Ayuda ya la exige `info-pages`
("Mantenimiento de los textos junto con el código").

## Impact

- Código: `src/app/[locale]/error.tsx` y los `error.tsx` de álbum, artista y canción; un componente compartido nuevo junto
  a `src/components/ui/ErrorState.tsx` (que sigue sirviendo a los estados de error de la búsqueda); funciones puras nuevas
  en `src/lib` para armar el texto y el enlace de correo.
- Textos: `messages/{es,en}/common.json`, `src/i18n/client-messages.json` regenerado, `messages/{es,en}/info.json` y
  `legal.json` con sus fechas en `src/lib/info-pages.ts`.
- Configuración: `NEXT_PUBLIC_SUPPORT_EMAIL` en `.env.example`, leída al construir. Sin ella solo se puede copiar.
- Log del servidor: `src/db/errors.ts` conserva el `digest` al imprimir un fallo de consulta (sin él, el código de
  pantalla no aparecía en el log).
- Documentación: `docs/05-features/` (documento nuevo y su entrada en el índice).
- Sin dependencias nuevas, sin cambios de base de datos y sin cambios en la API.
