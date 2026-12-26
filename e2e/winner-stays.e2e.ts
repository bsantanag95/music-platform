// Flujo 15 — Crear y jugar «El que gana sigue» (feature-map.md, F15; cambio add-winner-stays-format). Cuatro canciones en orden a mano: se
// juegan los tres duelos, se cambia el primero (borra los dos que siguen), se publica y se juega el mismo torneo sin cuenta.

import { expect, test } from "./lib/test";
import { TRACK_TITLES } from "./lib/fixtures";
import { fillWhenHydrated, waitForHydration } from "./lib/hydration";
import { es } from "./lib/paths";

const TITLE = "Sigue E2E de prueba";

test("arma «El que gana sigue», lo juega, cambia el primer duelo, lo publica y se juega sin cuenta", async ({ page, browser }) => {
  const [first, second, third, fourth] = TRACK_TITLES as [string, string, string, string];
  await page.goto(es("/tournaments/winner-stays"));
  await expect(page.getByRole("link", { name: /^El que gana sigue/ }).first()).toHaveAttribute("aria-current", "page");
  await page.goto(es("/winner-stays/new"));
  const form = page.locator("form[data-game-create='winnerStays']");
  const songs = form.getByRole("button", { name: "Canciones", exact: true });
  await waitForHydration(songs);
  await expect(form.getByRole("button", { name: "Músicos", exact: true })).toHaveCount(0);
  await songs.click();
  await form.getByRole("button", { name: "Los elijo yo", exact: true }).click();
  const field = form.getByRole("searchbox", { name: "Buscar una canción" });
  for (const title of [first, second, third, fourth]) {
    const option = form.getByRole("button", { name: new RegExp(`^${title}`) });
    await fillWhenHydrated(field, title, () => expect(option).toBeVisible({ timeout: 5_000 }));
    await option.click();
  }
  // Al azar, la vista previa no dice quién empieza; a mano, sí.
  await expect(form.locator("[data-entry-preview]")).not.toContainText(first);
  await form.getByRole("button", { name: "A mano", exact: true }).click();
  await expect(form.locator("[data-entry-preview]")).toContainText(first);
  await form.getByRole("textbox", { name: "Nombre" }).fill(TITLE);
  await form.getByRole("button", { name: "Crear partida" }).click();

  await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
  const start = page.getByRole("button", { name: "Empezar", exact: true });
  await waitForHydration(start);
  await start.click();
  const game = page.getByRole("dialog", { name: `Jugar ${TITLE}` });
  await expect(game.getByRole("heading", { name: "Duelo 1 de 3" })).toBeVisible();
  await game.getByRole("button", { name: `Elige a ${first}` }).click();
  // Quien ganó sigue, contra quien entra.
  await expect(game.getByRole("heading", { name: "Duelo 2 de 3" })).toBeVisible();
  await expect(game.getByRole("button", { name: `Elige a ${first}, que lleva 1 ganado` })).toBeVisible();
  await game.getByRole("button", { name: `No conozco a ${third}` }).click();
  await expect(game.getByRole("heading", { name: "Último duelo" })).toBeVisible();
  await game.getByRole("button", { name: `Elige a ${fourth}` }).click();
  await expect(game).toBeHidden();
  await expect(page.getByRole("heading", { name: fourth, level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Así fue la cadena" })).toBeVisible();

  // Cambiar el primero borra los dos que siguieron.
  const change = page.getByRole("button", { name: "Cambiar un duelo" });
  await waitForHydration(change);
  await change.click();
  await game.getByRole("button", { name: /^Duelo anterior/ }).click();
  await game.getByRole("button", { name: /^Duelo anterior/ }).click();
  await expect(game.getByRole("heading", { name: "Duelo 1 de 3" })).toBeVisible();
  await game.getByRole("button", { name: `Elige a ${second}` }).click();
  await expect(page.getByText("Se borran 2 duelos que vinieron después.")).toBeVisible();
  await page.getByRole("button", { name: "Cambiar", exact: true }).click();
  await expect(game.getByRole("heading", { name: "Duelo 2 de 3" })).toBeVisible();
  await game.getByRole("button", { name: new RegExp(`^Elige a ${second}`) }).click();
  await expect(game.getByRole("heading", { name: "Último duelo" })).toBeVisible();
  await game.getByRole("button", { name: new RegExp(`^Elige a ${second}`) }).click();
  await expect(game).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { name: second, level: 2 })).toBeVisible();

  const publicOption = page.getByRole("button", { name: "Todos", exact: true });
  await waitForHydration(publicOption);
  await publicOption.click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await page.getByRole("link", { name: "Ver página" }).click();
  await expect(page).toHaveURL(/\/es\/users\/e2e_tester\/cards\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: second, level: 2 })).toBeVisible();

  // Sin cuenta, desde la lista de Torneos: se juega lo mismo y nada llega al servidor.
  const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await visitor.newPage();
  await guest.goto(es("/tournaments/winner-stays"));
  await guest.getByRole("link", { name: new RegExp(TITLE) }).first().click();
  await expect(guest.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await expect(guest.getByText("1 jugada", { exact: true }).first()).toBeVisible();
  const play = guest.getByRole("button", { name: "Jugar", exact: true });
  await waitForHydration(play);
  await expect(play).toBeEnabled();
  await play.click();
  await guest.getByRole("button", { name: `Elige a ${first}` }).click();
  await expect(guest.getByRole("heading", { name: "Duelo 2 de 3" })).toBeVisible();
  await guest.getByRole("button", { name: `Elige a ${third}` }).click();
  await expect(guest.getByRole("heading", { name: "Último duelo" })).toBeVisible();
  await guest.getByRole("button", { name: new RegExp(`^Elige a ${third}`) }).click();
  await expect(guest.getByText(`Tu campeón: ${third}`)).toBeVisible();
  await expect(guest.getByRole("button", { name: "Compartir mi partida" })).toBeVisible();
  await expect(guest.getByText("1 jugada", { exact: true }).first()).toBeVisible();
  await visitor.close();
});
