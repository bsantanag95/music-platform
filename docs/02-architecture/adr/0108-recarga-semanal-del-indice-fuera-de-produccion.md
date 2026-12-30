# ADR 0108 — El índice de MusicBrainz se arma fuera de producción y se publica terminado

## Estado

Aceptado (2026-12-30), fase 3 de 3. Continúa los ADR 0105 y 0106. Apagado hasta que exista producción. Mediciones en `docs/03-data/musicbrainz-local-index.md`.

## Contexto

El índice se cargaba a mano. El volcado pesa 7,9 GB y sus tablas crudas ocupan otros 3,9 GB, pero lo terminado viaja en 692 MB. En la base de producción (Neon) se
paga el cómputo, el almacenamiento y el historial de cambios. El repositorio es público.

## Decisión

- **Un trabajo semanal de GitHub Actions** (`.github/workflows/mb-index.yml` → `scripts/mb-index/reload.ts`) arma el índice en un Postgres temporal y envía a
  producción solo las tres tablas terminadas. Allí se crean los índices y se cambia de una vez, con las reglas del ADR 0105.
- **El volcado no se guarda:** se descomprime según llega, se reanuda si se corta y su suma se comprueba sobre el archivo entero antes de armar nada.
- **Se publica solo si acierta:** al menos 47 de 50 artistas y 26 de 29 discos, además de no perder más del 5 % de las filas de producción.
- **Permisos mínimos:** nunca se dispara desde un push o un pull request. El secreto vive en un entorno limitado a `main`, solo lo ve el paso que publica, y su cuenta de Postgres es dueña
  de la base del índice y de nada más.
- **Antigüedad vigilada sin despertar la base:** `mb_index_dump_timestamp_seconds` se lee al aprovechar una búsqueda, como mucho cada hora. Dos alertas: más de 16
  días, y más del 10 % de búsquedas sin respuesta del índice. Un índice viejo sigue respondiendo.
- **Misma instancia de Neon que la app, en otra base.** Si no cabe en la memoria, se mueve o se apaga cambiando una variable.

## Alternativas descartadas

- **Cargar el volcado directamente en Neon:** varios GB de tablas crudas y horas de cómputo despierto.
- **Cron de Railway:** se paga y necesita un Postgres al lado. Es el plan B si GitHub no termina en las 6 h que permite por trabajo.
- **Replicación horaria de MusicBrainz:** no permite uso comercial.
- **Proyecto propio de Neon o Postgres en Railway:** más caros de entrada; quedan como salida si la memoria compartida no alcanza.

## Consecuencias

- Un disco nuevo tarda hasta una semana en estar en el índice; «Buscar también en MusicBrainz» cubre ese hueco.
- Si MusicBrainz cambia una tabla, la recarga falla y hay que ajustar `raw.sql` a mano. Mientras, responde el índice anterior.
- En Windows hay que ensayar con Node 22, la versión del proyecto. Con Node 24 y 25, escribir y leer a la vez de un proceso hijo bloquea Node para siempre (reproducido con
  `cat`, sin código nuestro); el comando se niega a arrancar.
- GitHub apaga los horarios de un repositorio público tras 60 días sin cambios: lo descubre la alerta de antigüedad.
- El rendimiento en Neon está sin medir. Activarlo es un paso aparte del primer despliegue, con criterio para dejarlo o quitarlo (`deployment.md`).
