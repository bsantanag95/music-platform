// Flujo 6 — Enfrentar dos canciones, votar y comentar (feature-map.md, F6; cambio add-tournaments-phase1). Usa la sesión del usuario de prueba.

import { expect, test } from "./lib/test";
import { TRACK_TITLES } from "./lib/fixtures";
import { fillWhenHydrated, waitForHydration } from "./lib/hydration";
import { es, seedPaths } from "./lib/paths";

test("crea un duelo desde una canción, vota, ve el reparto y comenta con su voto a la vista", async ({ page }) => {
  const [first, second] = TRACK_TITLES as [string, string];
  await page.goto(es(seedPaths().albumPath));
  await page.getByRole("region", { name: "Canciones" }).getByRole("link", { name: first }).click();
  await expect(page.getByRole("heading", { name: first, level: 1 })).toBeVisible();

  await page.getByRole("link", { name: "VS: Enfrentar con…" }).click();
  await expect(page).toHaveURL(/\/es\/duels\/new\?a=recording:/);
  const field = page.getByRole("searchbox", { name: "Buscar una canción" });
  const option = page.getByRole("button", { name: new RegExp(second) });
  await fillWhenHydrated(field, "Segunda pista", () => expect(option).toBeVisible({ timeout: 5_000 }));
  await option.click();

  await expect(page).toHaveURL(/\/es\/duels\/[0-9a-f-]{36}$/);
  const vote = page.getByRole("button", { name: `Votar por ${second}` });
  await waitForHydration(vote);
  await expect(page.getByText("Todavía sin votos")).toBeVisible();
  await vote.click();
  await expect(page.getByRole("button", { name: `${second}: 100 %` })).toHaveAttribute("aria-pressed", "true");

  // El formulario empieza plegado tras la pregunta del duelo. El par se guarda en forma canónica (el id menor primero) y los ids de las
  // canciones sembradas cambian en cada corrida: la pregunta puede nombrarlas en cualquier orden.
  const opener = page.getByRole("button", { name: new RegExp(`^¿Quién gana: (${first} vs ${second}|${second} vs ${first})\\?$`) });
  await waitForHydration(opener);
  await opener.click();
  const composer = page.getByRole("textbox", { name: "Comentario" });
  await fillWhenHydrated(composer, "Gana la segunda, sin duda.", () => expect(page.getByRole("button", { name: "Publicar", exact: true })).toBeEnabled({ timeout: 1_000 }));
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  const posted = page.getByRole("listitem").filter({ hasText: "Gana la segunda, sin duda." });
  await expect(posted).toBeVisible();
  await expect(posted.getByText(`votó por ${second}`)).toBeVisible();

  // Persistencia: tras recargar, el voto y el comentario siguen ahí.
  await page.reload();
  await expect(page.getByRole("button", { name: `${second}: 100 %` })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Gana la segunda, sin duda.")).toBeVisible();
});
