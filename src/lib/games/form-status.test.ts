import { describe, expect, it } from "vitest";
import { versusStatus } from "./form-status";

const draft = { sides: { a: 8, b: 6 }, crossings: 6, title: "Uno contra Dos" };

describe("versusStatus en vivo (add-versus-live)", () => {
  it("dice cuándo termina, y a tu ritmo no", () => {
    expect(versusStatus(draft)).toMatchObject({ ok: true, message: "versus" });
    expect(versusStatus({ ...draft, start: "ok" })).toMatchObject({ ok: true, message: "versusLive", values: { crossings: 6 } });
  });
  it("sin un inicio válido no se publica", () => {
    expect(versusStatus({ ...draft, start: "missing" })).toMatchObject({ ok: false, field: "start", message: "start" });
    expect(versusStatus({ ...draft, start: "range" })).toMatchObject({ ok: false, field: "start", message: "startRange" });
  });
});
