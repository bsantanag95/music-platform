import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
});

const PG_CODE_SELECTOR = {
  selector: "BinaryExpression[operator=/^[!=]==?$/][right.type='Literal'][right.value=/^[0-9]{2}[0-9A-Z]{3}$/][left.property.name='code']",
  message: "Leé el código de Postgres con pgErrorCode / isUniqueViolation de src/db/errors.ts: drizzle lo envuelve en `cause`.",
};

// El rate limiting es asíncrono (contadores en Postgres, ADR 0067): una llamada sin `await` devuelve una promesa, que
// siempre es verdadera, y el límite dejaría de aplicarse sin que nada falle. `tsc` no lo detecta.
const RATE_LIMIT_AWAIT_SELECTOR = {
  selector: "CallExpression[callee.name=/^(consumeAuthAttempt|clearAuthAttempts)$/]:not(AwaitExpression > CallExpression)",
  message: "consumeAuthAttempt y clearAuthAttempts son asíncronas: van con await (ADR 0067).",
};

// Next toma como propia una llamada con `history.state` (trae su marca `__NA`) y repone la URL anterior en su próxima
// actualización: ver `src/lib/router-url.ts`.
const HISTORY_STATE_SELECTOR = {
  selector: "CallExpression[callee.property.name=/^(replaceState|pushState)$/][arguments.0.property.name='state']",
  message: "Cambiá la URL con replaceUrl / replaceSearchParams de @/lib/router-url: con `history.state` Next repone la URL anterior.",
};

// Un `catch` que responde `notFound()` ante cualquier error convierte una base caída en «no existe» (404), sin registro y con el
// riesgo de que un buscador retire la página: antes va `rethrowUnexpected(error)` (`src/lib/api/expected-error.ts`).
const NOT_FOUND_CATCH_SELECTOR = {
  selector:
    "CatchClause:has(CallExpression[callee.name='notFound']):not(:has(ThrowStatement)):not(:has(CallExpression[callee.name='rethrowUnexpected']))",
  message: "Antes de notFound() llamá a rethrowUnexpected(error) de @/lib/api/expected-error: solo un rechazo del servicio es un 404.",
};

// El detector de idioma se importa en un solo punto, que aplica el mínimo de texto y nunca lanza (ADR 0103).
const ELD_SELECTORS = ["ImportDeclaration", "ImportExpression"].map((node) => ({
  selector: `${node}[source.value=/^eld/]`,
  message: "Detectá el idioma con detectContentLanguage de @/services/content-language: es el único punto que importa `eld`.",
}));

