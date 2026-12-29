import { expect, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { CROSS_SOUNDS, crossKey, parseCross } from "./cross-params";

// `?cruce=` va y vuelve sin perder nada (openspec: redesign-explore-cross-phase1): la dirección compartida abre el cruce que se veía.
const cross = fc.record({
  sound: fc.constantFrom(...CROSS_SOUNDS),
  decade: fc.option(fc.integer({ min: 180, max: 210 }).map((n) => n * 10), { nil: null }),
});

it("leer la clave de un cruce devuelve el mismo cruce", () => {
  assertProperty(
    fc.property(cross, (value) => {
      expect(parseCross(crossKey(value))).toEqual(value);
    }),
  );
});

it("cualquier texto se lee como un cruce que vuelve a escribirse igual, o no se lee", () => {
  assertProperty(
    fc.property(fc.oneof(fc.string(), cross.map((value) => `${crossKey(value)}0`), cross.map((value) => `0${crossKey(value)}`)), (value) => {
      const parsed = parseCross(value);
      if (parsed) expect(crossKey(parsed)).toBe(value);
    }),
  );
});
