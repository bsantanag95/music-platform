// Parte pura del orquestador de las pruebas de carga (scripts/load/run.ts): argumentos, carpeta de resultados y lectura de
// las métricas en formato de texto de Prometheus que expone `/api/metrics`.

export const SCENARIOS = ["smoke", "load", "stress", "spike", "soak"] as const;
export type Scenario = (typeof SCENARIOS)[number];

export type RunCommand = { kind: "setup"; reset: boolean } | { kind: "run"; scenario: Scenario } | { kind: "error"; message: string };

const USAGE =
  "Uso: pnpm run load -- <escenario> | --setup [--reset]\n" +
  `Escenarios: ${SCENARIOS.join(", ")}. Empieza por smoke; --setup crea la base dedicada y la siembra (LOAD_SCALE=s|m).`;

export function parseRunArgs(argv: readonly string[]): RunCommand {
  // `pnpm run load -- smoke` deja un `--` suelto delante según la versión de pnpm: se ignora.
  const args = argv.filter((arg) => arg !== "--");
  if (args.includes("--setup")) return { kind: "setup", reset: args.includes("--reset") };
  const positional = args.filter((arg) => !arg.startsWith("-"));
  if (positional.length !== 1) return { kind: "error", message: USAGE };
  const scenario = positional[0]!;
  if (!(SCENARIOS as readonly string[]).includes(scenario)) {
    return { kind: "error", message: `Escenario desconocido: "${scenario}".\n${USAGE}` };
  }
  return { kind: "run", scenario: scenario as Scenario };
}

/** Carpeta de una corrida: `<escenario>-<AAAAMMDD-HHMMSS>` en UTC, que ordena bien por nombre. */
export function resultDirName(scenario: Scenario, startedAt: Date): string {
  const stamp = startedAt.toISOString().replace(/\.\d{3}Z$/, "").replace(/[-:]/g, "").replace("T", "-");
  return `${scenario}-${stamp}`;
}

export interface MetricSample {
  name: string;
  labels: Record<string, string>;
  value: number;
}

const SAMPLE_LINE = /^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{(.*)\})?\s+(\S+)/;
const LABEL = /([a-zA-Z_][a-zA-Z0-9_]*)="((?:[^"\\]|\\.)*)"/g;

/**
 * Lee el texto de Prometheus. Sin las cubetas de los histogramas (`_bucket`), que multiplican el tamaño por doce: la
 * latencia por ruta se reconstruye con `_sum` / `_count` entre dos lecturas, y los percentiles los da k6.
 */
export function parseMetricsText(text: string): MetricSample[] {
  const samples: MetricSample[] = [];
  for (const line of text.split("\n")) {
    if (line === "" || line.startsWith("#")) continue;
    const match = SAMPLE_LINE.exec(line);
    if (!match) continue;
    const [, name, rawLabels, rawValue] = match;
    if (name!.endsWith("_bucket")) continue;
    const value = Number(rawValue);
    if (Number.isNaN(value)) continue;
    const labels: Record<string, string> = {};
    for (const label of (rawLabels ?? "").matchAll(LABEL)) labels[label[1]!] = label[2]!.replace(/\\(.)/g, "$1");
    samples.push({ name: name!, labels, value });
  }
  return samples;
}
