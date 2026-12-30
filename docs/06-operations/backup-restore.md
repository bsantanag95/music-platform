# Operaciones de backup y restore

Documento operativo de respaldo de la base de datos local. Forma parte del checklist de
infraestructura (ítem **A.7**) resuelto con evidencia real de una restauración de prueba.

## Por qué existe (contexto — léelo antes de juzgar como sobre-ingeniería)

Este runbook se escribió **mientras la base sigue siendo puramente local y de desarrollo**, con
datos de prueba: el "costo de no tener backup" hoy no es catastrófico, es rehacer trabajo de
setup (cuentas de prueba, ratings/comments de prueba, re-ingesta de artistas desde MusicBrainz —
que además es gratis por caer en la categoría **Espejo reconstruible** de
`02-architecture/data-classification.md`). **No hay actividad real de usuario en juego todavía.**

Se montó de todos modos por tres razones, en orden de peso:

1. **La asimetría costo/impacto es correcta aunque el impacto hoy sea bajo.** Un script + una
   tarea agendada + una prueba de restore cuesta casi nada; evita la pérdida total de los datos
   propios (Clase A) el día que sí importen.
2. **La primera prueba de restore real es más fácil hacerla con calma ahora**, sobre datos de
   prueba, que el día que haya usuarios reales y sea la primera vez bajo presión.
3. **Deja la política comprobada**, no solo "confiamos en que la máquina local aguanta": se midió
   cuánto tarda restaurar y se confirmó que funciona.

### ⚠️ Trigger de criticidad — cuándo esto pasa de "buena práctica" a "crítico"

Este runbook pasa de ser *buena práctica de desarrollo* a *política crítica* el momento en que la
instancia **deje de ser puramente local/dev y empiece a tener actividad real de usuario**, es
decir:

- un **staging compartido** con datos con los que otra persona trabaja, o
- una **producción** con usuarios reales.

Ese es el punto donde la afirmación "el costo de no hacerlo es rehacer setup" deja de ser cierta y
se vuelve "pérdida irreversible de Clase A". **Cuando ocurra, este runbook debe re-leerse como
requisito de severidad alta** y en general la infraestructura debe migrar de local a un proveedor
gestionado (que suele traer PITR por defecto) — ver sección "Migración futura".

> Quien lea esto en seis meses debe entender que se armó con datos de prueba **a propósito**, para
> que la práctica esté lista antes de que el riesgo sea real. No es sobre-ingeniería: es
> anticipación de bajo costo.

## Arquitectura actual del entorno

- **Instancia:** PostgreSQL 18, local, levantada a mano (sin Docker), en `localhost:5433`.
  También existe PostgreSQL 17 en `5432` (otros proyectos; no es esta base).
- **BD principal:** `music_platform` → datos de Clase A (usuarios, ratings, comments, etc.) y
  catálogo Clase B.
- **Storage de imágenes:** bucket externo (objetos binarios: fotos de perfil, y en el futuro
  otras imágenes propias). **No está cubierto por este backup.** El backup cubre solo Postgres;
  restaurar la BD sin el storage deja las fotos de perfil rotas (la fila de `image` apunta a un
  `storage_key` que ya no existe). Prioridad de recuperación: las imágenes propias son Clase A
  (irreproducibles, ver `02-architecture/data-classification.md`), así que el storage debe
  tener su propia política de respaldo independiente.
- **BD scratch:** `music_platform_scratch` → usada por los smoke tests. Es **Efímera** en la
  clasificación de datos: se respalda por conveniencia, no por necesidad.
- **Conexión:** `DATABASE_URL` en `.env` (host/puerto/usuario/password). El nombre de BD objetivo
  del backup **no** depende del nombre en `DATABASE_URL` (que puede apuntar a la scratch para
  tests): se configura con `PRINCIPAL_DB_NAME` (default `music_platform`).

## Componentes

| Componente | Ruta | Qué hace |
|---|---|---|
| Script de backup | `scripts/backup-db.ts` | `pg_dump` (custom) de principal y scratch a `backups/` + retención. |
| Wrapper | `scripts/backup-db.cmd` | Fija el cwd y ejecuta el script vía `node` + `tsx` (evita el shim `.CMD` de pnpm que Task Scheduler no resuelve bien). |
| Simulacro de restauración | `scripts/restore-drill.ts` | `pnpm run db:restore-drill`: restaura una copia en una base nueva, la compara y la borra. |
| Tarea agendada | `music-platform-db-backup` | Ejecuta el wrapper a diario, 03:30, con la ventana oculta; si el equipo estaba apagado, al volver a encenderlo. |
| Salida | `backups/<db>.<timestamp>.dump` | Dumps custom-format. `backups/` está en `.gitignore`. |
| Log | `backups/backup.log` | Salida de cada corrida. |
| Comando manual | `pnpm run db:backup` | Equivalente a ejecutar el backup a mano. |

