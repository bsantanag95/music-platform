import { beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import ratingsEs from "../../../messages/es/ratings.json";
import { albumHref, artistHref } from "@/lib/catalog-links";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";
import { RatingsList } from "./RatingsList";
import type { RatingsDisplay } from "./ratings-view";

// openspec: redesign-ratings-score-phase3 (modo Lista con la Ficha y la regla de la banda).

const mocks = vi.hoisted(() => ({ saveRating: vi.fn() }));
vi.mock("@/lib/api/social", () => ({ saveRating: mocks.saveRating }));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({
  CoverThumb: ({ priority }: { priority?: boolean }) => (
    <span data-testid="cover" data-priority={String(Boolean(priority))} />
  ),
}));

const t = ratingsEs;
const ARTIST_ID = "550e8400-e29b-41d4-a716-446655440099";

function entry(n: number, title: string, stars: number, detailedScore: number | null): MyRatingEntry {
  const id = `550e8400-e29b-41d4-a716-4466554400${String(n).padStart(2, "0")}`;
  return {
    id,
    targetType: "release-group",
    stars,
    detailedScore,
    updatedAt: "2026-10-01T10:00:00.000Z",
    target: { id: `${id.slice(0, -2)}9${n}`, title, coverThumbUrl: null, artistName: "Heart", artistId: ARTIST_ID, year: 1987 },
  };
}

const dreamboat = entry(1, "Dreamboat Annie", 5, null);
const little = entry(2, "Little Queen", 5, 92);
const bad = entry(3, "Bad Animals", 4.5, 86);

const ALL: RatingsDisplay = { showArtist: true, showType: true };

// La página es dueña de la lista: acá un envoltorio mínimo que actualiza en el lugar, como `MyRatingsList`.
function Harness({
  initial,
  showRank = true,
  display = ALL,
  onEdit = vi.fn(),
}: {
  initial: MyRatingEntry[];
  showRank?: boolean;
  display?: RatingsDisplay;
  onEdit?: (entry: MyRatingEntry) => void;
}) {
  const [entries, setEntries] = useState(initial);
  return (
    <RatingsList
      entries={entries}
      display={display}
      showRank={showRank}
      priorityIds={new Set([initial[0]!.id])}
      actions={{
        onEdit,
        onUpdate: (id, next) => setEntries((current) => current.map((item) => (item.id === id ? next : item))),
      }}
    />
  );
}

const rows = () => screen.getAllByTestId("rating-list-row");
const row = (title: string) => rows().find((item) => item.textContent?.includes(title))!;
const badgeOf = (title: string) => within(row(title)).getByTestId("rating-level-badge");

beforeEach(() => {
  mocks.saveRating.mockReset();
});

