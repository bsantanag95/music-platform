import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { CollectionObject, CollectionSilhouette } from "./CollectionObject";

vi.mock("@/components/catalog/CoverThumb", () => ({
  CoverThumb: ({ cover }: { cover: string | null }) => <span data-cover={cover ?? "disco"} />,
}));

function draw(props: Partial<Parameters<typeof CollectionObject>[0]> = {}) {
  const { container } = renderWithIntl(
    <CollectionObject format="vinyl" attributes={[]} cover="/tapa.jpg" {...props} />,
  );
  return container.querySelector<HTMLElement>("[data-object]")!;
}

describe("CollectionObject", () => {
  it.each(["vinyl", "cd", "cassette", "other"] as const)("dibuja la forma de %s y es decorativo", (format) => {
    const object = draw({ format });
    expect(object.dataset.object).toBe(format);
    expect(object).toHaveAttribute("aria-hidden", "true");
    expect(object.textContent).toBe("");
  });

  it("el disco de un vinilo de color es distinto del común", () => {
    expect(draw().dataset.disc).toBe("plain");
    expect(draw({ attributes: ["colored-vinyl"] }).dataset.disc).toBe("color");
  });

  it("un picture disc lleva la carátula también en el disco", () => {
    const object = draw({ attributes: ["picture-disc"] });
    expect(object.dataset.disc).toBe("picture");
    expect(object.querySelectorAll('[data-cover="/tapa.jpg"]')).toHaveLength(2);
  });

  it("sin carátula usa la silueta de respaldo, una sola vez", () => {
    const object = draw({ attributes: ["picture-disc"], cover: null });
    expect(object.querySelectorAll('[data-cover="disco"]')).toHaveLength(1);
  });

  it("la pegatina dice el primer atributo y cuántos más hay", () => {
    expect(draw({ attributes: ["limited-edition", "numbered"] })).toHaveTextContent("Edición limitada +1");
  });

  it("un atributo de vinilo en un CD no llega a la pegatina", () => {
    expect(draw({ format: "cd", attributes: ["colored-vinyl"] }).textContent).toBe("");
  });
});

describe("CollectionSilhouette", () => {
  it.each([["vinyl"], ["cd"], ["cassette"], ["other"]] as const)("dibuja la forma de %s sin disco ni pegatina", (format) => {
    const { container } = renderWithIntl(<CollectionSilhouette format={format} cover={null} />);
    const shape = container.querySelector(`[data-silhouette=${format}]`)!;
    expect(shape.className).toContain("border-dashed");
    expect(container.querySelector("[data-disc]")).toBeNull();
    expect(container).toHaveTextContent("");
  });

  it("sin formato usa una funda neutra", () => {
    const { container } = renderWithIntl(<CollectionSilhouette format={null} cover={null} />);
    expect(container.querySelector("[data-silhouette=any]")).not.toBeNull();
  });
});
