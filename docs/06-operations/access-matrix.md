# Permisos de la API

Quién puede llamar a cada ruta y qué pasa cuando no puede. Hay tres piezas:

| Pieza | Qué hace | Cuándo corre |
|---|---|---|
| `scripts/smoke-lib/access-matrix.ts` | Clasifica cada `MÉTODO /ruta` en una de seis clases | — |
| `scripts/smoke-lib/access-matrix.test.ts` | Falla si una ruta no está clasificada, si su handler no usa la guarda de su clase o si le falta su caso | `pnpm test` |
| `scripts/smoke-test-access-matrix.ts` | Prueba las rutas con cuentas y sesiones reales contra Postgres | `smoke:ci`, job `integration` (bloquea) |

## Clases

| Clase | Significa | Qué se exige |
|---|---|---|
| `public` | Sin sesión, y no depende del dueño de nada | Que su handler no exija sesión |
| `audience` | Lectura sin sesión que filtra por audiencia | Lo privado de una persona no aparece para nadie más |
| `session` | Con sesión; toca solo lo propio, o actúa en nombre propio sobre contenido público | Sin sesión, rechazo; sus lecturas no traen lo privado de otra persona |
| `scoped` | Con sesión y una clave compartida (un artista, un año): cada persona tiene su fila | La llamada de otra persona no toca la fila de nadie más |
| `owned` | Con sesión, y nombra un recurso con dueño | A otra persona, 403 o 404 y ni una fila cambiada |
| `role` | Exige un permiso | Una cuenta normal, rechazo |

## Cómo comprueba el smoke test

1. El dueño crea lo suyo por la API, todo privado y con una palabra secreta en los textos.
2. Cada pedido se hace sin sesión (401) y como otra persona. Entre uno y otro se compara una **foto** de las filas del dueño y las que cuelgan
   de ellas; sale de las claves foráneas del esquema, así que una tabla nueva entra sola.
3. Las lecturas ajenas no pueden traer la palabra secreta ni los ids privados. Se prueban sin sesión, como otra persona y como un seguidor.
4. **Controles.** Al dueño, los mismos pedidos le funcionan y la foto cambia. Al hacer pública una lista o una tier list, los demás la pueden leer,
   guardar y usar. Sin esto, un pedido mal armado (400) o una foto ciega pasarían por un permiso bien puesto.

## Una ruta nueva

Agregarla a su clase. Si es `owned`, `scoped` o `audience`, sumar su caso al smoke test. Una ruta de `/api/me` con un id en la dirección nunca es
`session`.

## Límites

- En `session` y `role`, varias rutas validan el pedido antes que la sesión: sin un cuerpo válido responden 400. Ahí el smoke test acepta ese rechazo y
  la guarda la exige el test estático.
- Las páginas (Server Components) no pasan por aquí; leen con los mismos servicios que estas rutas.
- El perfil privado, los bloqueos y las solicitudes los cubre `smoke-test-profile-access.ts`.
