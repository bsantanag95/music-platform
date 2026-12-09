import * as fs from "fs";
import * as path from "path";
import ts from "typescript";

// Análisis estático de los contratos de la API propia (docs/06-operations/contract-testing.md, ADR 0072).
//
// El cliente parsea cada respuesta con `apiFetch(ruta, Schema, init)`: ese esquema zod ES el contrato que el servidor debe
// cumplir. Este módulo recorre `src/`, encuentra cada llamada a `apiFetch`, resuelve la ruta a su archivo
// `src/app/api/**/route.ts` y el método HTTP, y arma el manifiesto `manifest.json` (ruta + método → esquemas). Con él:
//   - una prueba comprueba que cada ruta y método que llama el cliente existe en el servidor y que el esquema existe;
//   - los tests de route handlers (vitest) y los E2E (Playwright) validan cada respuesta real contra su esquema.
//
// Solo lo usan `scripts/generate-api-contracts.ts` y las pruebas; nunca la app en runtime (depende de `typescript` y del disco).

export const MANIFEST_RELATIVE_PATH = "src/lib/api/contracts/manifest.json";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

/** Un segmento variable de la ruta del cliente (`${id}`): coincide con cualquier segmento del servidor. */
const PLACEHOLDER = "*";
/** Marca de una expresión dentro del texto de la ruta (sola, es un segmento `*`; pegada a texto, alarga el segmento). */
const MIXED = "\u0000";

export interface ContractEntry {
  method: HttpMethod;
  /** Plantilla de la ruta del servidor, p. ej. `/api/lists/[id]`. */
  route: string;
  /** Esquemas con los que el cliente parsea la respuesta; la respuesta 2xx debe cumplirlos todos. */
  schemas: { module: string; name: string }[];
  /** Llamadas del cliente (`archivo:línea`), para encontrar quién depende del contrato. */
  callers: string[];
}

export interface UnresolvedCall {
  caller: string;
  reason: string;
}

export interface ContractManifest {
  contracts: ContractEntry[];
  /** Llamadas a `apiFetch` que no se pudieron acotar a una ruta o a un esquema con nombre (ruta armada por una función). */
  unresolved: UnresolvedCall[];
}

