import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import ratingsEs from "../../../messages/es/ratings.json";
import type { MyRatingEntry, MyRatingsListResponse } from "@/lib/api/schemas/my-ratings";
import { TuneTray } from "./TuneTray";

// openspec: redesign-ratings-score-phase2 (bandeja «Por afinar»).

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: () => <span data-testid="cover" /> }));

const mocks = vi.hoisted(() => ({ getMyRatings: vi.fn(), saveRating: vi.fn() }));
vi.mock("@/lib/api/ratings", () => ({ getMyRatings: mocks.getMyRatings }));
vi.mock("@/lib/api/social", () => ({ saveRating: mocks.saveRating }));

const t = ratingsEs;

function entry(n: number, title: string, stars: number): MyRatingEntry {
  const id = `550e8400-e29b-41d4-a716-4466554400${String(n).padStart(2, "0")}`;
  return {
    id,
    targetType: "release-group",
    stars,
    detailedScore: null,
    updatedAt: "2026-10-01T10:00:00.000Z",
    target: { id, title, coverThumbUrl: null, artistName: "Heart", artistId: null, year: 1987 },
  };
}

function page(items: MyRatingEntry[]): MyRatingsListResponse {
  return {
    items,
    page: 1,
    pageSize: 6,
    hasNext: false,
    total: items.length,
    counts: { "release-group": items.length, recording: 0 },
    facets: {
      years: [],
      stars: [],
      types: { "release-group": items.length, recording: 0 },
      scale: {
        scores: [],
        levels: { veryHigh: 0, high: 0, upperMid: 0, mid: 0, lowerMid: 0, low: 0, veryLow: 0 },
        untuned: items.length,
      },
    },
  };
}

const girl = entry(1, "There’s the Girl", 3);
const dreamboat = entry(2, "Dreamboat Annie", 4.5);

// La página es dueña de `open` y del contador: acá un envoltorio mínimo que los imita.
function Harness({ untuned, onTuned = vi.fn() }: { untuned: number; onTuned?: (before: MyRatingEntry, after: MyRatingEntry) => void }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(untuned);
  return (
    <TuneTray
      id="tray"
      filters={{ type: "release-group" }}
      untuned={count}
      open={open}
      onOpenChange={setOpen}
      onTuned={(before, after) => {
        setCount((current) => current - 1);
        onTuned(before, after);
      }}
      onAnnounce={vi.fn()}
    />
  );
}

function renderTray(untuned: number, onTuned?: (before: MyRatingEntry, after: MyRatingEntry) => void) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <Harness untuned={untuned} onTuned={onTuned} />
    </QueryClientProvider>,
  );
}

const header = () => screen.getByRole("button", { name: new RegExp(`^${t.trayTitle}`) });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TuneTray", () => {
  it("no se pinta sin nada sin afinar", () => {
    renderTray(0);
    expect(screen.queryByTestId("tune-tray")).not.toBeInTheDocument();
  });

  it("cerrada: encabezado con la cantidad, «Afinar ahora» y sin pedido", () => {
    renderTray(2);
    expect(header()).toHaveAttribute("aria-expanded", "false");
    expect(header()).toHaveAttribute("aria-controls", "tray");
    expect(header()).toHaveTextContent(t.trayOpen);
    expect(document.getElementById("tray")).toHaveAttribute("hidden");
    expect(mocks.getMyRatings).not.toHaveBeenCalled();
  });

  it("abierta pide seis sin afinar, de mejor nota, con los filtros vigentes y sin agrupar", async () => {
    mocks.getMyRatings.mockResolvedValue(page([dreamboat, girl]));
    renderTray(2);
    fireEvent.click(header());
    expect(header()).toHaveTextContent(t.trayClose);
    await waitFor(() =>
      expect(mocks.getMyRatings).toHaveBeenCalledWith(1, 6, {
        type: "release-group",
        sort: "best",
        group: undefined,
        untuned: true,
      }),
    );
    const cards = await screen.findAllByTestId("tray-card");
    expect(cards).toHaveLength(2);
    // Cada tarjeta ofrece las diez cifras de la banda de sus estrellas.
    const first = within(cards[0]!).getByRole("group", { name: "Puntaje para Dreamboat Annie" });
    expect(within(first).getAllByRole("button").map((button) => button.textContent)).toEqual(
      ["81", "82", "83", "84", "85", "86", "87", "88", "89", "90"],
    );
    expect(within(cards[0]!).getByRole("link", { name: "Dreamboat Annie" })).toBeInTheDocument();
  });

  it("afinar quita la tarjeta, avisa a la página y pasa el foco a la siguiente", async () => {
    const onTuned = vi.fn();
    mocks.saveRating.mockResolvedValue({});
    mocks.getMyRatings.mockResolvedValueOnce(page([dreamboat, girl])).mockResolvedValue(page([girl]));
    renderTray(2, onTuned);
    fireEvent.click(header());

    const first = await screen.findByRole("group", { name: "Puntaje para Dreamboat Annie" });
    fireEvent.click(within(first).getByRole("button", { name: "88" }));

    await waitFor(() =>
      expect(mocks.saveRating).toHaveBeenCalledWith("release-group", dreamboat.target.id, { stars: 4.5, detailedScore: 88 }),
    );
    await waitFor(() => expect(screen.queryByRole("group", { name: "Puntaje para Dreamboat Annie" })).not.toBeInTheDocument());
    expect(onTuned).toHaveBeenCalledWith(dreamboat, expect.objectContaining({ id: dreamboat.id, detailedScore: 88 }));
    const next = screen.getByRole("group", { name: "Puntaje para There’s the Girl" });
    await waitFor(() => expect(within(next).getByRole("button", { name: "51" })).toHaveFocus());
    expect(header()).toHaveTextContent("1");
  });

  it("si no puede cargar lo pendiente, lo avisa", async () => {
    mocks.getMyRatings.mockRejectedValue(new Error("red"));
    renderTray(1);
    fireEvent.click(header());
    expect(await screen.findByRole("alert")).toHaveTextContent(t.trayLoadError);
  });
});