const eslintConfig = [
  ...compat.config({
    extends: ["next/core-web-vitals", "next/typescript"],
  }),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "**/.next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "**/next-env.d.ts",
      // Worktrees locales anidados: copias completas del repo que no deben
      // lintarse desde el árbol principal.
      ".claude/worktrees/**",
      // Salidas de Playwright (ignoradas en git): el informe de un E2E fallido trae JS minificado.
      "e2e/.report/**",
      "e2e/.results/**",
    ],
  },
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              importNames: ["FormEvent", "FormEventHandler"],
              message:
                "FormEvent y FormEventHandler están deprecated en @types/react. Usar SubmitEventHandler, ChangeEventHandler, InputEventHandler o SyntheticEvent según el tipo de evento.",
            },
            {
              name: "next/image",
              message:
                "Importá AppImage desde @/components/ui/AppImage: es el único punto que envuelve next/image y decide cuándo saltear el optimizador (openspec: mirror-cover-art).",
            },
          ],
        },
      ],
    },
  },
  {
    // Excepción: el wrapper es el único archivo que puede importar next/image.
    // Conserva la restricción de `react` del bloque anterior.
    files: ["src/components/ui/AppImage.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              importNames: ["FormEvent", "FormEventHandler"],
              message:
                "FormEvent y FormEventHandler están deprecated en @types/react. Usar SubmitEventHandler, ChangeEventHandler, InputEventHandler o SyntheticEvent según el tipo de evento.",
            },
          ],
        },
      ],
    },
  },
  {
    // Backpressure (ADR 0065): el trabajo en segundo plano de los servicios que hablan con APIs externas se programa
    // con `scheduleBackground` (`@/lib/background`), que lo pone en el carril que cede el turno y se descarta bajo
    // carga, y acota cuántas tareas corren a la vez. Un `after()` directo se saltaría ambas cosas. Repite las
    // restricciones del bloque general porque `no-restricted-imports` de este bloque las reemplaza.
    files: [
      "src/services/catalog/**/*.ts",
      "src/services/concerts/**/*.ts",
      "src/services/discovery/**/*.ts",
      "src/services/genres/**/*.ts",
      "src/services/home/**/*.ts",
    ],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              importNames: ["FormEvent", "FormEventHandler"],
              message:
                "FormEvent y FormEventHandler están deprecated en @types/react. Usar SubmitEventHandler, ChangeEventHandler, InputEventHandler o SyntheticEvent según el tipo de evento.",
            },
            {
              name: "next/image",
              message:
                "Importá AppImage desde @/components/ui/AppImage: es el único punto que envuelve next/image y decide cuándo saltear el optimizador (openspec: mirror-cover-art).",
            },
            {
              name: "next/server",
              importNames: ["after"],
              message:
                "Programá el trabajo en segundo plano con scheduleBackground de @/lib/background (ADR 0065): carril de segundo plano y tope de concurrencia.",
            },
          ],
        },
      ],
    },
  },
  {
    // Registro estructurado (ADR 0071): en el servidor todo pasa por `log` de `@/lib/log` (JSON en producción, con el
    // `requestId` de la petición, sin secretos ni parámetros de consultas). Los componentes cliente no registran: un
    // fallo del navegador lo muestra la pantalla de error. Los tests pueden espiar la consola.
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: ["src/**/*.test.ts", "src/**/*.test.tsx", "src/test/**"],
    rules: { "no-console": "error" },
  },
  {
    // Las dependencias de desarrollo (`fast-check`, `vitest`, Testing Library…) no llegan al código de la aplicación: un import desde `src/`
    // fuera de los tests y de `src/test/` las metería en el build de producción. Antes lo comprobaba `property.meta.test.ts` leyendo todo
    // `src/` en cada corrida (solo para `fast-check`); la regla lo dice al escribir y cubre todas. Excepciones: los helpers de tests y los dos
    // analizadores estáticos que usa `typescript` y solo corren desde sus scripts generadores (`api:contracts`, `i18n:client-messages`).
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "src/**/*test-utils.ts",
      "src/**/*test-utils.tsx",
      "src/test/**",
      "src/i18n/client-messages-analysis.ts",
      "src/lib/api/contracts/analysis.ts",
    ],
    rules: { "import/no-extraneous-dependencies": ["error", { devDependencies: false, optionalDependencies: false, peerDependencies: false }] },
  },
  {
    // Los códigos de Postgres se leen con `pgErrorCode` (`src/db/errors.ts`): desde drizzle-orm 0.44 el error llega
    // envuelto y `error.code` está en `cause`. Compararlo directo deja pasar la violación como un 500.
    files: ["src/**/*.ts", "src/**/*.tsx", "scripts/**/*.ts"],
    ignores: ["src/db/errors.ts", "src/app/**/route.ts"],
    rules: { "no-restricted-syntax": ["error", PG_CODE_SELECTOR, RATE_LIMIT_AWAIT_SELECTOR, HISTORY_STATE_SELECTOR, NOT_FOUND_CATCH_SELECTOR, ...ELD_SELECTORS] },
  },
  {
    // El detector y su test son los únicos que importan `eld`; el resto de la regla sigue igual.
    files: ["src/services/content-language.ts", "src/services/content-language.test.ts"],
    rules: { "no-restricted-syntax": ["error", PG_CODE_SELECTOR, RATE_LIMIT_AWAIT_SELECTOR, HISTORY_STATE_SELECTOR, NOT_FOUND_CATCH_SELECTOR] },
  },
  {
    // Los route handlers leen el cuerpo con tope (`@/lib/http/request-body`, docs/06-operations/security.md):
    // `request.json()` y compañía cargan en memoria lo que llegue, sin límite. Repite la regla de los códigos de
    // Postgres porque `no-restricted-syntax` de este bloque reemplaza la del anterior.
    files: ["src/app/**/route.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.object.name=/^(request|req)$/][callee.property.name=/^(json|text|formData|arrayBuffer|blob)$/]",
          message:
            "Leé el cuerpo con readJsonBody / readBodyText / readBodyBytes de @/lib/http/request-body: aplican un tope de tamaño.",
        },
        PG_CODE_SELECTOR,
        RATE_LIMIT_AWAIT_SELECTOR,
        ...ELD_SELECTORS,
      ],
    },
  },
];

export default eslintConfig;
