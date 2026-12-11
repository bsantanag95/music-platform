// Flujo 9 — Jugar e Inicio (feature-map.md, F9; cambio add-tournaments-phase3). Con la sesión del usuario de prueba: el hub reúne el torneo
// de la otra persona y el duelo sembrado, e Inicio ofrece ese duelo en «Para jugar». Sin sesión: el duelo destacado de Inicio invita a
// entrar para votar, sin votar.

import { expect, test } from "./lib/test";
import { RIVAL_BRACKET_TITLE, TRACK_TITLES } from "./lib/fixtures";
import { waitForHydration } from "./lib/hydration";
import { es } from "./lib/paths";

const [, , third] = TRACK_TITLES as [string, string, string, string];

test("el hub Jugar reúne torneos y duelos, y lleva al torneo", async ({ page }) => {
  await page.goto(es("/"));
  await page.getByRole("link", { name: "Jugar", exact: true }).first().click();
  await expect(page).toHaveURL(/\/es\/play$/);
  await expect(page.getByRole("heading", { level: 1, name: "Jugar" })).toBeVisible();
  const tournaments = page.getByRole("region", { name: "Torneos" });
  await expect(page.getByRole("region", { name: "Enfrentamientos" }).getByRole("link", { name: new RegExp(third) })).toBeVisible();
  await tournaments.getByRole("link", { name: new RegExp(RIVAL_BRACKET_TITLE) }).click();
  await expect(page).toHaveURL(/\/es\/tournaments\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: RIVAL_BRACKET_TITLE })).toBeVisible();
});

test("Inicio con sesión ofrece un duelo sin votar en «Para jugar»", async ({ page }) => {
  await page.goto(es("/"));
  const section = page.getByRole("region", { name: "Para jugar" });
  await expect(section.getByRole("link", { name: new RegExp(third) })).toBeVisible();
});

test.describe("sin sesión", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("el duelo destacado de Inicio invita a entrar para votar, sin votar", async ({ page }) => {
    await page.goto(es("/"));
    const featured = page.getByRole("region", { name: "Duelo del momento" });
    const side = featured.getByRole("button", { name: /^Votar por / }).first();
    await waitForHydration(side);
    const name = ((await side.getAttribute("aria-label")) ?? "").replace(/^Votar por /, "");
    await side.click();
    await expect(featured.getByText(`Entra para votar por ${name}`)).toBeVisible();
    await expect(featured.getByRole("link", { name: "Crear cuenta" })).toBeVisible();
  });
});
