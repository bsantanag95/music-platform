import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";
import ts from "typescript";

// El layout de `[locale]` (Header, campana, buscador…) carga en todas las páginas, así que su JavaScript de cliente no
// debe arrastrar zod ni los esquemas de la API: se piden con `import()` al usarlos (docs/06-operations/frontend-performance.md,
// convención en docs/02-architecture/conventions.md). Esta prueba recorre los imports estáticos desde el layout y falla si
// un módulo de cliente (marcado con "use client" o importado desde uno) llega a `zod` o a `@/lib/api/schemas/*`.
// Los imports solo de tipos no cuentan (se borran al compilar), y el código de servidor tampoco (no va al navegador).

const root = process.cwd();
const START = path.join(root, "src/app/[locale]/layout.tsx");
const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];

function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = path.join(root, "src", specifier.slice(2));
  else if (specifier.startsWith(".")) base = path.resolve(path.dirname(from), specifier);
  else return null;
  for (const extension of EXTENSIONS) {
    const candidate = base + extension;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function isTypeOnly(statement: ts.ImportDeclaration | ts.ExportDeclaration): boolean {
  if (ts.isExportDeclaration(statement)) return statement.isTypeOnly;
  const clause = statement.importClause;
  if (!clause) return false; // import con efectos: cuenta
  if (clause.isTypeOnly) return true;
  const bindings = clause.namedBindings;
  return (
    !clause.name &&
    !!bindings &&
    ts.isNamedImports(bindings) &&
    bindings.elements.length > 0 &&
    bindings.elements.every((element) => element.isTypeOnly)
  );
}

function hasUseClient(source: ts.SourceFile): boolean {
  const first = source.statements[0];
  return (
    !!first &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression) &&
    first.expression.text === "use client"
  );
}

/** Cadenas `layout → … → módulo` de cliente que importan zod o un esquema de la API de forma estática. */
function findClientSchemaImports(): string[] {
  const relative = (file: string) => path.relative(root, file).split(path.sep).join("/");
  const parent = new Map<string, string | null>([[START, null]]);
  const isClient = new Map<string, boolean>([[START, false]]);
  const queue = [START];
  const offenders: string[] = [];
  while (queue.length > 0) {
    const file = queue.shift()!;
    const source = ts.createSourceFile(file, fs.readFileSync(file, "utf-8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const client = isClient.get(file)! || hasUseClient(source);
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
      if (!statement.moduleSpecifier || !ts.isStringLiteral(statement.moduleSpecifier) || isTypeOnly(statement)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (client && (specifier === "zod" || specifier.startsWith("zod/") || /lib\/api\/schemas(\/|$)/.test(specifier))) {
        const chain: string[] = [];
        for (let current: string | null = file; current; current = parent.get(current) ?? null) chain.unshift(relative(current));
        offenders.push(`${chain.join(" → ")} → ${specifier}`);
      }
      const resolved = resolveImport(file, specifier);
      if (!resolved) continue;
      // Un módulo visto antes como servidor puede llegar luego desde el cliente: se vuelve a recorrer como cliente.
      if (!parent.has(resolved) || (client && !isClient.get(resolved))) {
        parent.set(resolved, file);
        isClient.set(resolved, client);
        queue.push(resolved);
      }
    }
  }
  return offenders;
}

describe("JavaScript de cliente del layout común", () => {
  it("no importa zod ni esquemas de la API de forma estática", () => {
    expect(findClientSchemaImports()).toEqual([]);
  });
});
