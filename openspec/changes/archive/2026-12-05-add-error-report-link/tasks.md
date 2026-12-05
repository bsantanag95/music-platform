## 1. Armado del aviso

- [x] 1.1 `src/lib/error-report.ts`: funciones puras que arman el texto y el `mailto:` a partir de código, ruta, fecha,
      navegador y etiquetas; recortan consulta y fragmento y limitan el largo del navegador
- [x] 1.2 `src/lib/site-links.ts`: `SUPPORT_EMAIL` desde `NEXT_PUBLIC_SUPPORT_EMAIL` (vacío o inválido = sin casilla) y
      variable documentada en `.env.example`
- [x] 1.3 Tests: ruta con `?token=` y `#`, sin código, codificación del `mailto:`, valores de casilla vacíos e inválidos

## 2. Pantalla de error

- [x] 2.1 `ErrorState` admite contenido adicional sin cambiar sus usos actuales
- [x] 2.2 `src/components/ui/RouteError.tsx`: código de referencia, datos desplegables, "Copiar los datos del fallo" con
      aviso de éxito o rechazo, y "Reportar el fallo" con la dirección visible solo si hay casilla
- [x] 2.3 Las cuatro pantallas `error.tsx` usan `RouteError` conservando su contenedor
- [x] 2.4 Textos en `messages/{es,en}/common.json` y `pnpm run i18n:client-messages`
- [x] 2.5 Tests del componente: con y sin código, con y sin casilla, copia correcta y rechazada, reintento y mensaje del
      error ausente
- [x] 2.6 Test que recorre `src/app` y falla si un `error.tsx` no usa `RouteError`

## 3. Textos y documentación

- [x] 3.1 Ayuda: describir la pantalla de error en `messages/{es,en}/info.json` y actualizar su fecha en
      `src/lib/info-pages.ts`
- [x] 3.2 Privacidad: fila del aviso por correo y punto en "Por definir" en `messages/{es,en}/legal.json`, con su fecha
- [x] 3.3 `docs/05-features/error-reporting.md` y su entrada en `docs/README.md` o el índice que corresponda; anotar en
      `scalability-infrastructure.md` que la captura automática sigue pendiente

## 4. Verificación

- [x] 4.1 Con un build de producción contra una BD inaccesible, comprobar que el código en pantalla es el mismo que
      aparece en la consola del servidor (el filtro de `src/db/errors.ts` lo ocultaba en los fallos de consulta;
      corregido, con test)
- [x] 4.2 Recorrido en el navegador, es y en, móvil y escritorio: sin casilla (copiar) y con una casilla de prueba
      (enlace de correo)
- [x] 4.3 Dos tests ajenos al cambio se pasaban de plazo con la suite completa bajo carga (`Header.test.tsx`: transformación
      en frío del diálogo diferido; `AlbumListPicker.test.tsx`: consulta por rol repetida en la primera prueba); corregida
      la causa en cada uno. Después cayó `catalog-links.enforcement.test.ts` (recorría todo `src` dentro del plazo de la
      prueba): el recorrido pasó a la recogida de la suite
- [x] 4.4 `pnpm run verify -- --full` sobre el árbol final