> **Sensibilidad de los dumps.** `backups/` contiene datos reales y sensibles: hashes Argon2id de
> contraseñas y tokens de sesión opacos (hasheados pero material sensible). Hoy es aceptable
> porque `backups/` es local y está en `.gitignore`. **Advertencia futura:** si estos dumps se
> sincronizan a un destino remoto (backup externo, bucket, etc.), eso deja de ser trivial y
> requiere cifrado en tránsito y en reposo — evaluar antes de mover los dumps fuera de la máquina.

## Tarea agendada

`music-platform-db-backup`, en el Programador de tareas de Windows, con la cuenta de la sesión (solo corre con la sesión iniciada).

- **Acción:** `powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -Command "& '<repo>\scripts\backup-db.cmd'; exit $LASTEXITCODE"`. El
  `exit` importa: conserva el código de error en «Último resultado». `conhost --headless` también oculta la ventana, pero devuelve siempre 0.
- **Ajustes:** recupera la corrida perdida (`StartWhenAvailable`) y corre también con batería.

Ver cómo terminó la última corrida (`LastTaskResult` 0 = bien):

```powershell
Get-ScheduledTaskInfo -TaskName music-platform-db-backup
```

## Hacer un backup manual

```bash
pnpm run db:backup
# o directamente:
npx tsx --env-file=.env scripts/backup-db.ts
```

Produce:

```
backups/music_platform.2026-08-31T21-12-50.dump   (principal, Clase A + B)
backups/music_platform_scratch.2026-08-31T21-12-50.dump   (scratch, Efímera)
```

**Copias interrumpidas:** cada copia se escribe como `.partial` y recibe su nombre `.dump` solo después de leerla entera con
`pg_restore`. Si algo la corta, no queda un archivo que parezca bueno, y los restos se borran en la siguiente corrida sin ocupar un lugar
de la retención. `pg_restore --list` no alcanza para comprobar una copia: el índice va al principio y se lee bien aunque falte el final.

**Retención:** se conservan los últimos `BACKUP_RETENTION` dumps por BD (default **7**); los más
viejos se eliminan automáticamente al correr el script. Si querés más historia, subí la variable
(no recomendado sin necesidad).

**Variables de entorno relevantes:** `DATABASE_URL` (conexión), `PRINCIPAL_DB_NAME` (default
`music_platform`), `PG_BIN_DIR` (autodetección si falta), `BACKUP_RETENTION` (7),
`BACKUP_DIR` (default `<repo>/backups`).

## Punto de restauración (PITR) — aclaración de alcance

Esto es **backup nocturno con retención de 7 días, no PITR**. El PITR (recovery al minuto exacto)
requiere WAL archiving activo (`wal_level=replica`, `archive_command`, `pg_basebackup`), que **no
está configurado**. La ventana de pérdida posible es de hasta ~1 día de cambios.

Se difiere el PITR por el criterio "deferred by default" del proyecto y porque, a la escala y
etapa actual (dev local, datos de prueba), perder hasta un día no es aceptable pero tampoco
tiene costo de oportunidad relevante. **Migración recomendada:** cuando el trigger de criticidad se
dispare (staging compartido o producción), migrar a un proveedor gestionado que traiga PITR y
backups automáticos por defecto, o activar WAL archiving local si se mantiene on-premise.

## Simulacro de restauración

```bash
pnpm run db:restore-drill              # la copia diaria más reciente
pnpm run db:restore-drill --exact      # copia nueva: todo debe ser idéntico al original
pnpm run db:restore-drill --file <ruta>
pnpm run db:restore-drill --keep       # no borra la base restaurada, para arrancar la app sobre ella
```

Restaura en una base propia (`music_platform_restore_test_<fecha>`), compara y la borra. La original solo se lee.

- **Qué compara:** la definición de cada tabla, restricción, índice, trigger, función, vista y extensión, y por tabla la cantidad de filas
  y un resumen de su contenido.
- **`--exact`** toma la copia y el resumen sobre el mismo instante de la base (`pg_export_snapshot`), así que cualquier diferencia es un
  fallo aunque la app esté escribiendo.
- **Con la copia diaria** la base siguió cambiando: las diferencias se muestran y hay que poder explicarlas (una migración posterior, datos
  nuevos). Falla si alguna copia está dañada o si la buena más reciente tiene más de 26 horas.
- **Paréntesis:** Postgres reescribe `(a AND b) AND c` como `a AND b AND c` al restaurar un `CHECK`. Es la misma regla y se trata como igual
  (`scripts/lib/sql-expression.ts`); cualquier otro cambio cuenta.

**Arrancar la app sobre la copia:** con `--keep`, `pnpm run build` y `next start` con `DATABASE_URL` hacia la base restaurada y los tres
`*_USER_AGENT` vacíos, para que no salga a internet. Un álbum que nunca se cargó dará error por eso, no por la copia. Al terminar, borrar la
base con el `DROP DATABASE` que imprime el simulacro.

