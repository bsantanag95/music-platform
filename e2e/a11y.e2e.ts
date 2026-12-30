// Accesibilidad automática (docs/06-operations/accessibility.md): axe recorre las páginas con contenido, sin sesión y con una cuenta que tiene
// todos los roles, en escritorio y en móvil, y también los menús y diálogos abiertos. Detecta contraste, nombres, roles y estructura; no
// reemplaza probar con teclado y lector de pantalla.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import type { APIRequestContext, Browser, BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./lib/test";
import { E2E_BASE_URL, USER } from "./lib/fixtures";
import { waitForHydration } from "./lib/hydration";
import { es, seedPaths } from "./lib/paths";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const VIEWPORTS = { escritorio: { width: 1280, height: 900 }, móvil: { width: 390, height: 844 } };
const EMPTY = { cookies: [], origins: [] };
/** Páginas abiertas a la vez dentro de un test: solo leen. */
const PARALLEL = 3;

interface Finding {
  page: string;
  rule: string;
  impact: string;
  tags: string[];
  help: string;
  nodes: { target: string; html: string; summary: string }[];
}

async function audit(page: Page, label: string): Promise<Finding[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => ({
    page: label,
    rule: v.id,
    impact: v.impact ?? "minor",
    tags: v.tags,
    help: v.help,
    nodes: v.nodes.map((n) => ({ target: n.target.join(" "), html: n.html.slice(0, 300), summary: n.failureSummary ?? "" })),
  }));
}

/** Abre las páginas de a `PARALLEL` y junta lo que encuentra axe en todas; una página que no carga también es un fallo. */
async function auditPages(context: BrowserContext, paths: string[]): Promise<{ findings: Finding[]; broken: string[] }> {
  const queue = [...new Set(paths)];
  const findings: Finding[] = [];
  const broken: string[] = [];
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      const page = await context.newPage();
      for (let path = queue.shift(); path; path = queue.shift()) {
        const response = await page.goto(es(path), { waitUntil: "load" });
        if (!response?.ok()) {
          broken.push(`${path}: ${response?.status()}`);
          continue;
        }
        await page.waitForLoadState("networkidle").catch(() => undefined);
        findings.push(...(await audit(page, path)));
      }
      await page.close();
    }),
  );
  return { findings, broken };
}

function save(name: string, data: unknown): void {
  mkdirSync("e2e/.a11y", { recursive: true });
  writeFileSync(`e2e/.a11y/${name}.json`, JSON.stringify(data, null, 1));
}

type Json = Record<string, never>;
let session: Awaited<ReturnType<BrowserContext["storageState"]>>;
let mine: string[] = [];
let shared: string[] = [];

/** Crea contenido de cada tipo con la cuenta de prueba, por la API: una página vacía no muestra casi nada que revisar. */
async function populate(api: APIRequestContext): Promise<void> {
  const send = async (method: "post" | "put", path: string, data?: unknown): Promise<Json> => {
    const response = await api[method](`/api${path}`, { data });
    if (!response.ok()) throw new Error(`no se pudo preparar ${method} ${path}: ${response.status()} ${(await response.text()).slice(0, 200)}`);
    return (response.status() === 204 ? {} : await response.json()) as Json;
  };
  const idOf = (json: Json, field: string) => (json[field] as unknown as { id: string }).id;
  const { a11y } = seedPaths();
  const albums = a11y.albumIds;
  const album = (id: string) => ({ type: "release-group", id });
  const audience = "public";

  for (const [i, id] of [a11y.albumId, ...albums].entries()) await send("put", `/catalog/release-group/${id}/ratings`, { stars: 1 + (i % 5) });
  const review = idOf(await send("post", `/catalog/release-group/${a11y.albumId}/reviews`, { body: "Una reseña de prueba con algo de texto.", stars: 4 }), "review");
  const comment = idOf(await send("post", `/catalog/release-group/${a11y.albumId}/comments`, { body: "Un comentario de prueba" }), "comment");
  const list = idOf(await send("post", "/me/lists", { entityType: "release-group", title: "Lista accesible", theme: "recommendations", audience }), "list");
  for (const id of albums.slice(0, 4)) await send("post", `/me/lists/${list}/items`, { target: album(id) });
  const camino = idOf(await send("post", "/me/caminos", { title: "Camino accesible", audience }), "camino");
  await send("post", `/me/caminos/${camino}/albums`, { releaseGroupId: albums[0] });
  await send("post", `/me/artist-journeys/${a11y.artistId}`);
  const picked = { type: "picked", targetIds: albums.slice(0, 4) };
  const top = idOf(await send("post", "/me/cards", { title: "Top accesible", format: "top5", entityType: "release-group", targetIds: albums.slice(0, 3) }), "lamina");
  const tier = idOf(await send("post", "/me/cards", { kind: "tier", title: "Tier accesible", entityType: "release-group", source: picked }), "tierList");
  const bracket = idOf(await send("post", "/me/cards", { kind: "bracket", title: "Cuadro accesible", entityType: "release-group", source: picked }), "bracket");
  await send("post", "/me/collection", { releaseGroupId: albums[0], format: "vinyl", audience });
  await send("post", "/me/collection/wanted", { releaseGroupId: albums[1], entries: [{ format: "cd" }], audience });
  await send("post", "/me/concerts", { artistId: a11y.artistId, eventDate: "2015-05-12", city: "Santiago", country: "CL", audience });
  await send("post", "/me/diary", { target: album(albums[0]!) });
  await send("post", "/me/favorites", { target: album(albums[0]!), audience });
  await send("post", "/me/want-to-listen", { target: album(albums[2]!) });
  const league = await send("post", "/leagues", { title: "Liga accesible", entityType: "release-group", cadence: "daily", promotionSpots: 1, divisions: [albums.slice(0, 4)] });
  const leagueId = (league.id ?? (league.league as unknown as { id: string })?.id) as string;

  shared = [`/review/${review}`, `/comment/${comment}`, `/users/${USER.a11yUsername}/lists/${list}`, `/users/${USER.a11yUsername}/caminos/${camino}`, `/leagues/${leagueId}`];
  mine = [`/me/lists/${list}`, `/me/caminos/${camino}`, `/me/artist-journeys/${a11y.artistId}`, ...[top, tier, bracket].map((id) => `/me/cards/${id}`), `/me/cards/${bracket}?view=play`];
}

