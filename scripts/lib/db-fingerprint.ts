// Huella de una base para comparar el original con lo restaurado (scripts/restore-drill.ts): la definición de cada objeto del esquema y,
// por tabla, cuántas filas hay y un resumen de su contenido.

import type { Sql } from "postgres";
import { flattenConditions } from "./sql-expression";

/** Clave: objeto (`índice rating_pkey`). Valor: su definición, o el resumen de su contenido. */
export type Fingerprint = Map<string, string>;

// Lo que crean las extensiones queda fuera: se compara la extensión y su versión.
const notFromExtension = (oid: string) => `not exists (select 1 from pg_depend d where d.objid = ${oid} and d.deptype = 'e')`;

const SCHEMA_QUERIES = [
  `select 'extensión ' || extname as key, extversion as value from pg_extension`,
  `select 'tabla ' || c.relname as key, string_agg(concat_ws(' ', a.attname, format_type(a.atttypid, a.atttypmod), case when a.attnotnull then 'not null' end,
      nullif(a.attgenerated::text, ''), nullif(a.attidentity::text, ''), pg_get_expr(ad.adbin, ad.adrelid)), ', ' order by a.attnum) as value
    from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped left join pg_attrdef ad on ad.adrelid = c.oid and ad.adnum = a.attnum
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') group by c.relname`,
  `select 'restricción ' || conrelid::regclass || '.' || conname as key, pg_get_constraintdef(oid) || case when convalidated then '' else ' SIN VALIDAR' end as value
    from pg_constraint where connamespace = 'public'::regnamespace and conrelid <> 0`,
  `select 'índice ' || indexrelid::regclass as key, pg_get_indexdef(indexrelid) || case when indisvalid then '' else ' INVÁLIDO' end as value
    from pg_index join pg_class c on c.oid = indrelid where c.relnamespace = 'public'::regnamespace`,
  `select 'trigger ' || tgrelid::regclass || '.' || tgname as key, pg_get_triggerdef(oid) || ' ' || tgenabled::text as value from pg_trigger where not tgisinternal`,
  `select 'función ' || p.oid::regprocedure as key, pg_get_functiondef(p.oid) as value from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind in ('f', 'p') and ${notFromExtension("p.oid")}`,
  `select 'vista ' || c.relname as key, pg_get_viewdef(c.oid) as value from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('v', 'm')`,
  `select 'enum ' || t.typname as key, string_agg(e.enumlabel, ', ' order by e.enumsortorder) as value from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typnamespace = 'public'::regnamespace group by t.typname`,
  `select 'secuencia ' || sequencename as key, coalesce(last_value::text, 'sin usar') as value from pg_sequences where schemaname = 'public'`,
];

export async function schemaFingerprint(sql: Sql): Promise<Fingerprint> {
  const result: Fingerprint = new Map();
  for (const query of SCHEMA_QUERIES) {
    for (const row of await sql.unsafe<{ key: string; value: string }[]>(query)) result.set(row.key, row.key.startsWith("restricción ") ? flattenConditions(row.value) : row.value);
  }
  return result;
}

/** El resumen no depende del orden de las filas. La zona horaria se fija porque cambia cómo se escribe una fecha. */
export async function dataFingerprint(sql: Sql): Promise<Fingerprint> {
  await sql.unsafe("set time zone 'UTC'");
  const tables = await sql<{ name: string }[]>`
    select c.relname as name from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1`;
  const result: Fingerprint = new Map();
  for (const { name } of tables) {
    const [row] = await sql<{ rows: string; digest: string }[]>`
      select count(*)::text as rows, coalesce(sum(hashtextextended(t::text, 0)::numeric), 0)::text as digest from ${sql(name)} t`;
    if (!row) throw new Error(`La tabla ${name} no devolvió su resumen`);
    result.set(name, `${row.rows} filas, contenido ${row.digest}`);
  }
  return result;
}

/** Un resumen por columna, atado a la clave de cada fila: sirve para comparar una tabla que ganó o perdió columnas. */
export async function columnFingerprint(sql: Sql): Promise<Fingerprint> {
  await sql.unsafe("set time zone 'UTC'");
  const tables = await sql<{ name: string; columns: string[]; key: string[] | null }[]>`
    select c.relname as name,
      (select array_agg(a.attname::text order by a.attnum) from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as columns,
      (select array_agg(a.attname::text order by a.attnum) from pg_index i join pg_attribute a on a.attrelid = c.oid and a.attnum = any (i.indkey)
        where i.indrelid = c.oid and i.indisprimary) as key
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1`;
  const identifier = (name: string) => `"${name.replaceAll('"', '""')}"`;
  const result: Fingerprint = new Map();
  for (const { name, columns, key } of tables) {
    const rowKey = key ? `row(${key.map(identifier).join(", ")})::text` : "''";
    const digests = columns.map((column) => `coalesce(sum(hashtextextended(${rowKey} || coalesce('=' || ${identifier(column)}::text, ' nulo'), 0)::numeric), 0)::text`);
    const [row] = await sql.unsafe<{ rows: string; digests: string[] }[]>(`select count(*)::text as rows, array[${digests.join(", ")}] as digests from ${identifier(name)}`);
    if (!row) throw new Error(`La tabla ${name} no devolvió su resumen`);
    columns.forEach((column, i) => result.set(`${name}.${column}`, `${row.rows} filas, contenido ${row.digests[i]}`));
  }
  return result;
}

export interface Difference {
  key: string;
  source: string | undefined;
  restored: string | undefined;
}

export function compareFingerprints(source: Fingerprint, restored: Fingerprint): Difference[] {
  const keys = [...new Set([...source.keys(), ...restored.keys()])].sort();
  return keys.filter((key) => source.get(key) !== restored.get(key)).map((key) => ({ key, source: source.get(key), restored: restored.get(key) }));
}