describe("RatingsList", () => {
  it("es una lista ordenada con una fila por valoración", () => {
    renderWithIntl(<Harness initial={[dreamboat, little, bad]} />);
    const list = screen.getByRole("list");
    expect(list.tagName).toBe("OL");
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
  });

  it("fila con puntaje: número, título enlazado, detalle, Ficha en su color, nivel y marca resaltada", () => {
    renderWithIntl(<Harness initial={[dreamboat, little, bad]} />);
    const third = row("Bad Animals");
    expect(within(third).getByTestId("rating-rank")).toHaveTextContent("3");
    expect(within(third).getByTestId("rating-rank")).toHaveAttribute("aria-hidden", "true");
    expect(within(third).getByRole("link", { name: "Bad Animals" })).toHaveAttribute(
      "href",
      albumHref("Heart", "Bad Animals", bad.target.id),
    );
    expect(within(third).getByRole("link", { name: "Heart" })).toHaveAttribute("href", artistHref("Heart", ARTIST_ID));
    expect(third).toHaveTextContent("Álbum · 1987");
    const badge = within(third).getByRole("button", { name: "Editar la nota de Bad Animals: 86, Alto" });
    expect(badge).toHaveAttribute("data-level", "high");
    expect(badge).toHaveTextContent("86");
    expect(within(third).getByTestId("rating-level-name")).toHaveTextContent(t.levels.high);
    const ticks = within(third).getByTestId("score-band-ruler").children;
    expect(ticks[5]).toHaveAttribute("data-state", "current");
  });

  it("fila sin puntaje: Ficha punteada con la banda, sin nivel y con la regla en gris", () => {
    renderWithIntl(<Harness initial={[dreamboat]} />);
    const first = row("Dreamboat Annie");
    const badge = within(first).getByRole("button", { name: "Afinar Dreamboat Annie entre 91 y 100" });
    expect(badge).toHaveAttribute("data-tuned", "false");
    expect(badge).toHaveTextContent("91–100");
    expect(within(first).queryByTestId("rating-level-name")).not.toBeInTheDocument();
    const states = Array.from(within(first).getByTestId("score-band-ruler").children).map((tick) =>
      tick.getAttribute("data-state"),
    );
    expect(states).toEqual(Array(10).fill("after"));
  });

  it("la carátula enlaza sin ser una parada de tabulación y la primera se pide con prioridad", () => {
    renderWithIntl(<Harness initial={[dreamboat, little]} />);
    const cover = within(row("Dreamboat Annie")).getByTestId("cover").closest("a")!;
    expect(cover).toHaveAttribute("tabindex", "-1");
    expect(cover).toHaveAttribute("aria-hidden", "true");
    expect(screen.getAllByTestId("cover").map((c) => c.getAttribute("data-priority"))).toEqual(["true", "false"]);
  });

  it("sin «Mejor nota» no hay número de posición", () => {
    renderWithIntl(<Harness initial={[dreamboat, little]} showRank={false} />);
    expect(screen.queryByTestId("rating-rank")).not.toBeInTheDocument();
  });

  it("no repite el artista ni el tipo que ya dice el encabezado", () => {
    renderWithIntl(<Harness initial={[bad]} display={{ showArtist: false, showType: false }} />);
    expect(within(row("Bad Animals")).queryByRole("link", { name: "Heart" })).not.toBeInTheDocument();
    expect(row("Bad Animals")).not.toHaveTextContent("Álbum");
    expect(row("Bad Animals")).toHaveTextContent("1987");
  });

  it("afinar en el lugar guarda, no reordena y devuelve el foco a la Ficha", async () => {
    mocks.saveRating.mockResolvedValue({});
    const onEdit = vi.fn();
    renderWithIntl(<Harness initial={[dreamboat, little, bad]} onEdit={onEdit} />);
    fireEvent.click(badgeOf("Dreamboat Annie"));
    // En la Lista el selector se abre debajo de la Ficha y hacia la izquierda (la Ficha está en el borde derecho).
    expect(screen.getByRole("dialog").className).toContain("right-0 top-full");
    fireEvent.click(screen.getByRole("button", { name: "94" }));

    await waitFor(() =>
      expect(mocks.saveRating).toHaveBeenCalledWith("release-group", dreamboat.target.id, { stars: 5, detailedScore: 94 }),
    );
    await waitFor(() => expect(badgeOf("Dreamboat Annie")).toHaveAttribute("data-tuned", "true"));
    expect(badgeOf("Dreamboat Annie")).toHaveAttribute("data-level", "veryHigh");
    expect(badgeOf("Dreamboat Annie")).toHaveFocus();
    expect(rows().map((item) => within(item).getByTestId("rating-rank").textContent)).toEqual(["1", "2", "3"]);
    expect(rows()[0]).toHaveTextContent("Dreamboat Annie");
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("la Ficha con puntaje abre el diálogo con la entrada", () => {
    const onEdit = vi.fn();
    renderWithIntl(<Harness initial={[bad]} onEdit={onEdit} />);
    fireEvent.click(badgeOf("Bad Animals"));
    expect(onEdit).toHaveBeenCalledWith(bad);
  });

  it("elegir las mismas estrellas no guarda nada", () => {
    renderWithIntl(<Harness initial={[bad]} />);
    fireEvent.click(screen.getByRole("radio", { name: "4,5 estrellas" }));
    expect(mocks.saveRating).not.toHaveBeenCalled();
  });

  it("cambiar a estrellas incoherentes guarda sin puntaje y lo avisa", async () => {
    mocks.saveRating.mockResolvedValue({});
    renderWithIntl(<Harness initial={[bad]} />);
    fireEvent.click(within(row("Bad Animals")).getByRole("radio", { name: "5,0 estrellas" }));

    await waitFor(() =>
      expect(mocks.saveRating).toHaveBeenCalledWith("release-group", bad.target.id, { stars: 5, detailedScore: undefined }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Se quitó el puntaje 86");
    expect(badgeOf("Bad Animals")).toHaveAttribute("data-tuned", "false");
  });

  it("si cambiar las estrellas falla, avisa y se puede reintentar", async () => {
    mocks.saveRating.mockRejectedValueOnce(new Error("red")).mockResolvedValue({});
    renderWithIntl(<Harness initial={[bad]} />);
    fireEvent.click(screen.getByRole("radio", { name: "5,0 estrellas" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(t.saveError);
    expect(screen.getByRole("radio", { name: "4,5 estrellas" })).toBeChecked();

    fireEvent.click(screen.getByRole("radio", { name: "4,0 estrellas" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("radio", { name: "4,0 estrellas" })).toBeChecked());
  });

  it("las estrellas de la fila llevan su leyenda", () => {
    renderWithIntl(<Harness initial={[bad]} />);
    expect(screen.getByRole("group", { name: "Estrellas de Bad Animals" })).toBeInTheDocument();
  });
});
