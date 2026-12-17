// Flujo 11 — Crear una liga y votar su jornada (feature-map.md, F11; cambio add-tournaments-phase5). Usa la sesión del usuario de
// prueba y los ocho solistas sembrados: una liga de una división de 4 con jornadas diarias, el voto en un duelo de la jornada 1 y su
// reflejo en la página de la liga. El cierre de las jornadas y la tabla con puntos los cubre el smoke test `leagues`.

import { expect, test } from "./lib/test";
import { GROUP_ARTISTS } from "./lib/fixtures";
import { fillWhenHydrated, waitForHydration } from "./lib/hydration";
import { openCreateMenu } from "./lib/create-menu";
import { es } from "./lib/paths";

test("crea una liga de artistas y vota un duelo de su jornada", async ({ page }) => {
  const entrants = GROUP_ARTISTS.slice(0, 4);
  await page.goto(es("/tournaments"));
  const menu = await openCreateMenu(page);
  await menu.getByRole("link", { name: /^Liga\b/ }).click();
  await expect(page).toHaveURL(/\/es\/leagues\/new$/);

  const form = page.locator("form[data-league-create]");
  const title = form.getByRole("textbox", { name: "Nombre" });
  await fillWhenHydrated(title, "Liga E2E de solistas", () => expect(title).toHaveValue("Liga E2E de solistas"));
  await form.getByRole("button", { name: "Jornadas diarias" }).click();
  const field = form.getByRole("searchbox", { name: "Buscar un artista" });
  for (const name of entrants) {
    const option = form.getByRole("button", { name: new RegExp(`^${name}`) });
    await fillWhenHydrated(field, name, () => expect(option).toBeVisible({ timeout: 5_000 }));
    await option.click();
  }
  const submit = form.getByRole("button", { name: "Crear la liga" });
  await expect(submit).toBeEnabled();
  await submit.click();

  // La temporada 1 empieza ya: 3 jornadas de 2 duelos, la 1 abierta.
  await expect(page).toHaveURL(/\/es\/leagues\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Liga E2E de solistas" })).toBeVisible();
  await expect(page.getByText(/Jornada 1 de 3/)).toBeVisible();
  const table = page.locator("[data-league-table='1']");
  for (const name of entrants) await expect(table.getByRole("link", { name })).toBeVisible();
  const matches = page.locator("[data-league-matchday] [data-league-match]");
  await expect(matches).toHaveCount(2);

  // Votar un duelo de la jornada: es un duelo con su miga de liga y su ventana.
  await matches.first().click();
  await expect(page).toHaveURL(/\/es\/duels\/[0-9a-f-]{36}$/);
  await expect(page.getByText(/Temporada 1 · Primera · Jornada 1/)).toBeVisible();
  await expect(page.locator("[data-duel-window='open']")).toBeVisible();
  const sideA = page.locator("[data-duel] [data-side='a']");
  await waitForHydration(sideA);
  await sideA.click();
  await expect(page.locator("[data-duel]")).toHaveAttribute("data-voted", "a");
  await expect(sideA).toHaveAttribute("aria-label", /100 %|100%/);

  // La tarjeta deja de estar ocupada cuando el voto ya llegó también a la página de la liga.
  await expect(page.locator("[data-duel]")).toHaveAttribute("aria-busy", "false");

  // De vuelta en la liga, el duelo figura como votado.
  await page.getByRole("link", { name: "Liga E2E de solistas" }).click();
  await expect(page.locator("[data-league-matchday] [data-league-match]").filter({ hasText: "Ya votaste" })).toHaveCount(1);
});
