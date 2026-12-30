// Flujo 9 — Torneos, tier lists e Inicio (feature-map.md, F9; cambio split-play-hub-phase1). Con la sesión del usuario de prueba: Torneos reúne el torneo
// de la otra persona y el duelo sembrado, e Inicio ofrece ese duelo en «Para jugar». Sin sesión: el duelo destacado de Inicio invita a
// entrar para votar, sin votar.

import { expect, test } from "./lib/test";
import { RIVAL_BRACKET_TITLE, RIVAL_TIER_TITLE, TRACK_TITLES } from "./lib/fixtures";
import { openCreateMenu } from "./lib/create-menu";
import { waitForHydration } from "./lib/hydration";
import { goToSection } from "./lib/main-nav";
import { es } from "./lib/paths";

const [, , third] = TRACK_TITLES as [string, string, string, string];

test("Torneos reúne cuadros y duelos, y lleva al torneo", async ({ page }) => {
  await page.goto(es("/"));
  await goToSection(page, "Torneos");
  await expect(page).toHaveURL(/\/es\/tournaments$/);
  await expect(page.getByRole("heading", { level: 1, name: "Torneos" })).toBeVisible();
  // Las vistas completas, por sus pestañas.
  const tabs = page.getByRole("navigation", { name: "Secciones de Torneos" });
  await tabs.getByRole("link", { name: "Enfrentamientos" }).click();
  await expect(page).toHaveURL(/\/es\/duels$/);
  await expect(page.locator("[data-listing='duels']").getByRole("link", { name: new RegExp(third) })).toBeVisible();
  await tabs.getByRole("link", { name: "Cuadros" }).click();
  await expect(page).toHaveURL(/\/es\/tournaments\/brackets$/);
  await page.locator("[data-listing='brackets']").getByRole("link", { name: new RegExp(RIVAL_BRACKET_TITLE) }).click();
  await expect(page).toHaveURL(/\/es\/tournaments\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: RIVAL_BRACKET_TITLE })).toBeVisible();
});

test("la lista de Torneos se busca y se filtra, y conserva los filtros entre pestañas", async ({ page }) => {
  // Con pocos torneos los controles solo salen si la dirección ya trae un filtro.
  await page.goto(es("/tournaments?state=all"));
  const list = page.getByRole("region", { name: "Explorar torneos" });
  const bracket = list.getByRole("link", { name: new RegExp(RIVAL_BRACKET_TITLE) });
  const duel = list.getByRole("link", { name: new RegExp(`${third}.*Enfrentamiento`) });
  await expect(duel).toBeVisible();
  const search = list.getByRole("searchbox", { name: "Buscar torneos" });
  await waitForHydration(search);
  await search.fill(RIVAL_BRACKET_TITLE);
  await expect(page).toHaveURL(/\?q=.+&state=all$/);
  await expect(duel).toHaveCount(0);
  await expect(bracket).toBeVisible();
  await page.getByRole("navigation", { name: "Secciones de Torneos" }).getByRole("link", { name: /^Enfrentamientos, / }).click();
  await expect(page).toHaveURL(/\/duels\?q=.+&state=all$/);
  await expect(page.getByText("Ningún torneo coincide.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Quitar filtros" }).click();
  await expect(page).toHaveURL(/\/duels$/);
  await expect(page.locator("[data-listing='duels']").getByRole("link", { name: new RegExp(third) })).toBeVisible();
});

test("la dirección anterior de Jugar lleva a Torneos", async ({ page }) => {
  await page.goto(es("/play"));
  await expect(page).toHaveURL(/\/es\/tournaments$/);
});

