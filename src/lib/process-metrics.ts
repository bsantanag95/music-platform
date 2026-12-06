import { monitorEventLoopDelay, type IntervalHistogram } from "node:perf_hooks";
import { registerCollectedCounter, registerGauge } from "./metrics";
import { isShuttingDown } from "./shutdown";

// Métricas del proceso Node (ADR 0071): memoria, CPU y retraso del event loop. Las mismas que publica `prom-client` con
// los nombres habituales, para que los paneles y alertas estándar de Grafana funcionen sin traducir. El retraso del event
// loop es la señal de CPU saturada que importa en Node: con el hilo ocupado, todas las peticiones esperan.

const WINDOW_MS = 60_000;
const INSTALLED_KEY = Symbol.for("music-platform.process-metrics");

/** Registra las métricas del proceso una sola vez por proceso (lo llama `instrumentation.ts`). */
export function installProcessMetrics(): void {
  const holder = globalThis as { [INSTALLED_KEY]?: boolean };
  if (holder[INSTALLED_KEY]) return;
  holder[INSTALLED_KEY] = true;

  const startTimeSeconds = Math.round(Date.now() / 1000 - process.uptime());
  registerGauge("process_start_time_seconds", "Inicio del proceso, en segundos desde la época Unix.", "process", () => [
    { labels: {}, value: startTimeSeconds },
  ]);
  registerGauge("process_resident_memory_bytes", "Memoria residente del proceso (RSS).", "process", () => [
    { labels: {}, value: process.memoryUsage.rss() },
  ]);
  registerGauge("nodejs_heap_size_used_bytes", "Heap de V8 en uso.", "process", () => [
    { labels: {}, value: process.memoryUsage().heapUsed },
  ]);
  registerGauge("nodejs_heap_size_total_bytes", "Heap de V8 reservado.", "process", () => [
    { labels: {}, value: process.memoryUsage().heapTotal },
  ]);
  registerCollectedCounter("process_cpu_seconds_total", "Tiempo de CPU del proceso (usuario + sistema).", "process", () => {
    const { user, system } = process.cpuUsage();
    return [{ labels: {}, value: (user + system) / 1e6 }];
  });

  // Ventana de un minuto: el percentil que se publica es el del último minuto, no el de toda la vida del proceso.
  const delay: IntervalHistogram = monitorEventLoopDelay({ resolution: 20 });
  delay.enable();
  const reset = setInterval(() => delay.reset(), WINDOW_MS);
  reset.unref();
  registerGauge(
    "nodejs_eventloop_delay_seconds",
    "Retraso del event loop en el último minuto, por percentil.",
    "process",
    () => {
      if (delay.count === 0) return [];
      return [
        { labels: { quantile: "0.5" }, value: delay.percentile(50) / 1e9 },
        { labels: { quantile: "0.99" }, value: delay.percentile(99) / 1e9 },
        { labels: { quantile: "1" }, value: delay.max / 1e9 },
      ];
    },
  );

  registerGauge("app_shutting_down", "1 mientras la instancia drena ante SIGTERM (ADR 0069).", "process", () => [
    { labels: {}, value: isShuttingDown() ? 1 : 0 },
  ]);
}
