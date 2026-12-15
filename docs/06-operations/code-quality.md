# Calidad del código

Auditoría del 2026-12-15, la última de la serie (base de datos, caché, seguridad, escalabilidad, frontend y observabilidad tienen su
propio documento). Regla con la que se hizo: **se cambia lo que tiene un fallo demostrable o es código que nadie usa; una métrica alta
no es por sí sola motivo para refactorizar.**

## Mediciones

| Qué | Resultado | Herramienta |
|---|---|---|
| Duplicación | 0,35 % de las líneas (30 clones de 15 líneas o más) | `jscpd` |
| `any` en código de producción | 0 (`strict` y `noUncheckedIndexedAccess` activos) | `no-explicit-any` |
| Promesas sin `await` ni `catch` | 0 en producción | `no-floating-promises` |
| `switch` sin todos los casos | 0 | `switch-exhaustiveness-check` |
| Timers, listeners y observadores sin limpieza | 0 | revisión de cada uno |
| Cachés en memoria sin tope | 0 en el servidor | revisión de cada una |
| Vulnerabilidades en dependencias de producción | 0 | `pnpm audit --prod` |
| Vulnerabilidades en dependencias de desarrollo | 37 avisos (12 altos), todos transitivos de `jsdom`, `vite` y ESLint | `pnpm audit` |
| Funciones con complejidad ciclomática > 25 | 61 | regla `complexity` |

## Qué se corrigió

- **Una base caída respondía «no existe».** Las páginas de perfil y sus secciones, las de lista y las de colecciones de Explorar
  hacían `catch { notFound() }`: cualquier fallo salía como 404, sin registro y con el riesgo de que un buscador retirara la página.
  Ahora solo un rechazo del servicio es un 404 (`rethrowUnexpected`, con regla de ESLint).
- **Salidas sin timeout:** canje del código de Google, envío con Resend, `HEAD` a Cover Art Archive (bloquea el render del álbum) y el
  cliente S3. Un proveedor colgado retenía la petición hasta 5 minutos, o sin fin en S3.
- **Errores que se perdían:** fallo del inicio de sesión con Google, búsqueda que cae en su estado de error, y foto de perfil que no se
  pudo borrar del almacenamiento (también al eliminar la cuenta: el archivo quedaba huérfano sin que nadie lo supiera).
- **Validación de participantes de un cuadro:** hasta 64 consultas en serie → una. Un fallo de la base salía como «algún participante
  no existe».
- **Código sin ninguna referencia:** tres componentes y una docena de funciones y constantes.

## Qué se dejó a propósito

- **Funciones y componentes largos** (`CollectionShelf`, `ScopedSearchField`, `searchSongs`…): su complejidad viene de estados y
  reglas de interfaz ya cubiertos por tests. Partirlos sin cambiar nada más es riesgo sin beneficio; se hace al tocarlos por otra razón.
- **`Repository Pattern`, inyección de dependencias, capas extra:** la capa de servicios sobre drizzle ya separa rutas, reglas y
  datos. Una capa más no resolvería ningún problema actual.
- **`React.memo` / `useMemo` adicionales y virtualización:** las listas paginan. Solo con una medición que lo pida.
- **Claves por índice** en 52 sitios: listas que no se reordenan o campos controlados.
- **`await` en bucle** en ingesta, transacciones y colas: el orden y el ritmo son el objetivo (ADR 0063 y 0065).
- **Código que solo usan los tests** (`albumsFromMbReleases`, `matchPoints`…) y `services/auth/roles.ts` (conceder roles, ADR 0012,
  sin interfaz todavía).
- **Avisos de dependencias de desarrollo:** no llegan a producción; los actualiza Dependabot.
- **Prettier, Husky, SonarQube:** ESLint, el hook `Stop`, `pnpm run verify` y el CI ya cubren esa función.

## Repetir las mediciones

Sin instalar nada en el proyecto:

```bash
pnpm dlx knip            # sin configuración marca scripts, E2E y maquetas como no usados: revisar solo lo de src/
pnpm dlx jscpd@4 src --ignore "**/*.test.*" --min-lines 15 --min-tokens 120
pnpm audit --prod
```

Antes de borrar algo que `knip` marca, buscar el nombre en `src`, `scripts` y `docs`: puede ser una capacidad sin interfaz.
