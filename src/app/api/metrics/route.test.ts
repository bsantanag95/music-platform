import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";
import { defineCounter, resetMetricsForTests } from "@/lib/metrics";
import { metricsAccess } from "@/lib/metrics-auth";

const TOKEN = "t".repeat(40);
const original = process.env.METRICS_TOKEN;

afterEach(() => {
  if (original === undefined) delete process.env.METRICS_TOKEN;
  else process.env.METRICS_TOKEN = original;
  resetMetricsForTests();
});

const call = (authorization?: string) =>
  GET(new NextRequest("http://localhost/api/metrics", authorization ? { headers: { authorization } } : {}));

describe("GET /api/metrics", () => {
  it("sin METRICS_TOKEN la ruta no existe", async () => {
    delete process.env.METRICS_TOKEN;
    expect((await call(`Bearer ${TOKEN}`)).status).toBe(404);
  });

  it("con un token demasiado corto tampoco se expone", async () => {
    process.env.METRICS_TOKEN = "corto";
    expect((await call("Bearer corto")).status).toBe(404);
  });

  it("sin el token correcto responde 401", async () => {
    process.env.METRICS_TOKEN = TOKEN;
    expect((await call()).status).toBe(401);
    expect((await call(`Bearer ${"x".repeat(40)}`)).status).toBe(401);
  });

  it("con el token devuelve el texto de Prometheus sin caché", async () => {
    process.env.METRICS_TOKEN = TOKEN;
    defineCounter("demo_total", "Demo.").inc();
    const response = await call(`Bearer ${TOKEN}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/plain; version=0.0.4");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toContain("demo_total 1");
  });
});

describe("metricsAccess", () => {
  it("acepta el esquema Bearer sin distinguir mayúsculas", () => {
    expect(metricsAccess(`bearer ${TOKEN}`, TOKEN)).toBe("granted");
    expect(metricsAccess(`Basic ${TOKEN}`, TOKEN)).toBe("denied");
  });
});
