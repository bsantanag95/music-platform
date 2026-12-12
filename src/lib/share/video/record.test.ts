import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recordStoryboard } from "./record";
import type { VideoStoryboard } from "./storyboard";

vi.mock("./draw", () => ({ VIDEO_SIZE: { width: 1080, height: 1920 }, drawVideoFrame: vi.fn() }));
vi.mock("./support", () => ({ videoSupport: () => ({ mimeType: "video/webm;codecs=vp9", extension: "webm" }) }));

// Grabación con reloj y fotogramas simulados: termina al final del guion y se corta si el navegador frena los fotogramas.

const board: VideoStoryboard = { kicker: "", title: "", byline: "", champion: "", championLabel: "", appName: "", domain: "", scenes: [] };
const stopTrack = vi.fn();
let clock = 0;
let frameMs = 33;

class FakeRecorder {
  state = "inactive";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["datos"]) });
    this.onstop?.();
  }
}

beforeEach(() => {
  clock = 0;
  frameMs = 33;
  stopTrack.mockClear();
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
    queueMicrotask(() => {
      clock += frameMs;
      callback();
    });
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  Object.defineProperty(document, "fonts", { configurable: true, value: { load: vi.fn().mockResolvedValue([]) } });
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({})) as never;
  HTMLCanvasElement.prototype.captureStream = vi.fn(() => ({ getTracks: () => [{ stop: stopTrack }] })) as never;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const record = (signal = new AbortController().signal) => recordStoryboard(board, { signal, onProgress: vi.fn() });

describe("recordStoryboard", () => {
  it("graba hasta el final y suelta la pista", async () => {
    const { blob, extension } = await record();
    expect(blob.type).toBe("video/webm");
    expect(extension).toBe("webm");
    expect(stopTrack).toHaveBeenCalled();
  });

  it("se corta si la ventana queda tapada y los fotogramas bajan a uno por segundo", async () => {
    frameMs = 1_000;
    await expect(record()).rejects.toMatchObject({ reason: "hidden" });
    expect(stopTrack).toHaveBeenCalled();
  });

  it("cancelar antes de empezar no graba nada", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(record(controller.signal)).rejects.toMatchObject({ reason: "aborted" });
  });
});
