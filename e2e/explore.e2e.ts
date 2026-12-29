// Flujo 17 — Explorar cruzando un género con una década (feature-map.md, F17; cambio redesign-explore-cross-phase1): elegir, abrir un disco, volver al
// mismo cruce y seguir al listado completo.

import { expect, test } from "./lib/test";
import { waitForHydration } from "./lib/hydration";

test("cruza un género con una década, abre un disco, vuelve al mismo cruce y sigue al listado", async ({ page }) => {
  await page.goto("/es/explore?cruce=metal-1950");
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Explora Metal de los años 50");

  const punk = page.getByRole("list", { name: "Género", exact: true }).getByRole("link", { name: "Punk y hardcore" });
  await waitForHydration(punk);
  await punk.click();
  await expect(title).toHaveText("Explora Punk y hardcore de los años 50");
  await expect(page).toHaveURL(/\?cruce=punk-1950$/);

  const album = page.locator("#generos").getByRole("heading", { level: 3 }).first();
  await expect(album).toHaveText(/^Disco punk E2E \d$/);
  const name = (await album.textContent())!;
  await album.click();
  await expect(page).toHaveURL(/\/es\/album\//);
  await expect(title).toHaveText(name);

  await page.goBack();
  await expect(title).toHaveText("Explora Punk y hardcore de los años 50");
  await expect(page.locator("#generos").getByRole("heading", { level: 3 }).first()).toHaveText(name);

  await page.getByRole("link", { name: "Ver todos los discos de Punk y hardcore de los años 50" }).click();
  await expect(page).toHaveURL(/\/es\/explore\?familia=punk&decada=1950$/);
  await expect(title).toHaveText(/Punk y hardcore.*años 50/);
});
