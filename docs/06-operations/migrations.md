# Migraciones sobre una base con datos

El CI aplica las migraciones sobre una base **vacía**, donde casi nada puede fallar. Con datos aparecen otros problemas: una regla que las
filas existentes no cumplen, datos que cambian sin querer, una tabla bloqueada demasiado tiempo. Cómo se escriben y se numeran está en
`AGENTS.md` («Base de datos / migraciones») y en el ADR 0005.

## Simulacro

```powershell
pnpm run db:migration-drill
```

Copia la base principal, que solo se lee, le aplica las migraciones que le faltan y borra la copia al terminar. **Correrlo antes de aplicar
una migración nueva a la base real.** Tarda menos de un minuto. Usa el mismo código que `db:migrate` (`src/db/migrations.ts`).

| Qué comprueba | Resultado |
|---|---|
| Cada migración se aplica con las filas que ya existen | Falla, con el nombre de la migración y el motivo |
| Cuánto tarda y qué tablas que ya existían bloquea | Falla si pasa de 1 s con alguna bloqueada |
| Qué columnas previas cambiaron de contenido, y qué migraciones tocaron filas de esa tabla | Lo lista: comprobar que lo buscaba la migración |
| El esquema final es el de una base creada desde cero | Falla y muestra las diferencias |

Opciones: `-- --file <copia>` parte de una copia de `backups/` (cuanto más vieja, más migraciones prueba) y `-- --from <base>`, de otra base
del servidor. Sin nada pendiente sigue siendo útil: confirma que nadie cambió el esquema a mano.

## Al escribir una que toca filas

- **`updated_at`:** un `UPDATE` sobre una tabla con ese trigger marca las filas como recién editadas. Desactivarlo dentro de la migración, como
  hacen la 0111 y la 0114 (`ALTER TABLE … DISABLE TRIGGER`, y volver a activarlo). El simulacro lo señala con «!».
- **Tablas grandes:** `CREATE INDEX` y `ADD CONSTRAINT … CHECK` leen toda la tabla mientras la bloquean. Si el simulacro pasa de 1 s, separar
  la regla en dos archivos: `ADD CONSTRAINT … NOT VALID` y después `VALIDATE CONSTRAINT`, que no detiene las escrituras. `CREATE INDEX
  CONCURRENTLY` no puede ir aquí: cada migración corre en una transacción.

## Si la tabla está ocupada

`db:migrate` espera un bloqueo como máximo 10 s (`DATABASE_LOCK_TIMEOUT_MS`, el mismo valor que la aplicación). Sin límite, una consulta larga
dejaba esperando a la migración y, detrás de ella, a todo lo que usara esa tabla. Si se agota, falla con el código `55P03`: esa migración se
deshace entera y las anteriores quedan aplicadas. Volver a lanzarla cuando termine lo que ocupaba la tabla.

## Historial

### 2026-12-30

- Copias de tres bases de pruebas antiguas (102, 105 y 107 migraciones aplicadas; hasta 67.000 álbumes y 33.000 artistas) y la copia de la
  principal del 26 de diciembre: las 33 migraciones 0102–0134 se aplican sin errores. La más lenta tardó 0,6 s, con tres simulacros a la vez.
- El esquema final es siempre el de una base nueva, y el de la base real también.
- Los únicos datos que cambiaron son los que buscaban la 0107, 0111, 0125 y 0130, con una excepción: la 0107 marcó como recién editada cada
  tier list que amplió. Ya está aplicada y no se edita; producción empieza vacía, así que allí no afecta.
- Corregido: `db:migrate` no tenía límite de espera, y el cuerpo de las funciones quedaba con saltos de línea de Windows o de Unix según desde
  qué carpeta se aplicara (sin efecto en su resultado).
- Fallos plantados a propósito para probar el simulacro (una regla incumplida, nombres cambiados y un bloqueo largo): los detectó todos.
