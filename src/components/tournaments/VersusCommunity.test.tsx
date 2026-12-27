import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ANONYMOUS_PLAY_SAVED, writeAnonymousPlay } from "@/lib/brackets/anonymous-play";
import { versusCommunity } from "@/lib/brackets/versus";
import { renderWithIntl } from "@/test/i18n-test-utils";

vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

import { VersusCommunity } from "./VersusCommunity";

// Lo que votó la gente en «Canción por canción» (openspec: add-versus-albums, D9): oculto hasta terminar el propio.

const TOURNAMENT = "30000000-0000-4000-8000-000000000001";
const album = (name: string) => ({ id: name, name, artistName: null, href: "/x", imageUrl: null, imageCredit: null, imageKind: "cover" as const, initials: "X", color: "#000000", ink: "#ffffff" });
const sides = { mode: "albumSongs" as const, a: album("Uno"), b: album("Dos") };
const songs = Array.from({ length: 6 }, (_, index) => ({ id: `s${index}`, title: `Canción ${index}` }));
const crossings = [
  { a: 3, b: 1 },
  { a: 1, b: 3 },
  { a: 4, b: 0 },
];
const community = { ...versusCommunity(crossings), crossings };
type Props = React.ComponentProps<typeof VersusCommunity>;
const show = (over: Partial<Props>) => renderWithIntl(<VersusCommunity tournamentId={TOURNAMENT} sides={sides} songs={songs} community={community} missing={0} viewer={null} {...over} />);
const score = () => document.querySelector("[data-versus-score]")!.getAttribute("data-versus-score");

// Un almacenamiento nuevo por prueba (el de jsdom no trae todos los métodos aquí).
beforeEach(() => {
  const map = new Map<string, string>();
  const value = { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, item: string) => void map.set(key, item), removeItem: (key: string) => void map.delete(key), key: (index: number) => [...map.keys()][index] ?? null, length: 0 };
  Object.defineProperty(window, "localStorage", { configurable: true, value });
});

describe("VersusCommunity", () => {
  it("sin terminar el propio, oculto; se puede pedir verlo", async () => {
    const user = userEvent.setup();
    show({});
    expect(score()).toBe("hidden");
    expect(screen.queryByText(/La gente se queda/)).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain("75 %");
    await user.click(screen.getByRole("button", { name: "Ver el resultado sin jugar" }));
    expect(score()).toBe("2-1");
    expect(screen.getByText("La gente se queda con Uno")).toBeInTheDocument();
    expect(screen.getByText("75 % y 25 % de los votos")).toBeInTheDocument();
  });

  it("con el propio terminado lo muestra y dice en cuántos coincide", () => {
    show({ viewer: ["a", "a", "a"] });
    expect(score()).toBe("2-1");
    expect(screen.getByText("Coincides con la mayoría en 2 de 3 cruces.")).toBeInTheDocument();
  });

  it("sin jugadas suficientes dice cuántas faltan y no ofrece verlo", () => {
    show({ community: null, missing: 2, viewer: ["a", "a", "a"] });
    expect(score()).toBe("hidden");
    expect(screen.getByText("Faltan 2 jugadas para ver el resultado de la gente.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("sin sesión aparece en cuanto se termina en el navegador", () => {
    show({ viewer: "anonymous" });
    expect(score()).toBe("hidden");
    act(() => {
      writeAnonymousPlay(window.localStorage, TOURNAMENT, [0, 3, 4].map((index, slot) => ({ round: 1, slot, winner: `s${index}`, automatic: false })));
      window.dispatchEvent(new Event(ANONYMOUS_PLAY_SAVED));
    });
    expect(score()).toBe("2-1");
    expect(screen.getByText("Coincides con la mayoría en 3 de 3 cruces.")).toBeInTheDocument();
  });
});
