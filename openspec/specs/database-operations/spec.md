# database-operations Specification

## Purpose
Operación de la base de datos desde la aplicación: límites de tiempo por sentencia y de espera de bloqueos en las
conexiones del pool, y la forma documentada de encontrar las consultas lentas (registro del servidor,
`pg_stat_statements` y `pnpm run db:slow-queries`).

## Requirements
### Requirement: Límite de tiempo por sentencia y de espera de bloqueos

Las conexiones de la aplicación a Postgres SHALL fijar un límite de tiempo por sentencia (`statement_timeout`) y un límite
de espera de bloqueos (`lock_timeout`) al abrirse. Sus valores SHALL leerse de `DATABASE_STATEMENT_TIMEOUT_MS` y
`DATABASE_LOCK_TIMEOUT_MS` (enteros positivos, en milisegundos) y, si faltan, SHALL usar 30 000 ms y 10 000 ms. Un valor que
no sea un entero positivo SHALL impedir el arranque con un error que nombre la variable. Una sentencia que supere su límite
SHALL abortarse en Postgres y devolver la conexión al pool.

#### Scenario: Sentencia descontrolada

- **WHEN** una consulta de la aplicación tarda más que el límite de sentencia
- **THEN** Postgres la cancela con un error y la conexión vuelve al pool en lugar de quedar ocupada

#### Scenario: Valores por defecto

- **WHEN** la aplicación arranca sin `DATABASE_STATEMENT_TIMEOUT_MS` ni `DATABASE_LOCK_TIMEOUT_MS`
- **THEN** sus conexiones usan 30 000 ms por sentencia y 10 000 ms de espera de bloqueos

#### Scenario: Valor inválido

- **WHEN** `DATABASE_STATEMENT_TIMEOUT_MS` vale `abc`, `0` o `-5`
- **THEN** la aplicación no arranca y el error nombra la variable

### Requirement: Consultas lentas localizables

El proyecto SHALL documentar en `docs/06-operations/` cómo activar en el servidor de Postgres el registro de sentencias
lentas y la extensión `pg_stat_statements`, y SHALL ofrecer un script que liste las sentencias más costosas (tiempo total,
llamadas y tiempo medio) desde `pg_stat_statements`. Si la extensión no está instalada en la base, el script SHALL terminar
con un mensaje que explique cómo instalarla, sin modificar la base.

#### Scenario: Listar las consultas más costosas

- **WHEN** alguien corre el script contra una base que tiene `pg_stat_statements`
- **THEN** ve las sentencias ordenadas por tiempo total, con su número de llamadas y su tiempo medio

#### Scenario: Extensión ausente

- **WHEN** alguien corre el script contra una base sin `pg_stat_statements`
- **THEN** el script termina con un mensaje que explica cómo activarla y no cambia nada en la base

