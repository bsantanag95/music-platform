import { afterEach, describe, expect, it } from "vitest";
import {
  defineCounter,
  defineHistogram,
  registerCollectedCounter,
  registerGauge,
  renderMetrics,
  resetMetricsForTests,
} from "./metrics";

afterEach(() => resetMetricsForTests());

describe("registro de métricas", () => {
  it("expone contadores con HELP, TYPE y etiquetas ordenadas", () => {
    const counter = defineCounter("demo_requests_total", "Peticiones de prueba.");
    counter.inc({ status: "200", method: "GET" });
    counter.inc({ method: "GET", status: "200" }, 2);
    counter.inc({ method: "POST", status: "500" });

    const text = renderMetrics();
    expect(text).toContain("# HELP demo_requests_total Peticiones de prueba.");
    expect(text).toContain("# TYPE demo_requests_total counter");
    expect(text).toContain('demo_requests_total{method="GET",status="200"} 3');
    expect(text).toContain('demo_requests_total{method="POST",status="500"} 1');
  });

  it("definir dos veces el mismo nombre devuelve la misma serie (cada paquete de Next define la suya)", () => {
    defineCounter("demo_total", "Demo.").inc();
    defineCounter("demo_total", "Demo.").inc();
    expect(renderMetrics()).toContain("demo_total 2");
  });

  it("rechaza redefinir un nombre con otro tipo y nombres inválidos", () => {
    defineCounter("demo_total", "Demo.");
    expect(() => defineHistogram("demo_total", "Demo.")).toThrow(/ya existe/);
    expect(() => defineCounter("demo-total", "Demo.")).toThrow(/inválido/);
  });

  it("acumula los histogramas por cubeta, con +Inf, suma y cuenta", () => {
    const histogram = defineHistogram("demo_seconds", "Duración.", [0.1, 1]);
    histogram.observe({ route: "/a" }, 0.05);
    histogram.observe({ route: "/a" }, 0.5);
    histogram.observe({ route: "/a" }, 3);

    const text = renderMetrics();
    expect(text).toContain('demo_seconds_bucket{route="/a",le="0.1"} 1');
    expect(text).toContain('demo_seconds_bucket{route="/a",le="1"} 2');
    expect(text).toContain('demo_seconds_bucket{route="/a",le="+Inf"} 3');
    expect(text).toContain('demo_seconds_sum{route="/a"} 3.55');
    expect(text).toContain('demo_seconds_count{route="/a"} 3');
  });

  it("calcula los medidores al leer y un medidor que falla no tumba el resto", () => {
    let depth = 1;
    registerGauge("demo_queue", "Cola.", "a", () => [{ labels: { service: "a" }, value: depth }]);
    registerGauge("demo_queue", "Cola.", "b", () => {
      throw new Error("sin datos");
    });
    registerCollectedCounter("demo_cpu_seconds_total", "CPU.", "process", () => [{ labels: {}, value: 1.5 }]);
    depth = 4;

    const text = renderMetrics();
    expect(text).toContain('demo_queue{service="a"} 4');
    expect(text).toContain("# TYPE demo_cpu_seconds_total counter");
    expect(text).toContain("demo_cpu_seconds_total 1.5");
  });

  it("escapa comillas, barras y saltos de línea en las etiquetas", () => {
    defineCounter("demo_total", "Demo.").inc({ route: 'a"b\\c\nd' });
    expect(renderMetrics()).toContain('demo_total{route="a\\"b\\\\c\\nd"} 1');
  });
});