interface RouteFile {
  route: string;
  segments: string[];
  methods: Set<HttpMethod>;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function toPosix(p: string): string {
  return p.split(path.sep).join("/");
}

function isTestFile(file: string): boolean {
  return /\.(test|spec)\.tsx?$/.test(file) || /\.e2e\.ts$/.test(file);
}

/** Los `route.ts` de `src/app/api/` con los métodos que exportan. */
export function listRouteFiles(root: string): RouteFile[] {
  const apiDir = path.join(root, "src", "app", "api");
  return walk(apiDir)
    .filter((file) => path.basename(file) === "route.ts")
    .map((file) => {
      const rel = toPosix(path.relative(path.join(root, "src", "app"), path.dirname(file)));
      const route = `/${rel}`;
      const source = ts.createSourceFile(file, fs.readFileSync(file, "utf-8"), ts.ScriptTarget.Latest, true);
      const methods = new Set<HttpMethod>();
      for (const statement of source.statements) {
        const exported = ts.canHaveModifiers(statement)
          && ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
        if (!exported) continue;
        const names: string[] = [];
        if (ts.isFunctionDeclaration(statement) && statement.name) names.push(statement.name.text);
        if (ts.isVariableStatement(statement)) {
          for (const decl of statement.declarationList.declarations) {
            if (ts.isIdentifier(decl.name)) names.push(decl.name.text);
          }
        }
        for (const name of names) {
          if ((HTTP_METHODS as readonly string[]).includes(name)) methods.add(name as HttpMethod);
        }
      }
      return { route, segments: route.split("/").slice(1), methods };
    });
}

/**
 * Un segmento del cliente con texto y una expresión pegada (`notifications${query}`): la expresión solo puede alargarlo
 * (en la práctica, con la query), así que coincide con el segmento estático que empieza por ese texto.
 */
function literalMatches(client: string, server: string): boolean {
  if (!client.includes(MIXED)) return client === server;
  const [head = "", ...tail] = client.split(MIXED);
  if (!server.startsWith(head)) return false;
  let rest = server.slice(head.length);
  for (const part of tail) {
    const at = rest.indexOf(part);
    if (at < 0) return false;
    rest = rest.slice(at + part.length);
  }
  return tail.at(-1) === "" || rest === "";
}

function isDynamic(segment: string): boolean {
  return segment.startsWith("[") && segment.endsWith("]");
}

function isCatchAll(segment: string): boolean {
  return segment.startsWith("[...") || segment.startsWith("[[...");
}

/**
 * Las rutas del servidor que corresponden a la ruta del cliente (segmentos con `*` donde había una expresión). Un segmento
 * literal coincide con el mismo segmento estático o con uno dinámico; un `*` prefiere un segmento dinámico y solo cae a uno
 * estático si no hay ninguna ruta dinámica que sirva (p. ej. `/api/auth/${mode}` → `login` y `register`).
 */
export function matchRoutes(clientSegments: string[], routes: RouteFile[]): RouteFile[] {
  const score = (route: RouteFile): number | null => {
    let staticForPlaceholder = 0;
    for (const [i, server] of route.segments.entries()) {
      if (isCatchAll(server)) return i < clientSegments.length ? staticForPlaceholder : null;
      const client = clientSegments[i];
      if (client === undefined) return null;
      if (client === PLACEHOLDER) {
        if (!isDynamic(server)) staticForPlaceholder++;
      } else if (!isDynamic(server) && !literalMatches(client, server)) {
        return null;
      }
    }
    return clientSegments.length === route.segments.length ? staticForPlaceholder : null;
  };
  const scored = routes.flatMap((route) => {
    const s = score(route);
    return s === null ? [] : [{ route, s }];
  });
  if (scored.length === 0) return [];
  const best = Math.min(...scored.map((x) => x.s));
  // Literal estático gana a dinámico para el mismo segmento (como en Next): `/api/lists/mine` no cae en `[id]`.
  const candidates = scored.filter((x) => x.s === best).map((x) => x.route);
  const staticness = (route: RouteFile) =>
    route.segments.filter((seg, i) => !isDynamic(seg) && clientSegments[i] !== PLACEHOLDER).length;
  const top = Math.max(...candidates.map(staticness));
  return candidates.filter((route) => staticness(route) === top);
}

/** Parámetros de un wrapper ya sustituidos por los argumentos de una llamada concreta (`lamina("/api/me/cards", {…})`). */
type Env = ReadonlyMap<string, ts.Expression>;
const EMPTY_ENV: Env = new Map();

/**
 * Declaración visible desde `from` (`const f = (…) => …`, `function f…` o `const s = "…"`), buscando en los bloques que lo
 * rodean hasta el archivo: cubre helpers del módulo y constantes locales de la función.
 */
function localInitializer(from: ts.Node, name: string): ts.Node | null {
  for (let scope: ts.Node | undefined = from; scope; scope = scope.parent) {
    const statements = ts.isSourceFile(scope) || ts.isBlock(scope) ? scope.statements : null;
    if (!statements) continue;
    for (const statement of statements) {
      if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) return statement;
      if (ts.isVariableStatement(statement)) {
        for (const decl of statement.declarationList.declarations) {
          if (ts.isIdentifier(decl.name) && decl.name.text === name && decl.initializer) return decl.initializer;
        }
      }
    }
  }
  return null;
}

/** Expresión que devuelve una función local: el cuerpo de una flecha o el último `return` de su bloque. */
function returnedExpression(fn: ts.Node): ts.Expression | null {
  let body: ts.Node | undefined;
  if (ts.isArrowFunction(fn)) {
    if (!ts.isBlock(fn.body)) return fn.body;
    body = fn.body;
  } else if (ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn)) {
    body = fn.body;
  }
  if (!body || !ts.isBlock(body)) return null;
  const returns = body.statements.filter(ts.isReturnStatement);
  return returns.length === 1 ? (returns[0]?.expression ?? null) : null;
}

/**
 * Texto de la ruta del cliente, con `\u0000` donde hay una expresión. Sigue los helpers visibles
 * (`const path = (id) => `/api/x/${id}``, `releasePath(id)`, `queueUrl(…)`); `null` si la ruta no se puede leer.
 */
function pathText(node: ts.Expression, env: Env, depth = 0): string | null {
  if (depth > 5) return null;
  if (ts.isParenthesizedExpression(node)) return pathText(node.expression, env, depth);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    let text = node.head.text;
    for (const span of node.templateSpans) {
      const inner = text === "" && span === node.templateSpans[0] ? pathText(span.expression, env, depth + 1) : null;
      text += (inner ?? "\u0000") + span.literal.text;
    }
    return text;
  }
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
    const fn = localInitializer(node, node.expression.text);
    const body = fn ? returnedExpression(fn) : null;
    return body ? pathText(body, EMPTY_ENV, depth + 1) : null;
  }
  if (ts.isIdentifier(node)) {
    const bound = env.get(node.text);
    if (bound) return pathText(bound, EMPTY_ENV, depth + 1);
    const init = localInitializer(node, node.text);
    return init && ts.isExpression(init) && !ts.isArrowFunction(init) ? pathText(init, env, depth + 1) : null;
  }
  return null;
}