Correrlo tras un cambio grande de esquema y antes de depender de las copias para algo.

## Restaurar (procedimiento probado)

> El flujo aquí es el que se validó el **2026-08-31** y quedó registrado más abajo.

### Restaurar a una BD temporal (prueba / inspección)

```bash
# 1. Crear la BD destino temporal
psql -h localhost -p 5433 -U postgres -d postgres \
  -c "DROP DATABASE IF EXISTS music_platform_restore_test;" \
  -c "CREATE DATABASE music_platform_restore_test;"

# 2. Restaurar el dump custom más reciente de la principal
pg_restore -h localhost -p 5433 -U postgres -d music_platform_restore_test \
  --no-owner --no-privileges backups/music_platform.<timestamp>.dump

# 3. Sanity check: los conteos deben coincidir con la BD viva
psql -h localhost -p 5433 -U postgres -d music_platform_restore_test \
  -c "SELECT 'artist' t, count(*) c FROM artist
      UNION ALL SELECT 'app_user', count(*) FROM app_user
      UNION ALL SELECT 'rating', count(*) FROM rating
      UNION ALL SELECT 'release_group', count(*) FROM release_group;"

# 4. Al terminar, dropear la temporal
psql -h localhost -p 5433 -U postgres -d postgres \
  -c "DROP DATABASE IF EXISTS music_platform_restore_test;"
```

### Restaurar a la BD principal (recuperación real)

Usar el mismo procedimiento pero con `CREATE DATABASE ... ` sobre la BD a recuperar
(`music_platform`), **asegurándose de que la app esté detenida** y de borrar la BD dañada antes
(no se puede restaurar sobre una BD con conexiones activas). Alternativa más segura: restaurar a
una temporal, validar, y luego `ALTER DATABASE ... RENAME` / desmontar la vieja.

## Registro de las pruebas de restore (evidencia de A.7)

### 2026-12-30

| Comprobación | Resultado |
|---|---|
| Copia nueva (`--exact`), 8,8 MB | ✅ 1.990 de 1.990 objetos del esquema y 116 de 116 tablas idénticos |
| Tiempo de recuperación | 5 a 12 s para crear la base y restaurar |
| Copia diaria del 30-12 | ✅ Restaura. Las únicas diferencias son las de la migración 0134, aplicada después |
| App sobre la base restaurada | ✅ Readiness, Inicio, Listas, Explorar, Actividad, Torneos, búsqueda, artista, canción, perfil y 6 álbumes |
| Las 7 copias diarias guardadas | ❌ **2 dañadas**: la del 28-12 (0 bytes) y la del 29-12 (peso normal, cortada al final) |

**Causa de las dañadas:** la corrida se cortó a medias y el archivo quedó con nombre de copia buena. `backup.log` tiene 23 interrupciones
(`^C`) desde noviembre: la tarea abría una ventana de consola en la sesión, y un Ctrl+C o cerrarla la detenía. Es la causa probable, no
comprobada: si vuelve a aparecer `^C` en el registro, es otra. El script ya no deja copias dañadas y la tarea se cambió ese mismo día (ver
«Tarea agendada»).

### 2026-08-31

| Campo | Valor |
|---|---|
| Fecha | 2026-08-31 |
| Dump usado | `backups/music_platform.2026-08-31T21-12-50.dump` |
| Restaurado a | `music_platform_restore_test` (temporal, dropeada después) |
| Duración del restore | **~782 ms** |
| Resultado | ✅ Éxito — conteos idénticos al vivo |
| Sanity: artist | 427 |
| Sanity: release_group | 2184 |
| Sanity: app_user | 1 |
| Sanity: rating | 1 |
| Triggers restaurados | 5 (no internos) |
| Migraciones registradas | 12 |

**Conclusión:** la restauración funciona y es rápida. La política queda *probada*, no solo
configurada.

> Cuando cambie sustancialmente el volumen o el esquema (migraciones nuevas, datos reales),
> repetir esta prueba y actualizar este registro.

## Migración futura

En cuanto se dispare el trigger de criticidad (staging compartido o producción), se recomienda
migrar a un proveedor gestionado (RDS, Cloud SQL, Neon, Supabase, Railway…). En ese escenario:

- Los backups automáticos y PITR suelen venir por defecto: el trabajo pasa de "configurarlos" a
  "confirmar la política y probarla" (mismo criterio que A.7).
- Este runbook se adapta a las herramientas/procedimientos del proveedor y el enfoque pasa de
  operativo local a confirmación de políticas.
- La clasificación de `data-classification.md` (Clase A irrecuperable vs Clase B reconstruible)
  sigue guiando la prioridad de recuperación en cualquier entorno.
