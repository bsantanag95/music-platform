import { describe, expect, it } from "vitest";
import { assertAccurate } from "./accuracy";

describe("aciertos mínimos para publicar", () => {
  it("publica en el mínimo y no por debajo, en ninguna de las dos listas", () => {
    expect(() => assertAccurate({ artists: 47, albums: 26 })).not.toThrow();
    expect(() => assertAccurate({ artists: 46, albums: 29 })).toThrow("no se publica");
    expect(() => assertAccurate({ artists: 50, albums: 15 })).toThrow("no se publica");
  });
});