/** Segmentos de la ruta del cliente: una expresión pasa a `*`; se descarta la query. `null` si no empieza por `/api/`. */
export function clientPathSegments(node: ts.Expression, env: Env = EMPTY_ENV): string[] | null {
  let text = pathText(node, env);
  if (text === null) return null;
  const query = text.indexOf("?");
  if (query >= 0) text = text.slice(0, query);
  if (!text.startsWith("/api/")) return null;
  const segments = text.slice(1).split("/");
  if (segments.at(-1) === "") segments.pop();
  return segments.map((segment) => (segment === MIXED ? PLACEHOLDER : segment));
}

function asMethod(text: string): HttpMethod[] | null {
  const m = text.toUpperCase();
  return (HTTP_METHODS as readonly string[]).includes(m) ? [m as HttpMethod] : null;
}

/** Un parámetro tipado con literales (`method: "PUT" | "DELETE"`): esos métodos. */
function parameterMethods(id: ts.Identifier): HttpMethod[] | null {
  for (let node: ts.Node | undefined = id.parent; node; node = node.parent) {
    if (!ts.isFunctionLike(node)) continue;
    const param = node.parameters.find((p) => ts.isIdentifier(p.name) && p.name.text === id.text);
    if (!param) continue;
    const type = param.type;
    const literals = type && ts.isUnionTypeNode(type) ? type.types : type ? [type] : [];
    const methods = literals.map((t) =>
      ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal) ? asMethod(t.literal.text) : null,
    );
    return methods.length > 0 && methods.every((m) => m !== null) ? [...new Set(methods.flatMap((m) => m ?? []))] : null;
  }
  return null;
}

/** Métodos HTTP posibles del `init` de `apiFetch` (sin `method` es GET); `null` si no se pueden leer. */
function methodsOf(init: ts.Expression | undefined, env: Env, depth = 0): HttpMethod[] | null {
  if (!init || depth > 5) return init ? null : ["GET"];
  if (ts.isParenthesizedExpression(init)) return methodsOf(init.expression, env, depth);
  if (ts.isIdentifier(init)) {
    if (init.text === "undefined") return ["GET"];
    const bound = env.get(init.text);
    if (bound) return methodsOf(bound, EMPTY_ENV, depth + 1);
    const local = localInitializer(init, init.text);
    if (local && ts.isExpression(local) && !ts.isArrowFunction(local)) return methodsOf(local, EMPTY_ENV, depth + 1);
    return parameterMethods(init);
  }
  if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) return asMethod(init.text);
  if (ts.isConditionalExpression(init)) {
    const a = methodsOf(init.whenTrue, env, depth + 1);
    const b = methodsOf(init.whenFalse, env, depth + 1);
    return a && b ? [...new Set([...a, ...b])] : null;
  }
  if (ts.isCallExpression(init)) {
    // Helper local `json("POST", body)`: el método es su primer argumento literal.
    const first = init.arguments[0];
    if (first && ts.isStringLiteral(first)) return asMethod(first.text);
    // Helper local que arma el init (`searchInit(filters)`): lo que devuelve.
    const fn = ts.isIdentifier(init.expression) ? localInitializer(init, init.expression.text) : null;
    const body = fn ? returnedExpression(fn) : null;
    return body ? methodsOf(body, EMPTY_ENV, depth + 1) : null;
  }
  if (!ts.isObjectLiteralExpression(init)) return null;
  const prop = init.properties.find(
    (p): p is ts.PropertyAssignment | ts.ShorthandPropertyAssignment =>
      (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && ts.isIdentifier(p.name) && p.name.text === "method",
  );
  if (!prop) return init.properties.some(ts.isSpreadAssignment) ? null : ["GET"];
  // `{ method }`: el identificador homónimo.
  return methodsOf(ts.isPropertyAssignment(prop) ? prop.initializer : prop.name, env, depth + 1);
}

/**
 * Si `apiFetch` está dentro de un wrapper local (`const lamina = (path, init) => apiFetch(path, …, init)`) y la ruta o el
 * init son parámetros suyos, devuelve el nombre del wrapper y sus parámetros para analizar cada llamada al wrapper.
 */
