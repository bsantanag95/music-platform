import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Cumplimiento de "Pantalla de error de ruta común" (openspec: add-error-report-link): toda pantalla de error de
// ruta usa `RouteError`, así ninguna se queda sin la forma de avisar del fallo.

const APP = path.resolve(process.cwd(), "src", "app");

const errorScreens = readdirSync(APP, { recursive: true, encoding: "utf8" }).filter(
  (file) => path.basename(file) === "error.tsx",
);

describe("pantallas de error de ruta", () => {
  it("se encuentran", () => {
    expect(errorScreens.length).toBeGreaterThan(0);
  });

  it.each(errorScreens)("%s usa RouteError", (file) => {
    const source = readFileSync(path.join(APP, file), "utf8");
    expect(source).toContain('from "@/components/ui/RouteError"');
    expect(source).toContain("<RouteError {...props} />");
  });
});
