// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./[id]/route";

const mocks = vi.hoisted(() => ({ findVisibleWatchLinkUrl: vi.fn(), countWatchClick: vi.fn() }));
vi.mock("@/services/catalog/watch-links", () => ({
  findVisibleWatchLinkUrl: mocks.findVisibleWatchLinkUrl,
  countWatchClick: mocks.countWatchClick,
}));

const ID = "00000000-0000-4000-8000-000000000001";
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";

const call = (id = ID, userAgent: string | null = BROWSER) =>
  GET(new NextRequest(`http://localhost/api/out/watch/${id}`, { headers: userAgent ? { "user-agent": userAgent } : {} }), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.findVisibleWatchLinkUrl.mockResolvedValue("https://www.youtube.com/watch?v=abc");
  mocks.countWatchClick.mockResolvedValue(undefined);
});

describe("GET /api/out/watch/[id]", () => {
  it("redirige a la URL guardada y cuenta el clic", async () => {
    const response = await call();
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://www.youtube.com/watch?v=abc");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(mocks.countWatchClick).toHaveBeenCalledWith(ID);
  });

  it("un bot declarado recibe la redirección pero no cuenta", async () => {
    const response = await call(ID, "Mozilla/5.0 (compatible; Googlebot/2.1)");
    expect(response.status).toBe(302);
    expect(mocks.countWatchClick).not.toHaveBeenCalled();
  });

  it("sin agente de usuario no cuenta", async () => {
    expect((await call(ID, null)).status).toBe(302);
    expect(mocks.countWatchClick).not.toHaveBeenCalled();
  });

  it("un enlace inexistente u oculto responde 404 sin contar", async () => {
    mocks.findVisibleWatchLinkUrl.mockResolvedValue(null);
    expect((await call()).status).toBe(404);
    expect(mocks.countWatchClick).not.toHaveBeenCalled();
  });

  it("un identificador que no es UUID responde 404 sin consultar la base", async () => {
    expect((await call("x")).status).toBe(404);
    expect(mocks.findVisibleWatchLinkUrl).not.toHaveBeenCalled();
  });

  it("si contar falla, redirige igual", async () => {
    mocks.countWatchClick.mockRejectedValue(new Error("db caída"));
    expect((await call()).status).toBe(302);
  });

  it("nunca toma el destino del pedido", async () => {
    const request = new NextRequest(`http://localhost/api/out/watch/${ID}?url=https://malo.example`, {
      headers: { "user-agent": BROWSER },
    });
    const response = await GET(request, { params: Promise.resolve({ id: ID }) });
    expect(response.headers.get("location")).toBe("https://www.youtube.com/watch?v=abc");
  });
});