function enclosingWrapper(call: ts.CallExpression): { name: string; params: string[] } | null {
  let fn: ts.Node | undefined = call.parent;
  while (fn && !ts.isArrowFunction(fn) && !ts.isFunctionExpression(fn) && !ts.isFunctionDeclaration(fn)) fn = fn.parent;
  if (!fn) return null;
  const params = (fn as ts.SignatureDeclaration).parameters.map((p) => (ts.isIdentifier(p.name) ? p.name.text : ""));
  const usesParam = [call.arguments[0], call.arguments[2]].some((a) => a && ts.isIdentifier(a) && params.includes(a.text));
  if (!usesParam) return null;
  let name: string | null = null;
  if (ts.isFunctionDeclaration(fn) && fn.name) name = fn.name.text;
  else if (ts.isVariableDeclaration(fn.parent) && ts.isIdentifier(fn.parent.name)) name = fn.parent.name.text;
  return name ? { name, params } : null;
}

/** Módulo del que viene un identificador: su import (`@/…`) o el propio archivo si se declara ahí. */
function schemaModule(source: ts.SourceFile, name: string, root: string): string | null {
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    const match = bindings.elements.find((el) => el.name.text === name);
    if (!match) continue;
    if (match.propertyName && match.propertyName.text !== name) return null;
    const spec = statement.moduleSpecifier.text;
    if (spec.startsWith("@/")) return spec;
    if (spec.startsWith(".")) {
      const abs = path.resolve(path.dirname(source.fileName), spec);
      return `@/${toPosix(path.relative(path.join(root, "src"), abs))}`;
    }
    return null;
  }
  return null;
}

/** Módulo de un `const { X } = await import("…")` del archivo (esquemas cargados bajo demanda, p. ej. en el Header). */
function dynamicImportModule(source: ts.SourceFile, name: string, root: string): string | null {
  let found: string | null = null;
  const visit = (node: ts.Node) => {
    if (found) return;
    if (ts.isVariableDeclaration(node) && ts.isObjectBindingPattern(node.name) && node.initializer) {
      const binds = node.name.elements.some((el) => ts.isIdentifier(el.name) && el.name.text === name && !el.propertyName);
      let init: ts.Expression = node.initializer;
      if (ts.isAwaitExpression(init)) init = init.expression;
      if (binds && ts.isCallExpression(init) && init.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const spec = init.arguments[0];
        if (spec && ts.isStringLiteral(spec)) {
          found = spec.text.startsWith(".")
            ? `@/${toPosix(path.relative(path.join(root, "src"), path.resolve(path.dirname(source.fileName), spec.text)))}`
            : spec.text;
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/**
 * Módulo de un `const schemas = lazySchemas(() => import("…"))` del archivo (esquemas cargados al llamar a la API,
 * `src/lib/api/lazy-schemas.ts`); `null` si `name` no es eso.
 */
function lazySchemasModule(source: ts.SourceFile, name: string, root: string): string | null {
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const decl of statement.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || decl.name.text !== name || !decl.initializer) continue;
      const init = decl.initializer;
      if (!ts.isCallExpression(init) || !ts.isIdentifier(init.expression) || init.expression.text !== "lazySchemas") return null;
      const loader = init.arguments[0];
      if (!loader || !ts.isArrowFunction(loader) || !ts.isCallExpression(loader.body)) return null;
      if (loader.body.expression.kind !== ts.SyntaxKind.ImportKeyword) return null;
      const spec = loader.body.arguments[0];
      if (!spec || !ts.isStringLiteral(spec)) return null;
      return spec.text.startsWith(".")
        ? `@/${toPosix(path.relative(path.join(root, "src"), path.resolve(path.dirname(source.fileName), spec.text)))}`
        : spec.text;
    }
  }
  return null;
}

/**
 * Esquema con el que se parsea la respuesta: un identificador (importado o local), `X.passthrough()`, `z.null()` o
 * `schemas.X` de un `lazySchemas(() => import("…"))`.
 */
function resolveSchema(expr: ts.Expression, source: ts.SourceFile, root: string): { module: string; name: string } | string {
  if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
    const lazyModule = lazySchemasModule(source, expr.expression.text, root);
    if (lazyModule) return { module: lazyModule, name: expr.name.text };
  }
  if (ts.isCallExpression(expr) && ts.isPropertyAccessExpression(expr.expression) && expr.arguments.length === 0) {
    const target = expr.expression.expression;
    const method = expr.expression.name.text;
    if (ts.isIdentifier(target) && target.text === "z" && method === "null") return { module: "zod", name: "null" };
    // `passthrough()`/`strip()` no cambian qué cuerpos se aceptan, solo qué claves conserva el resultado.
    if (method === "passthrough" || method === "strip") return resolveSchema(target, source, root);
  }
  if (!ts.isIdentifier(expr)) return "esquema en línea: exportarlo con nombre para que las pruebas lo puedan cargar";
  const name = expr.text;
  const imported = schemaModule(source, name, root) ?? dynamicImportModule(source, name, root);
  if (imported) return { module: imported, name };
  const exportedHere = source.statements.some(
    (s) => ts.isVariableStatement(s)
      && s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
      && s.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && d.name.text === name),
  );
  if (exportedHere) return { module: `@/${toPosix(path.relative(path.join(root, "src"), source.fileName)).replace(/\.tsx?$/, "")}`, name };
  return localInitializer(expr, name) ? `${name} es local: exportarlo para que las pruebas lo puedan cargar` : `no se encontró de dónde viene ${name}`;
}

