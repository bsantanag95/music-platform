## Context

El cargador (`scripts/mb-index/run.ts`) lee el volcado, copia 14 tablas crudas, arma el índice en `mb_index_next` y lo cambia de una vez, todo en la misma base.
Las tablas crudas ocupan 3,9 GB solo durante la carga. El plan de producción (`docs/06-operations/deployment.md`) usa Railway y Neon, y no hay nada configurado.

## Goals / Non-Goals

**Goals:** recarga semanal sin intervención; que un volcado malo nunca llegue a producción; saber si el índice envejece; costo acotado y conocido.

**Non-Goals:** configurar producción; actualizaciones más frecuentes que la semanal.

## Decisions

### D1. Armar fuera y enviar lo terminado

El trabajo corre en GitHub Actions con un Postgres temporal, y envía a producción solo las tres tablas (692 MB comprimidas).

| Opción | Por qué no |
| --- | --- |
| Cargar el volcado directamente en Neon | 3,9 GB de tablas crudas en su disco y horas de cómputo despierto mientras baja el archivo |
| Cron de Railway | Funciona, pero se paga y necesita un Postgres temporal al lado. **Queda como plan B** si GitHub no sirve (D6) |
| Seguir a mano | Depende de una persona y de su conexión |

### D2. La descarga no se guarda

El ejecutor garantiza 14 GB de disco: el archivo (7,9 GB) y la base no caben a la vez. Se lee de la red, se calcula la suma y se descomprime en el mismo paso.

- Si se corta, se reanuda donde iba (`Range`), con un número acotado de intentos.
- La suma cubre el archivo **entero**: aunque las tablas útiles acaben antes, se sigue leyendo sin descomprimir hasta el final.
- El volcado se elige con `LATEST`, y su carpeta se fija al empezar. MetaBrainz solo conserva las dos últimas: si desaparece a mitad, la carga falla y se repite.
- Si `LATEST` ya es el que está en servicio, termina bien sin hacer nada.

### D3. Tres comprobaciones antes de publicar

1. La suma SHA-256 publicada.
2. Filas: las reglas de hoy (ninguna tabla vacía, no perder más del 5 %), comparadas con el índice **de producción**.
3. **Aciertos**, con las listas ya escritas: al menos 47 de 50 artistas y 26 de 29 discos. Hoy son 50 y 28. El margen es para que un cambio puntual en MusicBrainz no
   detenga la recarga; una regla de orden rota baja mucho más.

### D4. Publicar en otra base

`scripts/mb-index/reload.ts` arma en `MB_INDEX_DATABASE_URL` y publica en `MB_INDEX_PUBLISH_URL` (una variable y no una opción: una clave en la línea de comandos queda a la vista). En la de destino:

- Se toma el candado de siempre, se copian las tablas a `mb_index_next`, se crean los índices, se analiza y se cambia el esquema en una transacción.
- `build.sql` se divide en dos: armar tablas y crear índices. El segundo corre en las dos bases, así que no hay dos definiciones.
- La guarda actual (el nombre lleva `mbindex` y no es la base principal) se aplica a las dos direcciones.
- Durante la recarga conviven dos copias, unos 6,4 GB.
- `run.ts` sigue como hoy: una sola base, para el equipo de desarrollo.

### D5. Permisos

El repositorio es público, así que el flujo es estricto:

- Solo se lanza por horario o a mano, nunca desde un pull request, y con permisos de solo lectura sobre el repositorio.
- La dirección de destino es un secreto de un entorno de GitHub limitado a `main`.
- Esa cuenta de Postgres es dueña **solo** de la base del índice: no puede leer la de las personas. La app usa otra, de solo lectura.
- El horario no hace nada hasta que exista la variable `MB_INDEX_RELOAD=on`. A mano, el modo por defecto es el de prueba.

### D6. Lo que puede impedir usar GitHub

El límite es de 6 h por trabajo. Con 0,4 MB/s la descarga sola no cabría; hacen falta unos 0,5 MB/s, más el armado. **La primera corrida de prueba lo decide**: mide velocidad, disco y
tiempo. Si no cabe, el mismo comando se lleva a un cron de Railway, que no tiene ese límite, y se anota su costo.

GitHub desactiva los horarios de un repositorio público tras 60 días sin actividad. No se evita con trucos: lo detecta la alerta de antigüedad.

### D7. Antigüedad y alertas

- `mb_index_dump_timestamp_seconds`: la fecha del volcado en servicio. Se lee de `mb_index.meta` **aprovechando una búsqueda**, como mucho una vez por hora. Leerla en
  cada consulta de métricas mantendría Neon despierto y costaría dinero.
- `MbIndexStale` (aviso normal): más de 16 días, es decir, dos recargas perdidas.
- `MbIndexNotAnswering` (aviso normal): más del 10 % de las búsquedas que intentaron usar el índice acaban en MusicBrainz por tiempo, error o pausa.
- El fallo del flujo avisa además por el correo normal de GitHub.
- La búsqueda no cambia con la edad: un índice viejo sigue acertando con casi todo, y el enlace a MusicBrainz cubre lo reciente.

### D8. Misma instancia de Neon que la app, en otra base

| Opción | Ventaja | Contra |
| --- | --- | --- |
| **Otra base en el mismo proyecto** | Sin cómputo extra mientras quepa en la memoria | Comparte memoria con los datos de las personas y suma historial |
| Proyecto propio de Neon | Aislado, sin historial | Cobra su propio cómputo (hasta 19 USD con 0,25 CU siempre encendido) y despierta con la memoria vacía |
| Postgres en Railway | Sin historial | Se paga la memoria (10 USD por GB) y el volumen del plan Hobby, 5 GB, no admite las dos copias |

Se empieza por la primera. Pasar a la segunda es cambiar una dirección. Tras publicar se precargan los índices de lo notorio con `pg_prewarm`, si está disponible.

**Criterio para dejarlo activo:** la primera semana, menos del 5 % de las búsquedas perdidas por tiempo y sin que Neon pase de 0,5 CU de media. Si no, se quita la variable.

## Risks / Trade-offs

- **[El rendimiento en Neon es una estimación]** → No hay cuenta donde medir. El respaldo de MusicBrainz y el criterio de D8 limitan el daño.
- **[MusicBrainz cambia el formato de una tabla]** → `COPY` falla, no se publica y avisa. Hay que ajustar `raw.sql` a mano.
- **[El disco del ejecutor no alcanza]** → Se mide en la corrida de prueba. Hay margen: borrar cada tabla cruda en cuanto deja de usarse.
- **[Un secreto con escritura en GitHub]** → Solo alcanza una base que se puede rehacer (D5).

## Migration Plan

1. Fusionar: no cambia nada en la app ni se programa nada.
2. Lanzar a mano la corrida de prueba en GitHub y anotar velocidad, disco y tiempo.
3. Con producción creada: base y cuentas, secreto, primera publicación, `MB_INDEX_DATABASE_URL` en la web y `MB_INDEX_RELOAD=on`.
4. **Volver atrás:** quitar `MB_INDEX_DATABASE_URL`. La búsqueda vuelve a MusicBrainz sin desplegar código.

## Open Questions

- Si la velocidad de descarga en GitHub alcanza (paso 2).
- Cuánta memoria pide el índice en Neon con uso real (paso 3).