test("la página vieja de Láminas lleva a Mis juegos", async ({ page }) => {
  await page.goto(es("/me/cards"));
  await expect(page).toHaveURL(/\/es\/me\/games$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mis juegos" })).toBeVisible();
});

test("las direcciones anteriores de las altas llevan a su editor", async ({ page }) => {
  await page.goto(es("/me/cards?nueva=cuadro"));
  await expect(page).toHaveURL(/\/es\/brackets\/new$/);
  await page.goto(es("/me/cards?nueva=top"));
  await expect(page).toHaveURL(/\/es\/tops\/new$/);
  await expect(page.getByRole("heading", { level: 1, name: "Top" })).toBeVisible();
});

test("«Enfrentamiento» de Crear abre el primer paso del duelo, no la búsqueda", async ({ page }) => {
  await page.goto(es("/tournaments"));
  const menu = await openCreateMenu(page);
  await menu.getByRole("link", { name: /^Enfrentamiento/ }).click();
  await expect(page).toHaveURL(/\/es\/duels\/new$/);
  await expect(page.getByRole("heading", { level: 1, name: "Nuevo enfrentamiento" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Artistas", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("las tier lists tienen su pestaña en Listas y llevan a armar una", async ({ page }) => {
  await page.goto(es("/lists"));
  await page.getByRole("link", { name: "Tier lists y Tops" }).click();
  await expect(page).toHaveURL(/\/es\/lists\/tier-lists$/);
  await expect(page.getByRole("heading", { level: 1, name: "Tier lists y Tops" })).toBeVisible();
  await page.getByRole("link", { name: "Arma tu tier list" }).click();
  await expect(page).toHaveURL(/\/es\/tier-lists\/new$/);
  await expect(page.locator("main form").first().getByRole("heading", { name: "Nueva tier list" })).toBeVisible();
});

test("Inicio con sesión ofrece un duelo sin votar en «Para jugar»", async ({ page }) => {
  await page.goto(es("/"));
  const section = page.getByRole("region", { name: "Para jugar" });
  await expect(section.getByRole("link", { name: new RegExp(third) })).toBeVisible();
});

test("Inicio con sesión muestra tier lists de la comunidad si no sigue a nadie", async ({ page }) => {
  await page.goto(es("/"));
  const section = page.getByRole("region", { name: "Tier lists de la comunidad" });
  await section.getByRole("link", { name: RIVAL_TIER_TITLE }).click();
  await expect(page).toHaveURL(/\/es\/users\/e2e_vecina\/cards\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: RIVAL_TIER_TITLE })).toBeVisible();
});

// Va después de «Para jugar»: descartar el duelo sembrado lo quita también de ahí.
test("la tanda de duelos se recorre descartando, y lo descartado no vuelve", async ({ page }) => {
  await page.goto(es("/tournaments"));
  const batch = page.getByRole("region", { name: "¿Con quién te quedas?" });
  const skip = batch.getByRole("button", { name: "No conozco a ninguno" });
  const end = batch.getByText("Esos eran los duelos del momento");
  await expect(batch.getByText("Fotos:")).toHaveCount(0);
  for (let guard = 0; guard < 5 && !(await end.isVisible()); guard++) {
    await waitForHydration(skip);
    const duel = batch.locator("[data-duel]");
    const label = await duel.getAttribute("aria-label");
    const saved = page.waitForResponse((response) => /\/api\/duels\/[0-9a-f-]{36}\/skip$/.test(response.url()));
    await skip.click();
    expect((await saved).status()).toBe(200);
    await expect(batch.getByRole("group", { name: label!, exact: true })).toHaveCount(0);
  }
  await expect(end).toBeVisible();
  await page.reload();
  await expect(end).toBeVisible();
});

test.describe("sin sesión", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("el duelo destacado de Inicio invita a entrar para votar, sin votar", async ({ page }) => {
    await page.goto(es("/"));
    const featured = page.getByRole("region", { name: "Duelo del momento" });
    const side = featured.getByRole("button", { name: /^Votar por / }).first();
    await waitForHydration(side);
    const name = ((await side.locator(".sr-only").first().textContent()) ?? "").replace(/^Votar por /, "");
    expect(name).not.toBe("");
    await side.click();
    await expect(featured.getByText(`Entra para votar por ${name}`)).toBeVisible();
    await expect(featured.getByRole("link", { name: "Crear cuenta" })).toBeVisible();
  });
});
