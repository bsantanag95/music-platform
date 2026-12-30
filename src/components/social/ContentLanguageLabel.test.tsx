import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { userTextProps } from "@/lib/user-text";
import { ContentLanguageLabel } from "./ContentLanguageLabel";

const show = (language: string | null, locale = "es") =>
  render(
    <NextIntlClientProvider locale={locale} messages={{}}>
      <ContentLanguageLabel language={language} />
    </NextIntlClientProvider>,
  );

describe("ContentLanguageLabel", () => {
  it("muestra el idioma, escrito en sí mismo, si difiere del de la interfaz", () => {
    show("pt");
    expect(screen.getByText("português")).toHaveAttribute("lang", "pt");
  });

  it("no depende de los datos de idioma del navegador, que no siempre incluyen el gallego", () => {
    const spy = vi.spyOn(Intl.DisplayNames.prototype, "of").mockReturnValue("gallego");
    show("gl");
    expect(screen.getByText("galego")).toBeInTheDocument();
    spy.mockRestore();
  });

  it("no muestra nada con el mismo idioma o sin idioma conocido", () => {
    expect(show("es").container).toBeEmptyDOMElement();
    expect(show(null).container).toBeEmptyDOMElement();
    expect(show("en", "en").container).toBeEmptyDOMElement();
  });
});

describe("userTextProps", () => {
  it("sin idioma conocido no deja heredar el de la página", () => {
    expect(userTextProps(null)).toEqual({ lang: "", dir: "auto" });
    expect(userTextProps("fr")).toEqual({ lang: "fr", dir: "auto" });
  });
});
