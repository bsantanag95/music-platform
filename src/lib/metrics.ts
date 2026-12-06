// Métricas del proceso en formato de texto de Prometheus (docs/06-operations/observability.md, ADR 0071). Sin
// dependencias: contadores, histogramas y medidores que se calculan al pedir `/api/metrics`. Las lee un Prometheus o un
// agente compatible (Grafana Alloy, Grafana Cloud, Better Stack); la app no empuja nada a ningún lado.
//
// El registro vive en `globalThis`: `instrumentation.ts` y cada ruta se empaquetan por separado y cada paquete tiene su
// propia copia de este módulo, así que un `Map` del módulo dejaría las cuentas repartidas.
//
// Etiquetas: solo valores de un conjunto pequeño y conocido (método, plantilla de ruta, estado, servicio). Nunca un id,
// un nombre de usuario ni una URL concreta: cada valor distinto es una serie nueva en la base de métricas.

export type Labels = Readonly<Record<string, string>>;

interface Sample {
  labels: Labels;
  value: number;
}

interface HistogramSeries {
  labels: Labels;
  /** Cuenta acumulada por cubeta (`le`), en el orden de `buckets`. */
  bucketCounts: number[];
  count: number;
  sum: number;
}

type Metric =
  | { type: "counter"; help: string; series: Map<string, Sample> }
  | { type: "histogram"; help: string; buckets: readonly number[]; series: Map<string, HistogramSeries> }
  | { type: "gauge"; help: string; collectors: Map<string, () => Sample[]> }
  | { type: "counter-collected"; help: string; collectors: Map<string, () => Sample[]> };

interface Registry {
  metrics: Map<string, Metric>;
}

const REGISTRY_KEY = Symbol.for("music-platform.metrics");

function registry(): Registry {
  const holder = globalThis as { [REGISTRY_KEY]?: Registry };
  holder[REGISTRY_KEY] ??= { metrics: new Map() };
  return holder[REGISTRY_KEY];
}

/** Cubetas de latencia en segundos: de 5 ms a 30 s, densas donde está el p95 de una página (100 ms a 2 s). */
export const LATENCY_BUCKETS_SECONDS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30] as const;

const NAME = /^[a-zA-Z_:][a-zA-Z0-9_:]*$/;

function seriesKey(labels: Labels): string {
  return Object.keys(labels)
    .sort()
    .map((key) => `${key}=${labels[key]}`)
    .join(",");
}

function define<T extends Metric["type"]>(name: string, type: T, create: () => Extract<Metric, { type: T }>) {
  if (!NAME.test(name)) throw new Error(`Nombre de métrica inválido: ${name}`);
  const metrics = registry().metrics;
  const existing = metrics.get(name);
  if (existing) {
    if (existing.type !== type) throw new Error(`La métrica ${name} ya existe como ${existing.type}`);
    return existing as Extract<Metric, { type: T }>;
  }
  const metric = create();
  metrics.set(name, metric);
  return metric;
}

export interface Counter {
  inc(labels?: Labels, by?: number): void;
}

/** Contador que solo sube. Definirlo dos veces con el mismo nombre devuelve el mismo. */
export function defineCounter(name: string, help: string): Counter {
  const metric = define(name, "counter", () => ({ type: "counter", help, series: new Map() }));
  return {
    inc(labels = {}, by = 1) {
      const key = seriesKey(labels);
      const sample = metric.series.get(key);
      if (sample) sample.value += by;
      else metric.series.set(key, { labels, value: by });
    },
  };
}

export interface Histogram {
  observe(labels: Labels, value: number): void;
}

/** Histograma de cubetas fijas (por defecto, latencias en segundos). */
export function defineHistogram(
  name: string,
  help: string,
  buckets: readonly number[] = LATENCY_BUCKETS_SECONDS,
): Histogram {
  const metric = define(name, "histogram", () => ({ type: "histogram", help, buckets, series: new Map() }));
  return {
    observe(labels, value) {
      const key = seriesKey(labels);
      let series = metric.series.get(key);
      if (!series) {
        series = { labels, bucketCounts: metric.buckets.map(() => 0), count: 0, sum: 0 };
        metric.series.set(key, series);
      }
      metric.buckets.forEach((bound, index) => {
        if (value <= bound) series.bucketCounts[index] = (series.bucketCounts[index] ?? 0) + 1;
      });
      series.count += 1;
      series.sum += value;
    },
  };
}

