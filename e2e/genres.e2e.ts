// Flujo 18 — Encontrar un género por su nombre (feature-map.md, F18; cambio redesign-explore-cross-phase3): del cruce a la lista, buscar, abrir y volver.

import { expect, test } from "./lib/test";

test("llega a los géneros desde Explorar, busca uno, lo abre y al volver sigue la búsqueda", async ({ page }) => {
  await page.goto("/es/explore?cruce=metal-1950");
  await page.getByRole("link", { name: "Géneros de la A a la Z" }).click();
  await expect(page).toHaveURL(/\/es\/genres$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Géneros de la A a la Z");
  await expect(page.locator("#letra-e").getByRole("link", { name: "E2e punk sembrado" })).toBeVisible();

  const search = page.getByRole("searchbox", { name: "Buscar un género" });
  await search.fill("E2E METAL");
  await page.getByRole("combobox", { name: "Familia" }).selectOption("metal");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/es\/genres\?q=E2E\+METAL&familia=metal$/);
  await expect(page.getByRole("link", { name: "E2e punk sembrado" })).toHaveCount(0);

  await page.getByRole("link", { name: "E2e metal sembrado" }).click();
  await expect(page).toHaveURL(/\/es\/genre\/e2e-metal-sembrado$/);
  await page.goBack();
  await expect(search).toHaveValue("E2E METAL");
  await expect(page.getByRole("link", { name: "E2e metal sembrado" })).toBeVisible();
});
