// Flujo 7 — Armar un cuadro, jugarlo y publicarlo (feature-map.md, F7; cambio add-tournaments-phase1 tramo B). Usa la sesión del usuario
// de prueba: cuatro canciones elegidas a mano, una elección, el resto de la ronda por notas, la final y la página pública con el campeón.

import { expect, test } from "./lib/test";
import { TRACK_TITLES } from "./lib/fixtures";
import { fillWhenHydrated, waitForHydration } from "./lib/hydration";
import { es } from "./lib/paths";

test("arma un cuadro de canciones a mano, lo juega hasta el campeón y lo publica", async ({ page }) => {
  const [first, second, third, fourth] = TRACK_TITLES as [string, string, string, string];
  await page.goto(es("/me/cards"));
  const form = page.locator("form").filter({ has: page.getByRole("heading", { name: "Nuevo cuadro" }) });
  const songs = form.getByRole("button", { name: "Canciones", exact: true });
  await waitForHydration(songs);
  await songs.click();
  await form.getByRole("button", { name: "4", exact: true }).click();
  await form.getByRole("button", { name: "A mano", exact: true }).click();

  const field = form.getByRole("searchbox", { name: "Buscar una canción" });
  for (const title of [first, second, third, fourth]) {
    const option = form.getByRole("button", { name: new RegExp(title) });
    await fillWhenHydrated(field, title, () => expect(option).toBeVisible({ timeout: 5_000 }));
    await option.click();
  }
  await expect(form.getByText("4 elegidos de 4")).toBeVisible();
  await form.getByRole("button", { name: "Armar cuadro" }).click();

  // Sin notas, la siembra sigue el orden elegido: semifinales 1 contra 4 y 2 contra 3.
  await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
  const pickFirst = page.getByRole("button", { name: `Elige a ${first}` });
  await waitForHydration(pickFirst);
  await pickFirst.click();
  await expect(page.getByRole("button", { name: `${first}, elegido` })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Resolver la ronda por mis notas" }).click();

  await expect(page.getByRole("heading", { name: "Final" })).toBeVisible();
  await page.getByRole("button", { name: `Elige a ${second}` }).click();
  await expect(page.getByRole("heading", { name: "¡Cuadro completo!" })).toBeVisible();

  // Persistencia: tras recargar, el cuadro sigue completo.
  await page.reload();
  await expect(page.getByRole("heading", { name: "¡Cuadro completo!" })).toBeVisible();

  const publicOption = page.getByRole("button", { name: "Pública", exact: true });
  await waitForHydration(publicOption);
  await publicOption.click();
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await page.getByRole("link", { name: "Ver página" }).click();

  await expect(page).toHaveURL(/\/es\/users\/e2e_tester\/cards\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Campeón", { exact: true })).toBeVisible();
  await expect(page.getByText(second).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Semifinales" })).toBeVisible();
});