export function analyzeApiContracts(root: string): ContractManifest {
  const routes = listRouteFiles(root);
  const byKey = new Map<string, ContractEntry>();
  const unresolved: UnresolvedCall[] = [];
  const files = walk(path.join(root, "src")).filter(
    (f) => /\.tsx?$/.test(f) && !isTestFile(f) && !toPosix(f).includes("/src/app/api/"),
  );

  for (const file of files) {
    const text = fs.readFileSync(file, "utf-8");
    if (!text.includes("apiFetch(")) continue;
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const relFile = toPosix(path.relative(root, file));
    const callerOf = (node: ts.Node) => `${relFile}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`;

    const record = (call: ts.CallExpression, caller: string, env: Env) => {
      const [pathArg, schemaArg, initArg] = call.arguments;
      const segments = pathArg ? clientPathSegments(pathArg, env) : null;
      const methods = methodsOf(initArg, env);
      const schema = schemaArg ? resolveSchema(schemaArg, source, root) : "falta el esquema";
      if (!segments) return unresolved.push({ caller, reason: "la ruta no se puede leer de forma estática" });
      if (!methods) return unresolved.push({ caller, reason: "el método no se puede leer de forma estática" });
      if (typeof schema === "string") return unresolved.push({ caller, reason: schema });
      const matches = matchRoutes(segments, routes);
      if (matches.length === 0) {
        return unresolved.push({ caller, reason: `ninguna ruta del servidor coincide con /${segments.join("/")}` });
      }
      for (const method of methods) {
        // Una llamada con un método solo puede ir a rutas que lo exportan (`/api/auth/${mode}` con POST: login y register,
        // no `me`). Si ninguna lo exporta, se registra igual y la prueba del manifiesto lo marca como ruta inexistente.
        const withMethod = matches.filter((route) => route.methods.has(method));
        for (const route of withMethod.length > 0 ? withMethod : matches) {
          const key = `${method} ${route.route}`;
          const entry = byKey.get(key) ?? { method, route: route.route, schemas: [], callers: [] };
          if (!entry.schemas.some((x) => x.module === schema.module && x.name === schema.name)) entry.schemas.push(schema);
          if (!entry.callers.includes(caller)) entry.callers.push(caller);
          byKey.set(key, entry);
        }
      }
    };

    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "apiFetch") {
        const wrapper = enclosingWrapper(node);
        const wrapperCalls: ts.CallExpression[] = [];
        if (wrapper) {
          const find = (n: ts.Node) => {
            if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === wrapper.name) wrapperCalls.push(n);
            ts.forEachChild(n, find);
          };
          find(source);
        }
        if (wrapper && wrapperCalls.length > 0) {
          // Cada llamada al wrapper es una llamada a `apiFetch` con sus argumentos.
          for (const wrapperCall of wrapperCalls) {
            // Un argumento omitido vale `undefined` (p. ej. el `init` de un GET).
            const env: Env = new Map(
              wrapper.params.map((param, i) => [param, wrapperCall.arguments[i] ?? ts.factory.createIdentifier("undefined")] as const),
            );
            record(node, callerOf(wrapperCall), env);
          }
        } else {
          record(node, callerOf(node), EMPTY_ENV);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }

  const contracts = [...byKey.values()]
    .map((entry) => ({
      ...entry,
      schemas: entry.schemas.sort((a, b) => `${a.module}#${a.name}`.localeCompare(`${b.module}#${b.name}`)),
      callers: entry.callers.sort(),
    }))
    .sort((a, b) => (a.route === b.route ? a.method.localeCompare(b.method) : a.route.localeCompare(b.route)));
  unresolved.sort((a, b) => a.caller.localeCompare(b.caller));
  return { contracts, unresolved };
}

export function serializeContractManifest(manifest: ContractManifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