const publicPages = (): string[] => {
  const { a11y, rivalBracketPath, rivalTournamentPath } = seedPaths();
  const profile = `/users/${USER.a11yUsername}`;
  return [
    "/", "/search?q=E2E", "/search?type=album&q=E2E", "/search?q=zzzzqqq", "/search?q=Bamda+E2E+de+Prueva", "/search?type=user&q=e2e", "/search/advanced", "/explore", "/explore?cruce=metal-1950", "/explore/collections", "/genre/e2e-metal-sembrado",
    "/explore?familia=metal", "/genres", "/genres?q=e2e", "/genres?q=zzzzqqq", "/genres?familia=metal",
    "/awards", "/hall-of-fame", "/activity", "/lists", "/lists/tier-lists", "/caminos", "/duels", "/leagues", "/live", "/tournaments", "/tournaments/brackets",
    "/tournaments/versus", "/tournaments/winner-stays", "/users", "/about", "/about/data-sources", "/help", "/guidelines", "/terms", "/privacy", "/cookies",
    a11y.albumPath, `${a11y.albumPath}/reviews`, `${a11y.albumPath}/lists`, a11y.songPath, `${a11y.songPath}/lists`,
    a11y.artistPath, `${a11y.artistPath}/concerts`, `${a11y.artistPath}/lists`, `${a11y.artistPath}/tier-lists`,
    a11y.duelPath, rivalBracketPath, rivalTournamentPath, profile,
    ...["artists", "caminos", "collection", "concerts", "connections/followers", "diary", "favorites", "fingerprint", "games", "lists"].map((page) => `${profile}/${page}`),
    ...shared,
  ];
};
const guestPages = ["/auth/login", "/auth/register", "/auth/forgot-password", "/auth/error"];
const ownPages = (): string[] => [
  ...["artist-journeys", "artists", "blocks", "caminos", "cards", "collection", "concerts", "diary", "favorites", "feed", "follow-requests", "games", "lists", "notifications", "progress", "ratings", "want-to-listen"].map((page) => `/me/${page}`),
  "/me/settings", ...["account", "curation", "network", "notifications", "privacy", "profile"].map((page) => `/me/settings/${page}`),
  "/brackets/new", "/duels/new", "/leagues/new", "/live/new", "/tier-lists/new", "/tops/new", "/versus/new", "/winner-stays/new", "/welcome", "/admin", "/curation", "/moderation",
  ...mine,
];

const contextFor = (browser: Browser, viewport: keyof typeof VIEWPORTS, signedIn: boolean) =>
  // Sin animaciones: axe mediría el contraste a mitad de una transición.
  browser.newContext({ baseURL: E2E_BASE_URL, locale: "es-CL", viewport: VIEWPORTS[viewport], reducedMotion: "reduce", storageState: signedIn ? session : EMPTY });

/** Playwright vuelve a correr `beforeAll` después de cada test que falla: lo preparado se guarda y vale mientras sea la misma siembra. */
const PREPARED = "e2e/.auth/a11y.json";

