// Flujo 11 — Crear una liga y votar su jornada (feature-map.md, F11; cambio add-tournaments-phase5). Usa la sesión del usuario de
// prueba y los ocho solistas sembrados: una liga de una división de 4 con jornadas diarias, el voto en un duelo de la jornada 1 y su
// reflejo en la página de la liga. El cierre de las jornadas y la tabla con puntos los cubre el smoke test `leagues`.

import { expect, test } from "./lib/test";
import { GROUP_ARTISTS } from "./lib/fixtures";
import { fillWhenHydrated, waitForHydration } from "./lib/hydration";
import { openCreateMenu } from "./lib/create-menu";
import { es } from "./lib/paths";

test("crea una liga de artistas, vota un duelo de su jornada y pone un enlace para escuchar", async ({ page, browser }) => {
  const entrants = GROUP_ARTISTS.slice(0, 4);
  await page.goto(es("/tournaments"));
  const menu = await openCreateMenu(page);
  await menu.getByRole("link", { name: /^Liga\b/ }).click();
  await expect(page).toHaveURL(/\/es\/leagues\/new$/);

  const form = page.locator("form[data-game-create='league']");
  const title = form.getByRole("textbox", { name: "Nombre" });
  await fillWhenHydrated(title, "Liga E2E de solistas", () => expect(title).toHaveValue("Liga E2E de solistas"));
  await form.getByRole("button", { name: "Diarias", exact: true }).click();
  const field = form.getByRole("searchbox", { name: "Buscar un artista" });
  for (const name of entrants) {
    const option = form.getByRole("button", { name: new RegExp(`^${name}`) });
    await fillWhenHydrated(field, name, () => expect(option).toBeVisible({ timeout: 5_000 }));
    await option.click();
  }
  await expect(form.getByRole("status")).toHaveText("3 jornadas, lista para empezar");
  const submit = form.getByRole("button", { name: "Publicar liga" });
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

  // Un enlace de referencia para un participante (add-tournament-listen-links).
  const editor = page.locator("[data-listen-editor]");
  await waitForHydration(editor.locator("summary"));
  await editor.locator("summary").click();
  const field1 = editor.getByRole("textbox", { name: entrants[0]! });
  await field1.fill("https://youtu.be/dQw4w9WgXcQ?si=e2e");
  await editor.getByRole("button", { name: `Guardar el enlace de ${entrants[0]}` }).click();
  await expect(editor.getByText("Enlace guardado.")).toBeVisible();
  await expect(field1).toHaveValue("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  const leagueUrl = page.url();

  // Otra persona, sin sesión: no edita, y en el duelo ve ese enlace primero y las búsquedas después. Escuchar no vota.
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const visitor = await context.newPage();
  await visitor.goto(leagueUrl);
  await expect(visitor.getByRole("heading", { name: "Liga E2E de solistas" })).toBeVisible();
  await expect(visitor.locator("[data-listen-editor]")).toHaveCount(0);
  await visitor.locator("[data-league-matchday] [data-league-match]").filter({ hasText: entrants[0]! }).click();
  const listen = visitor.getByRole("button", { name: `Escuchar: ${entrants[0]}` });
  await waitForHydration(listen);
  await listen.click();
  await expect(visitor.getByRole("link", { name: "Escuchar en YouTube" })).toHaveAttribute("href", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await expect(visitor.getByRole("link", { name: "Buscar en Spotify" })).toBeVisible();
  await expect(visitor.getByRole("button", { name: "Reportar enlace" })).toHaveCount(0);
  await expect(visitor).toHaveURL(/\/es\/duels\/[0-9a-f-]{36}$/);
  await context.close();
});
