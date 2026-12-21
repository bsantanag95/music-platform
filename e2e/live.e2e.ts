// Flujo 12 — Crear un torneo en vivo y votar un cruce (feature-map.md, F12; cambio add-tournaments-phase6). Usa la sesión del usuario de
// prueba (con 60 días de antigüedad) y cuatro solistas sembrados: crea el torneo desde «Crear», en Torneos, vota una semifinal en la propia página y
// el voto sigue al recargar. El cierre de las rondas y los desempates los cubre el smoke test `live`.

import { expect, test } from "./lib/test";
import { GROUP_ARTISTS } from "./lib/fixtures";
import { fillWhenHydrated, waitForHydration } from "./lib/hydration";
import { openCreateMenu } from "./lib/create-menu";
import { es } from "./lib/paths";

test("crea un torneo en vivo y vota un cruce de la ronda abierta", async ({ page }) => {
  const entrants = GROUP_ARTISTS.slice(0, 4);
  await page.goto(es("/tournaments"));
  const menu = await openCreateMenu(page);
  await menu.getByRole("link", { name: /^Torneo en vivo/ }).click();
  await expect(page).toHaveURL(/\/es\/live\/new$/);

  const form = page.locator("form[data-game-create='live']");
  // Un reintento encuentra el torneo del intento anterior en curso: se sigue desde él.
  if ((await page.locator("[data-live-ineligible='limit']").count()) > 0) {
    await page.goto(es("/live"));
    await page.getByRole("link", { name: /Mundial E2E en vivo/ }).click();
  } else {
    const title = form.getByRole("textbox", { name: "Nombre" });
    await fillWhenHydrated(title, "Mundial E2E en vivo", () => expect(title).toHaveValue("Mundial E2E en vivo"));
    await form.getByRole("button", { name: "1 hora", exact: true }).click();
    const field = form.getByRole("searchbox", { name: "Buscar un artista" });
    for (const name of entrants) {
      const option = form.getByRole("button", { name: new RegExp(`^${name}`) });
      await fillWhenHydrated(field, name, () => expect(option).toBeVisible({ timeout: 5_000 }));
      await option.click();
    }
    await expect(form.getByRole("status")).toContainText("2 rondas, termina");
    await expect(form.getByText("Es público y no se edita después")).toBeVisible();
    await form.getByRole("button", { name: "Publicar torneo" }).click();
  }

  // Empieza ya: las dos semifinales abiertas, con su cuenta regresiva.
  await expect(page).toHaveURL(/\/es\/live\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mundial E2E en vivo" })).toBeVisible();
  await expect(page.locator("[data-live-status='open']")).toContainText("Semifinales");
  await expect(page.locator("[data-live-clock]")).toContainText("Cierra en");
  const matches = page.locator("[data-live-match]");
  await expect(matches).toHaveCount(2);

  // Siembra: la 1 contra la 4. Se vota aquí mismo y el reparto aparece.
  const vote = matches.first().getByRole("button", { name: `Votar por ${entrants[0]}` });
  await waitForHydration(vote);
  await vote.click();
  await expect(matches.first().getByRole("button", { name: `${entrants[0]}: 100 %` })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-live-progress]")).toHaveText("Te falta 1 de 2");
  await page.reload();
  await expect(matches.first().getByRole("button", { name: `${entrants[0]}: 100 %` })).toHaveAttribute("aria-pressed", "true");

  // El cruce es un duelo con su miga y su ronda.
  await matches.first().getByRole("link", { name: "Comentar" }).click();
  await expect(page).toHaveURL(/\/es\/duels\/[0-9a-f-]{36}$/);
  await expect(page.getByText(/Torneo en vivo · Semifinales/)).toBeVisible();
  await expect(page.locator("[data-duel-window='open']")).toBeVisible();
});
