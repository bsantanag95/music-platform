// Flujo 16 — Enfrentar dos discos «Canción por canción» (feature-map.md, F16; cambios add-versus-albums y add-versus-artists). Desde la ficha de un disco: se arman los
// cruces, se juega hasta empatar, se dice con cuál se queda, se publica y se juega el mismo duelo sin cuenta. Y desde la de un artista, por canciones.

import { expect, test } from "./lib/test";
import { ALBUM_TITLE, ARTIST_NAME, RIVAL_ALBUM, TRACK_TITLES, USER } from "./lib/fixtures";
import { fillWhenHydrated, waitForHydration } from "./lib/hydration";
import { es, seedPaths } from "./lib/paths";

const TITLE = "Duelo de discos E2E";
const [, ...RIVALS] = RIVAL_ALBUM.tracks as [string, string, string, string, string];

test("enfrenta dos discos canción por canción, empata, elige con cuál se queda, lo publica y se juega sin cuenta", async ({ page, browser }) => {
  await page.goto(es(seedPaths().albumPath));
  await page.getByRole("link", { name: "VS: Enfrentar con…" }).first().click();
  await expect(page).toHaveURL(/\/es\/duels\/new\?a=release-group:/);
  const option = page.getByRole("button", { name: new RegExp(RIVAL_ALBUM.title) });
  await fillWhenHydrated(page.getByRole("main").getByRole("searchbox"), RIVAL_ALBUM.title, () => expect(option).toBeVisible({ timeout: 5_000 }));
  await option.click();
  await page.getByRole("link", { name: /^Canción por canción/ }).click();

  await expect(page).toHaveURL(/\/es\/versus\/new\?mode=albumSongs&a=[0-9a-f-]{36}&b=[0-9a-f-]{36}$/);
  const form = page.locator("form[data-game-create='versus']");
  const crossings = form.getByRole("list", { name: "Los cruces" }).getByRole("listitem");
  await expect(crossings).toHaveCount(4);
  // La intro quedó fuera, y se puede volver a poner.
  await expect(form.getByRole("checkbox", { name: /Intro del rival/ })).not.toBeChecked();
  const cell = (title: string) => form.getByRole("button", { name: new RegExp(`^${title}, cruce`) });
  await waitForHydration(cell(TRACK_TITLES[0]!));
  await cell(RIVALS[0]!).click();
  await cell(RIVALS[3]!).click();
  await expect(crossings.first()).toContainText(RIVALS[3]!);
  await form.getByRole("textbox", { name: "Nombre" }).fill(TITLE);
  await form.getByRole("button", { name: "Crear duelo" }).click();

  await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
  const start = page.getByRole("button", { name: "Jugar", exact: true });
  await waitForHydration(start);
  await start.click();
  const game = page.getByRole("dialog", { name: `Jugar ${TITLE}` });
  const mine = (index: number) => game.getByRole("button", { name: `Elige ${TRACK_TITLES[index]}, de ${ALBUM_TITLE}` });
  const rival = (index: number) => game.getByRole("button", { name: `Elige ${RIVALS[index]}, de ${RIVAL_ALBUM.title}` });
  await expect(game.getByRole("heading", { name: "Cruce 1 de 4" })).toBeVisible();
  await expect(rival(3)).toBeVisible();
  await mine(0).click();
  await expect(game.getByRole("heading", { name: "Cruce 2 de 4" })).toBeVisible();
  await rival(1).click();
  await expect(game.getByRole("heading", { name: "Cruce 3 de 4" })).toBeVisible();
  await game.getByRole("button", { name: "No conozco alguna" }).click();
  await expect(game.getByRole("heading", { name: "Cruce 4 de 4" })).toBeVisible();
  await game.getByRole("button", { name: "No conozco alguna" }).click();
  await expect(game.getByRole("heading", { name: "Empate a 1. ¿Con cuál te quedas?" })).toBeVisible();
  await game.getByRole("button", { name: `Te quedas con ${RIVAL_ALBUM.title}` }).click();
  await expect(game).toBeHidden();
  await page.reload();
  const result = page.getByRole("region", { name: `Resultado de ${TITLE}` });
  await expect(result.getByRole("heading", { name: RIVAL_ALBUM.title })).toBeVisible();
  await expect(result.getByText("Empate, decidido por quien jugó")).toBeVisible();

  const publicOption = page.getByRole("button", { name: "Todos", exact: true });
  await waitForHydration(publicOption);
  await publicOption.click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await page.getByRole("link", { name: "Ver página" }).click();
  await expect(page).toHaveURL(/\/es\/users\/e2e_tester\/cards\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("region", { name: `Resultado de ${TITLE}` })).toBeVisible();

  // Sin cuenta, desde la lista de Torneos: se juega lo mismo, el resultado de la gente sigue tapado y nada llega al servidor.
  const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await visitor.newPage();
  await guest.goto(es("/tournaments/versus"));
  await guest.getByRole("link", { name: new RegExp(TITLE) }).first().click();
  await expect(guest.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await expect(guest.getByText("Faltan 2 jugadas para ver el resultado de la gente.")).toBeVisible();
  const play = guest.getByRole("button", { name: "Jugar", exact: true });
  await waitForHydration(play);
  await expect(play).toBeEnabled();
  await play.click();
  for (const [index, title] of TRACK_TITLES.entries()) {
    await guest.getByRole("button", { name: `Elige ${title}, de ${ALBUM_TITLE}` }).click();
    if (index === 1) await expect(guest.getByRole("heading", { name: "Cruce 3 de 4" })).toBeVisible();
    if (index === 2) await expect(guest.getByRole("heading", { name: `Ya ganó ${ALBUM_TITLE}, queda 1` })).toBeVisible();
  }
  await expect(guest.getByText(`Gana ${ALBUM_TITLE}, 4 a 0`)).toBeVisible();
  await expect(guest.getByRole("button", { name: "Compartir mi partida" })).toBeVisible();
  await expect(guest.getByText("1 jugada", { exact: true }).first()).toBeVisible();
  await visitor.close();
});

test("enfrenta dos artistas: por discos dice cuántos faltan; por canciones agrega una desde un disco y gana el artista", async ({ page }) => {
  const title = "Duelo de artistas E2E";
  await page.goto(es(seedPaths().artistPath));
  await page.getByRole("link", { name: "VS: Enfrentar con…" }).first().click();
  await expect(page).toHaveURL(/\/es\/duels\/new\?a=artist:/);
  const option = page.getByRole("button", { name: new RegExp(RIVAL_ALBUM.artist) });
  await fillWhenHydrated(page.getByRole("main").getByRole("searchbox"), RIVAL_ALBUM.artist, () => expect(option).toBeVisible({ timeout: 5_000 }));
  await option.click();
  await page.getByRole("link", { name: /^Disco por disco/ }).click();

  await expect(page).toHaveURL(/\/es\/versus\/new\?mode=artistAlbums&a=[0-9a-f-]{36}&b=[0-9a-f-]{36}$/);
  const form = page.locator("form[data-game-create='versus']");
  await expect(form.getByRole("list", { name: `Discos de ${RIVAL_ALBUM.artist}` }).getByRole("checkbox")).toHaveCount(1);
  await expect(form.getByText(/Faltan 2 discos de/)).toBeVisible();

  const songs = form.getByRole("button", { name: "Dos artistas, canción por canción" });
  await waitForHydration(songs);
  await songs.click();
  const crossings = form.getByRole("list", { name: "Los cruces" }).getByRole("listitem");
  await expect(crossings).toHaveCount(4);
  await form.getByRole("list", { name: `Canciones de ${ARTIST_NAME}` }).getByRole("checkbox", { name: new RegExp(TRACK_TITLES[3]!) }).click();
  await expect(crossings).toHaveCount(3);
  await form.getByRole("button", { name: "Agregar canciones de sus discos" }).first().click();
  await form.getByRole("button", { name: ALBUM_TITLE }).click();
  await form.getByRole("list", { name: `Canciones de ${ALBUM_TITLE}` }).getByRole("checkbox", { name: new RegExp(TRACK_TITLES[3]!) }).click();
  await expect(crossings).toHaveCount(4);
  await form.getByRole("textbox", { name: "Nombre" }).fill(title);
  await form.getByRole("button", { name: "Crear duelo" }).click();

  await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
  const start = page.getByRole("button", { name: "Jugar", exact: true });
  await waitForHydration(start);
  await start.click();
  const game = page.getByRole("dialog", { name: `Jugar ${title}` });
  for (const [index] of TRACK_TITLES.entries()) {
    if (index < 3) await expect(game.getByRole("heading", { name: `Cruce ${index + 1} de 4` })).toBeVisible();
    else await expect(game.getByRole("heading", { name: `Ya ganó ${ARTIST_NAME}, queda 1` })).toBeVisible();
    await game.getByRole("button", { name: new RegExp(`, de ${ARTIST_NAME}$`) }).click();
  }
  await expect(game).toBeHidden();
  await expect(page.getByRole("region", { name: `Resultado de ${title}` }).getByRole("heading", { name: ARTIST_NAME })).toBeVisible();
});

// En vivo (cambio add-versus-live). Lo crea `e2e_invitada`: el usuario de prueba ya tiene en curso el torneo en vivo de F12, y el tope es uno.
test("publica un «Canción por canción» en vivo, lo vota y el marcador sigue tapado", async ({ browser }) => {
  const LIVE_TITLE = "Duelo en vivo E2E";
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto(es("/auth/login"));
  const submit = page.getByRole("button", { name: "Iniciar sesión", exact: true });
  await waitForHydration(submit);
  await page.getByLabel("Email o nombre de usuario").fill(USER.guestUsername);
  await page.getByLabel("Contraseña", { exact: true }).fill(USER.password);
  await submit.click();
  await expect(page).not.toHaveURL(/\/auth\/login/);

  await page.goto(es("/live/new"));
  // Un reintento encuentra el duelo del intento anterior en curso: se sigue desde él.
  if ((await page.locator("[data-live-ineligible='limit']").count()) > 0) {
    await page.goto(es("/live"));
    await page.getByRole("link", { name: new RegExp(LIVE_TITLE) }).first().click();
  } else {
    await page.getByRole("link", { name: "Arma un «Canción por canción» en vivo" }).click();
    await expect(page).toHaveURL(/\/es\/versus\/new\?live=1$/);
    const form = page.locator("form[data-game-create='versus']");
    await expect(form.getByRole("button", { name: "En vivo", exact: true })).toHaveAttribute("aria-pressed", "true");
    for (const title of [ALBUM_TITLE, RIVAL_ALBUM.title]) {
      const field = form.getByRole("searchbox").first();
      const option = form.getByRole("button", { name: new RegExp(`^${title}`) });
      await fillWhenHydrated(field, title, () => expect(option.first()).toBeVisible({ timeout: 5_000 }));
      await option.first().click();
    }
    await expect(form.getByRole("list", { name: "Los cruces" }).getByRole("listitem")).toHaveCount(4);
    await form.getByRole("button", { name: "1 hora", exact: true }).click();
    await form.getByRole("textbox", { name: "Nombre" }).fill(LIVE_TITLE);
    await expect(form.getByText(/^4 cruces, termina /)).toBeVisible();
    await form.getByRole("button", { name: "Publicar duelo" }).click();
  }

  await expect(page).toHaveURL(/\/es\/live\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: LIVE_TITLE })).toBeVisible();
  await expect(page.locator("[data-live-clock]")).toContainText("Cierra en");
  const progress = page.locator("[data-live-progress]");
  const vote = page.getByRole("button", { name: `Votar por ${TRACK_TITLES[0]}, de ${ALBUM_TITLE}` });
  await waitForHydration(vote);
  await vote.click();
  await expect(progress).toHaveText("Te faltan 3 de 4");
  await page.getByRole("button", { name: "Siguiente sin votar" }).click();
  await page.keyboard.press("Enter");
  await expect(progress).toHaveText("Te faltan 2 de 4");
  for (const index of [2, 3]) await page.getByRole("button", { name: `Votar por ${TRACK_TITLES[index]}, de ${ALBUM_TITLE}` }).click();
  await expect(progress).toContainText("Votaste todo. El resultado sale el");
  await expect(page.getByText("El marcador se revela al cierre")).toBeVisible();
  const url = page.url();
  await context.close();

  // Sin sesión: se ve en la lista, sin quién va ganando, y tocar una canción invita a entrar.
  const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await visitor.newPage();
  await guest.goto(es("/live"));
  const row = guest.getByRole("link", { name: new RegExp(LIVE_TITLE) }).first();
  await expect(row).toContainText("4 cruces");
  await expect(row).not.toContainText("Gana");
  await guest.goto(url);
  const first = guest.getByRole("button", { name: `Votar por ${TRACK_TITLES[0]}, de ${ALBUM_TITLE}` });
  await waitForHydration(first);
  await first.click();
  await expect(guest.locator("[data-duel-invite]")).toBeVisible();
  await visitor.close();
});
