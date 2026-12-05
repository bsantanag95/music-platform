import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";
import ts from "typescript";

// El layout de `[locale]` (Header, campana, buscador…) carga en todas las páginas, así que su JavaScript de cliente no
// debe arrastrar zod ni los esquemas de la API: se piden con `import()` al usarlos (docs/06-operations/frontend-performance.md,
// convención en docs/02-architecture/conventions.md). Esta prueba recorre los imports estáticos desde el layout y falla si
// un módulo de cliente (marcado con "use client" o importado desde uno) llega a `zod` o a `@/lib/api/schemas/*`.
// Los imports solo de tipos no cuentan (se borran al compilar), y el código de servidor tampoco (no va al navegador).
//
// Segunda prueba: Next 15 (webpack) arma el manifiesto de referencias de cliente de cada página fundiendo los de todas las
// entradas de su "grupo" y de los grupos superiores. La página de Inicio cae en el grupo `app/[locale]` junto al layout, la
// página de no encontrado, el error y las rutas comodín, y si una referencia de cliente (un módulo "use client" que renderiza
// código de servidor) está también en Inicio, puede ganar la de Inicio: las páginas que no la usan por su cuenta descargan
// entonces el JavaScript de Inicio, zod incluido (docs/06-operations/frontend-performance.md). Por eso esos archivos no
// comparten referencias de cliente con Inicio; enlazan con `ShellLink` y el layout entrega textos con `LayoutMessagesProvider`.

const root = process.cwd();
const START = path.join(root, "src/app/[locale]/layout.tsx");
const LOCALE_DIR = path.join(root, "src/app/[locale]");
const HOME = path.join(LOCALE_DIR, "page.tsx");
const ROUTE_FILE = /^(layout|page|not-found|error|loading|template|default)\.tsx$/;
// Paquetes que exportan componentes cliente: importarlos desde código de servidor crea una referencia de cliente.
const CLIENT_REFERENCE_PACKAGES = ["next-intl", "next-intl/navigation", "next/link", "next/image", "next/script", "next/form"];
const relativeToRoot = (file: string) => path.relative(root, file).split(path.sep).join("/");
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
        for (let current: string | null = file; current; current = parent.get(current) ?? null) chain.unshift(relativeToRoot(current));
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

/**
 * Referencias de cliente de una ruta: los módulos "use client" a los que llega su código de servidor y los paquetes con
 * componentes cliente que importa. No entra en los módulos cliente: lo que importan va en su chunk, no es referencia.
 */
function clientReferences(start: string): Set<string> {
  const seen = new Set([start]);
  const queue = [start];
  const references = new Set<string>();
  while (queue.length > 0) {
    const file = queue.shift()!;
    const source = ts.createSourceFile(file, fs.readFileSync(file, "utf-8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    if (hasUseClient(source)) {
      references.add(relativeToRoot(file));
      continue;
    }
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
      if (!statement.moduleSpecifier || !ts.isStringLiteral(statement.moduleSpecifier) || isTypeOnly(statement)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (CLIENT_REFERENCE_PACKAGES.includes(specifier)) references.add(specifier);
      const resolved = resolveImport(file, specifier);
      if (resolved && !seen.has(resolved)) {
        seen.add(resolved);
        queue.push(resolved);
      }
    }
  }
  return references;
}

/**
 * Archivos de ruta que Next pone en el mismo grupo de manifiesto que Inicio (`entryNameToGroupName` de su
 * `flight-manifest-plugin`): carpetas de grupo `(…)`, slots `@…` y comodines `[...x]`/`[[...x]]` no cuentan como segmento.
 */
function homeGroupRouteFiles(): string[] {
  const files: string[] = [];
  const visit = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isFile() && ROUTE_FILE.test(entry.name) && entry.name !== "page.tsx") files.push(path.join(dir, entry.name));
      else if (entry.isFile() && entry.name === "page.tsx" && dir !== LOCALE_DIR) files.push(path.join(dir, entry.name));
      else if (entry.isDirectory() && /^(\(.+\)|@.+|\[\[?\.\.\..+\]\]?)$/.test(entry.name)) visit(path.join(dir, entry.name));
    }
  };
  visit(LOCALE_DIR);
  return files;
}

describe("JavaScript de cliente del layout común", () => {
  it("no importa zod ni esquemas de la API de forma estática", () => {
    expect(findClientSchemaImports()).toEqual([]);
  });

  it("el layout y los archivos de ruta del grupo de Inicio no comparten referencias de cliente con Inicio", () => {
    const home = clientReferences(HOME);
    const files = homeGroupRouteFiles();
    expect(files.map(relativeToRoot)).toEqual(expect.arrayContaining(["src/app/[locale]/layout.tsx", "src/app/[locale]/not-found.tsx", "src/app/[locale]/[...unknown]/page.tsx"]));
    const shared = files.flatMap((file) =>
      [...clientReferences(file)].filter((reference) => home.has(reference)).map((reference) => `${relativeToRoot(file)} → ${reference}`),
    );
    expect(shared).toEqual([]);
  });
});
