import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { VideoStoryboard } from "@/lib/share/video/storyboard";
import { ShareVideo } from "./ShareVideo";

const mocks = vi.hoisted(() => ({ support: vi.fn(), record: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/share/video/support", () => ({ videoSupport: mocks.support }));
vi.mock("@/lib/share/video/record", () => ({ recordStoryboard: mocks.record }));
vi.mock("@/lib/api/share", () => ({ postShareEvent: mocks.post }));

const video: VideoStoryboard = { kicker: "k", title: "Mundial", byline: "b", champion: "Cher", championLabel: "Campeón", appName: "App", domain: "app.test", scenes: [] };
const show = () => renderWithIntl(<ShareVideo kind="bracket" refId="r1" video={video} alt="Mundial" downloadName="mundial" />);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.support.mockReturnValue({ mimeType: "video/webm", extension: "webm" });
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:video"), revokeObjectURL: vi.fn() }));
});
afterEach(() => vi.unstubAllGlobals());

describe("ShareVideo (spec share-video)", () => {
  it("no se ofrece si el navegador no graba video", () => {
    mocks.support.mockReturnValue(null);
    show();
    expect(screen.queryByRole("button", { name: "Crear video" })).toBeNull();
  });

  it("graba, y deja el video para descargar con su nombre y el aviso de WebM", async () => {
    mocks.record.mockResolvedValue({ blob: new Blob(["x"], { type: "video/webm" }), extension: "webm" });
    show();
    await userEvent.click(screen.getByRole("button", { name: "Crear video" }));
    const download = await screen.findByRole("link", { name: "Descargar video" });
    expect(download).toHaveAttribute("href", "blob:video");
    expect(download).toHaveAttribute("download", "mundial.webm");
    expect(screen.getByText(/graba en WebM/)).toBeInTheDocument();
    await userEvent.click(download);
    expect(mocks.post).toHaveBeenCalledWith({ kind: "bracket", ref: "r1", channel: "download", format: "video" });
  });

  it("si se cambia de pestaña lo explica y deja volver a intentarlo", async () => {
    mocks.record.mockRejectedValue(Object.assign(new Error("hidden"), { reason: "hidden" }));
    show();
    await userEvent.click(screen.getByRole("button", { name: "Crear video" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("oculta o tapada");
    expect(screen.getByRole("button", { name: "Crear video" })).toBeEnabled();
  });

  it("cancelar corta la grabación sin mostrar un error", async () => {
    let signal: AbortSignal | undefined;
    mocks.record.mockImplementation((_video: unknown, options: { signal: AbortSignal }) => {
      signal = options.signal;
      return new Promise((_resolve, reject) => options.signal.addEventListener("abort", () => reject(new Error("aborted"))));
    });
    show();
    await userEvent.click(screen.getByRole("button", { name: "Crear video" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(signal?.aborted).toBe(true);
    expect(screen.getByRole("button", { name: "Crear video" })).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