/**
 * Medidor que se calcula al leer las métricas (profundidad de una cola, memoria). `id` distingue a varias fuentes del
 * mismo medidor (una por cola); registrar otra vez el mismo `id` reemplaza la función.
 */
export function registerGauge(name: string, help: string, id: string, collect: () => Sample[]): void {
  const metric = define(name, "gauge", () => ({ type: "gauge", help, collectors: new Map() }));
  metric.collectors.set(id, collect);
}

/** Como `registerGauge`, para un total que solo sube y que ya lleva otro (el tiempo de CPU del proceso). */
export function registerCollectedCounter(name: string, help: string, id: string, collect: () => Sample[]): void {
  const metric = define(name, "counter-collected", () => ({ type: "counter-collected", help, collectors: new Map() }));
  metric.collectors.set(id, collect);
}

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/"/g, '\\"');
}

function formatLabels(labels: Labels, extra?: [string, string]): string {
  const pairs = Object.keys(labels)
    .sort()
    .map((key) => `${key}="${escapeLabel(labels[key] ?? "")}"`);
  if (extra) pairs.push(`${extra[0]}="${escapeLabel(extra[1])}"`);
  return pairs.length === 0 ? "" : `{${pairs.join(",")}}`;
}

function formatNumber(value: number): string {
  if (Number.isNaN(value)) return "NaN";
  if (value === Number.POSITIVE_INFINITY) return "+Inf";
  if (value === Number.NEGATIVE_INFINITY) return "-Inf";
  return String(value);
}

/** Todas las métricas en el formato de exposición de texto 0.0.4 de Prometheus. */
export function renderMetrics(): string {
  const lines: string[] = [];
  const names = [...registry().metrics.keys()].sort();
  for (const name of names) {
    const metric = registry().metrics.get(name)!;
    lines.push(`# HELP ${name} ${metric.help.replace(/\\/g, "\\\\").replace(/\n/g, "\\n")}`);
    lines.push(`# TYPE ${name} ${metric.type === "counter-collected" ? "counter" : metric.type}`);
    if (metric.type === "counter") {
      for (const sample of metric.series.values()) {
        lines.push(`${name}${formatLabels(sample.labels)} ${formatNumber(sample.value)}`);
      }
    } else if (metric.type === "histogram") {
      for (const series of metric.series.values()) {
        metric.buckets.forEach((bound, index) => {
          lines.push(`${name}_bucket${formatLabels(series.labels, ["le", formatNumber(bound)])} ${series.bucketCounts[index]}`);
        });
        lines.push(`${name}_bucket${formatLabels(series.labels, ["le", "+Inf"])} ${series.count}`);
        lines.push(`${name}_sum${formatLabels(series.labels)} ${formatNumber(series.sum)}`);
        lines.push(`${name}_count${formatLabels(series.labels)} ${series.count}`);
      }
    } else {
      for (const collect of metric.collectors.values()) {
        let samples: Sample[];
        try {
          samples = collect();
        } catch {
          // Un medidor que falla no tumba el resto de la página de métricas.
          continue;
        }
        for (const sample of samples) lines.push(`${name}${formatLabels(sample.labels)} ${formatNumber(sample.value)}`);
      }
    }
  }
  return lines.join("\n") + "\n";
}

/**
 * Vacía los valores y los medidores, pero conserva las definiciones: los módulos guardan su contador al cargarse y
 * borrarlo los dejaría escribiendo en uno que ya no se publica. Solo para tests.
 */
export function resetMetricsForTests(): void {
  for (const metric of registry().metrics.values()) {
    if (metric.type === "counter" || metric.type === "histogram") metric.series.clear();
    else metric.collectors.clear();
  }
}