test.beforeAll(async ({ playwright }) => {
  const seed = seedPaths().a11y.albumId;
  if (existsSync(PREPARED)) {
    const prepared = JSON.parse(readFileSync(PREPARED, "utf8")) as { seed: string; session: typeof session; mine: string[]; shared: string[] };
    if (prepared.seed === seed) {
      ({ session, mine, shared } = prepared);
      return;
    }
  }
  const api = await playwright.request.newContext({ baseURL: E2E_BASE_URL, storageState: EMPTY });
  const login = await api.post("/api/auth/login", { data: { identifier: USER.a11yUsername, password: USER.password, remember: true } });
  expect(login.ok(), await login.text()).toBe(true);
  session = await api.storageState();
  await populate(api);
  await api.dispose();
  writeFileSync(PREPARED, JSON.stringify({ seed, session, mine, shared }));
});

for (const viewport of Object.keys(VIEWPORTS) as (keyof typeof VIEWPORTS)[]) {
  for (const signedIn of [false, true]) {
    test(`las páginas ${signedIn ? "con" : "sin"} sesión no tienen fallos de accesibilidad en ${viewport}`, async ({ browser }) => {
      test.setTimeout(300_000);
      const context = await contextFor(browser, viewport, signedIn);
      const result = await auditPages(context, signedIn ? [...publicPages(), ...ownPages()] : [...publicPages(), ...guestPages]);
      await context.close();
      save(`${viewport}-${signedIn ? "sesion" : "anonimo"}`, result);
      expect.soft(result.broken).toEqual([]);
      expect(result.findings.map((f) => `${f.page} ${f.rule} ×${f.nodes.length}`)).toEqual([]);
    });
  }
}

/** Páginas con menús y diálogos: se abre cada control que declara desplegar algo, o que abre un diálogo por su nombre. */
const overlayPages = (): string[] => {
  const { a11y } = seedPaths();
  return [a11y.albumPath, a11y.songPath, a11y.artistPath, `/users/${USER.a11yUsername}`, "/activity", "/me/collection", "/me/concerts", "/me/diary", "/me/lists", "/me/settings/account", "/tournaments", ...shared.slice(0, 3)];
};
const OPENERS = /^(Escribir reseña|Editar|Compartir|Registrar|\+ Registrar|Reportar|Cambiar|Desactivar cuenta|Eliminar cuenta|Abrir)/;

for (const viewport of Object.keys(VIEWPORTS) as (keyof typeof VIEWPORTS)[]) {
  test(`los menús y diálogos abiertos no tienen fallos de accesibilidad en ${viewport}`, async ({ browser }) => {
    test.setTimeout(900_000);
    const context = await contextFor(browser, viewport, true);
    const queue = overlayPages();
    const findings: Finding[] = [];
    const opened: string[] = [];
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        const page = await context.newPage();
        for (let path = queue.shift(); path; path = queue.shift()) {
          const open = async () => {
            await page.goto(es(path!), { waitUntil: "networkidle" });
            await waitForHydration(page.locator("header button").filter({ visible: true }));
          };
          await open();
          const known = new Set((await audit(page, path)).flatMap((f) => f.nodes.map((n) => `${f.rule} ${n.html}`)));
          const names = await page.locator("button:visible:enabled").evaluateAll(
            (buttons, source) =>
              buttons
                .map((b) => ({ name: (b.getAttribute("aria-label") ?? b.textContent ?? "").trim(), opens: b.getAttribute("aria-expanded") === "false" || b.hasAttribute("aria-haspopup") }))
                .filter(({ name, opens }) => name && (opens || new RegExp(source).test(name)))
                .map(({ name }) => name),
            OPENERS.source,
          );
          for (const name of [...new Set(names)].slice(0, 14)) {
            await open();
            const button = page.locator("button:visible:enabled").filter({ hasText: name }).or(page.locator(`button[aria-label=${JSON.stringify(name)}]:visible`)).first();
            await button.click({ timeout: 5_000 }).catch(() => undefined);
            await page.waitForLoadState("networkidle").catch(() => undefined);
            const label = `${path} → «${name.slice(0, 40)}»`;
            opened.push(label);
            for (const finding of await audit(page, label)) {
              // Lo que el menú abierto tapa no se puede tocar mientras tanto: axe lo cuenta como zona táctil chica.
              const nodes = finding.nodes.filter((n) => !known.has(`${finding.rule} ${n.html}`) && !(finding.rule === "target-size" && n.summary.includes("partially obscured")));
              if (nodes.length > 0) findings.push({ ...finding, nodes });
            }
          }
        }
        await page.close();
      }),
    );
    await context.close();
    save(`${viewport}-abiertos`, { findings, opened });
    expect(findings.map((f) => `${f.page} ${f.rule} ×${f.nodes.length}`)).toEqual([]);
  });
}
