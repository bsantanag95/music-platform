import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { RatingsScale } from "./RatingsScale";
import type { MyRatingsScaleFacet } from "@/lib/api/schemas/my-ratings";

// openspec: redesign-ratings-score-phase2 (my-ratings-view-modes, «Tu escala con media, regla y niveles»).

const LEVELS = { veryHigh: 0, high: 0, upperMid: 0, mid: 0, lowerMid: 0, low: 0, veryLow: 0 };

// Escenario del spec: puntajes 99, 86, 86 y 72 y dos valoraciones de 3★ sin puntaje.
const SPEC_SCALE: MyRatingsScaleFacet = {
  scores: [
    { value: 72, count: 1 },
    { value: 86, count: 2 },
    { value: 99, count: 1 },
  ],
  levels: { ...LEVELS, veryHigh: 1, high: 2, upperMid: 1, lowerMid: 2 },
  untuned: 2,
};

function renderScale(
  scale: MyRatingsScaleFacet = SPEC_SCALE,
  extra: { total?: number; narrowed?: boolean } = {},
) {
  const onOpenTray = vi.fn();
  renderWithIntl(
    <RatingsScale
      total={extra.total ?? 6}
      counts={{ "release-group": 4, recording: 2 }}
      narrowed={extra.narrowed ?? false}
      scale={scale}
      onOpenTray={onOpenTray}
      trayId="tray"
    />,
  );
  return { onOpenTray };
}

describe("RatingsScale", () => {
  it("ver la escala: media en el color de su nivel, mediana, rango, marcas y leyenda", () => {
    renderScale();
    const mean = screen.getByTestId("scale-mean");
    expect(mean).toHaveTextContent("Tu puntaje medio: 86 de 100, Alto");
    expect(mean).toHaveTextContent("mediana 86 · rango 72–99");
    expect(mean.querySelector("[data-level]")).toHaveAttribute("data-level", "high");
    expect(mean.querySelector("[data-level]")).toHaveStyle({ backgroundColor: "#86c96a" });

    const ticks = screen.getAllByTestId("scale-tick");
    expect(ticks.map((tick) => tick.dataset.value)).toEqual(["72", "86", "99"]);
    // La marca del valor más usado es la más alta.
    expect(parseInt(ticks[1]!.style.height)).toBeGreaterThan(parseInt(ticks[0]!.style.height));
    expect(screen.getByTestId("scale-mean-line").style.left).toBe("85.5%");

    const legend = screen.getByRole("list", { name: "Niveles" });
    const items = within(legend).getAllByRole("listitem");
    expect(items.map((item) => item.dataset.level)).toEqual([
      "veryLow", "low", "lowerMid", "mid", "upperMid", "high", "veryHigh",
    ]);
    expect(items[2]).toHaveTextContent("Medio bajo, de 51 a 60: 2 valoraciones");
    expect(items[0]).toHaveTextContent("Muy bajo, de 1 a 20: ninguna valoración");
    // Un nivel vacío apaga su barra, no su texto: con opacidad encima no llegaba al contraste mínimo.
    expect(items[0]!.firstElementChild!.className).toContain("opacity-45");
    expect(items[0]!.className).not.toContain("opacity");
    expect(screen.getByRole("button", { name: "2 sin afinar" })).toBeInTheDocument();
  });

  it("la regla no se anuncia", () => {
    renderScale();
    expect(screen.getByTestId("scale-ruler")).toHaveAttribute("aria-hidden", "true");
  });

  it("sin puntajes dice «Aún sin puntajes», sin cuadro de color ni línea de media", () => {
    renderScale({ scores: [], levels: { ...LEVELS, veryHigh: 3 }, untuned: 3 }, { total: 3 });
    expect(screen.getByTestId("scale-mean")).toHaveTextContent("Aún sin puntajes");
    expect(screen.getByTestId("scale-mean").querySelector("[data-level]")).toBeNull();
    expect(screen.queryByTestId("scale-mean-line")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "3 sin afinar" })).toBeInTheDocument();
  });

  it("el contador abre la bandeja", () => {
    const { onOpenTray } = renderScale();
    const button = screen.getByRole("button", { name: "2 sin afinar" });
    expect(button).toHaveAttribute("aria-controls", "tray");
    fireEvent.click(button);
    expect(onOpenTray).toHaveBeenCalledTimes(1);
  });

  it("sin pendientes no hay contador", () => {
    renderScale({ ...SPEC_SCALE, untuned: 0 });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("con filtros indica que describe esos resultados y cuenta resultados", () => {
    renderScale(SPEC_SCALE, { narrowed: true });
    expect(screen.getByRole("region", { name: "Tu escala" })).toHaveTextContent("De estos resultados");
    expect(screen.getByTestId("ratings-counts")).toHaveTextContent("6 resultados");
  });

  it("sin valoraciones en el conjunto queda solo la fila de contadores", () => {
    renderScale({ scores: [], levels: LEVELS, untuned: 0 }, { total: 0, narrowed: true });
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(screen.getByTestId("ratings-counts")).toHaveTextContent("Ningún resultado");
  });

  it("no hay histograma ni promedio de estrellas", () => {
    renderScale();
    expect(screen.queryByRole("group", { name: "Filtrar por estrellas" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Promedio/)).not.toBeInTheDocument();
  });
});
