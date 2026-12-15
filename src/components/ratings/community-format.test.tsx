import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { AlbumCommunityText, CommunityFormatSwitch, CommunityStat } from "./community-format";

function installStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    },
  });
  return map;
}

afterEach(() => installStorage());

describe("formato compartido de la nota de la comunidad", () => {
  beforeEach(() => installStorage());

  it("un solo selector cambia a la vez todas las cifras de la página", () => {
    renderWithIntl(
      <>
        <CommunityFormatSwitch />
        <p data-testid="a"><CommunityStat averageStars={4.25} score={91} /></p>
        <p data-testid="b"><CommunityStat averageStars={3.5} score={78} /></p>
      </>,
    );
    expect(screen.getByTestId("a")).toHaveTextContent("★ 4,3");
    fireEvent.click(screen.getByRole("button", { name: "1–100" }));
    expect(screen.getByTestId("a")).toHaveTextContent("91");
    expect(screen.getByTestId("a")).not.toHaveTextContent("★");
    expect(screen.getByTestId("b")).toHaveTextContent("78");
    expect(screen.getByTestId("a")).toHaveTextContent("Nota de la comunidad: 91 sobre 100");
  });

  it("lee el formato guardado después de hidratar", async () => {
    installStorage({ "community-rating-format": "score" });
    renderWithIntl(<p data-testid="a"><CommunityStat averageStars={4.25} score={91} /></p>);
    expect(await screen.findByText("91", { selector: "[aria-hidden]" })).toBeInTheDocument();
  });

  it("recuerda la elección en el navegador", () => {
    const storage = installStorage();
    renderWithIntl(<CommunityFormatSwitch />);
    fireEvent.click(screen.getByRole("button", { name: "1–100" }));
    expect(storage.get("community-rating-format")).toBe("score");
  });

  it("sin nota (bajo el umbral del disco) la tarjeta cae a estrellas", () => {
    installStorage({ "community-rating-format": "score" });
    renderWithIntl(
      <>
        <CommunityFormatSwitch />
        <p data-testid="a"><CommunityStat averageStars={4.25} score={null} /></p>
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "1–100" }));
    expect(screen.getByTestId("a")).toHaveTextContent("★ 4,3");
  });
});

describe("AlbumCommunityText", () => {
  beforeEach(() => installStorage());

  it("estrellas por defecto y, en 1–100, la nota con la cantidad", () => {
    renderWithIntl(
      <>
        <CommunityFormatSwitch />
        <p data-testid="t"><AlbumCommunityText average={4.3} score={88} count={12} /></p>
      </>,
    );
    expect(screen.getByTestId("t")).toHaveTextContent("★ 4,3 · 12");
    fireEvent.click(screen.getByRole("button", { name: "1–100" }));
    expect(screen.getByTestId("t")).toHaveTextContent("88 · 12");
    expect(screen.getByTestId("t")).not.toHaveTextContent("★");
  });

  it("no dibuja nada sin media", () => {
    renderWithIntl(<p data-testid="t"><AlbumCommunityText average={null} score={null} count={3} /></p>);
    expect(screen.getByTestId("t")).toBeEmptyDOMElement();
  });
});
