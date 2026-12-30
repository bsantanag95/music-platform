// Volcado mínimo inventado, con la forma del de MusicBrainz, para el smoke test y los tests del lector. Ningún dato es real.

import { DUMP_TABLES, type DumpTable } from "./source";

type Cell = string | number | boolean | null;
const stamp = "2026-01-01 00:00:00+00";

const uuid = (kind: number, id: number) => `5e0ce0d0-000${kind}-4000-8000-${String(id).padStart(12, "0")}`;
export const artistMbid = (id: number) => uuid(1, id);
export const groupMbid = (id: number) => uuid(2, id);
export const areaMbid = (id: number) => uuid(3, id);

/** Texto de `COPY`: tabuladores, `\N` para nulo y escapes de barra invertida, tabulador y salto de línea. */
function copyText(rows: Cell[][]): string {
  const cell = (value: Cell) => {
    if (value === null) return "\\N";
    if (typeof value === "boolean") return value ? "t" : "f";
    return String(value).replaceAll("\\", "\\\\").replaceAll("\t", "\\t").replaceAll("\n", "\\n");
  };
  return rows.map((row) => `${row.map(cell).join("\t")}\n`).join("");
}

const area = (id: number, name: string): Cell[] => [id, areaMbid(id), name, 1, 0, stamp, null, null, null, null, null, null, false, ""];
const artist = (id: number, name: string, extra: { area?: number; beginArea?: number; year?: number; comment?: string } = {}): Cell[] => [
  id, artistMbid(id), name, name, extra.year ?? null, null, null, null, null, null, 2, extra.area ?? null, null, extra.comment ?? "", 0, stamp, false,
  extra.beginArea ?? null, null,
];
const alias = (id: number, artistId: number, name: string): Cell[] => [
  id, artistId, name, null, 0, stamp, null, name, null, null, null, null, null, null, false, false,
];
const group = (id: number, credit: number, name: string, type = 1): Cell[] => [id, groupMbid(id), name, credit, type, "", 0, stamp];
const release = (id: number, groupId: number, credit: number, status = 1): Cell[] => [
  id, uuid(4, id), `edición ${id}`, credit, groupId, status, null, null, null, null, "", 0, -1, stamp,
];

/** Tablas del volcado mínimo. `artists` agrega artistas de relleno, para probar un volcado más chico que el anterior. */
export function miniDump({ filler = 0 }: { filler?: number } = {}): Record<DumpTable, string> {
  return {
    area: copyText([area(1, "Islandia Inventada"), area(2, "Puerto Prueba")]),
    artist: copyText([
      artist(1, "Las Marmotas Eléctricas", { area: 2, beginArea: 2, year: 1971 }),
      artist(2, "Marmotas", { comment: "homónimo sin discos" }),
      artist(3, "Björn & Søn"),
      artist(4, "椎名テスト"),
      ...Array.from({ length: filler }, (_, index) => artist(100 + index, `Relleno ${index}`)),
    ]),
    artist_alias: copyText([alias(1, 1, "Electric Marmots"), alias(2, 1, "LAS MARMOTAS ELECTRICAS"), alias(3, 4, "Shiina Test")]),
    artist_credit_name: copyText([
      [1, 0, 1, "Las Marmotas Eléctricas", ""],
      [2, 0, 1, "Las Marmotas Eléctricas", " & "],
      [2, 1, 3, "Björn & Søn", ""],
      [3, 0, 3, "Björn & Søn", ""],
    ]),
    artist_type: copyText([[1, "Person", null, 1, null, uuid(5, 1)], [2, "Group", null, 2, null, uuid(5, 2)]]),
    iso_3166_1: copyText([[1, "IS"]]),
    l_area_area: copyText([[1, 1, 1, 2, 0, stamp, 0, "", ""]]),
    release: copyText([release(1, 1, 1), release(2, 1, 1), release(3, 1, 1, 3), release(4, 2, 2), release(5, 3, 3)]),
    release_country: copyText([[1, 1, 1974, 3, 5], [2, 1, 1980, null, null]]),
    release_group: copyText([
      group(1, 1, "El Lado Oculto del Queso"),
      group(2, 2, "Dúo de Invierno", 2),
      group(3, 3, "Lado Oculto del Queso"),
      group(4, 1, "En Vivo\ten la Prueba"),
    ]),
    release_group_primary_type: copyText([[1, "Album", null, 1, null, uuid(6, 1)], [2, "Single", null, 2, null, uuid(6, 2)]]),
    release_group_secondary_type: copyText([[1, "Live", null, 1, null, uuid(7, 1)]]),
    release_group_secondary_type_join: copyText([[4, 1, stamp]]),
    release_unknown_country: copyText([[4, 1999, null, null]]),
  };
}

function tarHeader(name: string, size: number): Buffer {
  const header = Buffer.alloc(512);
  header.write(name, 0, 100, "utf8");
  header.write("0000644\0", 100);
  header.write(`${size.toString(8).padStart(11, "0")}\0`, 124);
  header.write("0", 156);
  header.write("ustar\0", 257, "latin1");
  return header;
}

/** Empaqueta archivos en un tar, en el orden recibido. */
export function tarOf(files: readonly (readonly [name: string, content: string])[]): Buffer {
  const parts: Buffer[] = [];
  for (const [name, content] of files) {
    const body = Buffer.from(content, "utf8");
    parts.push(tarHeader(name, body.length), body, Buffer.alloc((512 - (body.length % 512)) % 512));
  }
  return Buffer.concat([...parts, Buffer.alloc(1024)]);
}

/** El volcado mínimo como tar: la fecha primero y las tablas bajo `mbdump/`, como el publicado. */
export function miniDumpTar(tables: Partial<Record<string, string>> = miniDump()): Buffer {
  const known = DUMP_TABLES as readonly string[];
  // Lo que no es del índice va primero: el lector deja de leer en cuanto tiene todas sus tablas.
  const names = [...Object.keys(tables).filter((name) => !known.includes(name)), ...known.filter((name) => tables[name] !== undefined)];
  return tarOf([
    ["TIMESTAMP", `${stamp}\n`],
    ["mbdump/recording", "tabla que el índice no usa\n"],
    ...names.map((name) => [`mbdump/${name}`, tables[name] ?? ""] as const),
  ]);
}
