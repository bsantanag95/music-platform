// Flujo 7 — Armar un cuadro, jugarlo y publicarlo (feature-map.md, F7; cambio add-tournaments-phase1 tramo B). Usa la sesión del usuario
// de prueba: cuatro canciones elegidas a mano, el juego en su propia pantalla (redesign-bracket-play): un cruce a mano, el resto de la ronda por notas en el cuadro, la final, y la
// página pública con el campeón.

import { expect, test } from "./lib/test";
import { GROUP_ARTISTS, GROUPS_BRACKET_TITLE, RIVAL_BRACKET_TITLE, TRACK_TITLES, USER } from "./lib/fixtures";
import { fillWhenHydrated, waitForHydration } from "./lib/hydration";
import { es, seedPaths } from "./lib/paths";

test("arma un cuadro de canciones a mano, lo juega hasta el campeón y lo publica", async ({ page }) => {
  const [first, second, third, fourth] = TRACK_TITLES as [string, string, string, string];
  await page.goto(es("/me/games"));
  const create = page.getByRole("button", { name: "Crear" });
  await waitForHydration(create);
  await create.click();
  await page.getByRole("link", { name: /^Cuadro/ }).first().click();
  await expect(page).toHaveURL(/\/es\/brackets\/new$/);
  const form = page.locator("form[data-game-create='bracket']");
  const songs = form.getByRole("button", { name: "Canciones", exact: true });
  await waitForHydration(songs);
  await songs.click();
  await form.getByRole("button", { name: "Los elijo yo", exact: true }).click();

  const field = form.getByRole("searchbox", { name: "Buscar una canción" });
  for (const title of [first, second, third, fourth]) {
    const option = form.getByRole("button", { name: new RegExp(`^${title}`) });
    await fillWhenHydrated(field, title, () => expect(option).toBeVisible({ timeout: 5_000 }));
    await option.click();
  }
  // La frase dice qué cuadro sale y la vista previa muestra sus cruces (redesign-game-creation-forms): 1 contra 4.
  await expect(form.getByRole("status")).toHaveText("Cuadro de 4, completo");
  const firstMatch = form.locator("[data-preview-match]").first();
  await expect(firstMatch).toContainText(first);
  await expect(firstMatch).toContainText(fourth);
  // La ayuda de un campo se abre con el teclado y se cierra con Escape, con el foco en su «?».
  const help = form.getByRole("button", { name: "Ayuda: Formato" });
  await help.press("Enter");
  await expect(form.getByText(/^Eliminación: el que pierde queda fuera/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(help).toHaveAttribute("aria-expanded", "false");
  await expect(help).toBeFocused();
  await form.getByRole("button", { name: "Crear cuadro" }).click();

  // Sin notas, la siembra sigue el orden elegido: semifinales 1 contra 4 y 2 contra 3.
  await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Así quedará el cuadro" })).toBeVisible();
  const start = page.getByRole("button", { name: "Empezar torneo" });
  await waitForHydration(start);
  await start.click();
  const game = page.getByRole("dialog", { name: /^Jugar / });
  await expect(page).toHaveURL(/\?view=play$/);
  await game.getByRole("button", { name: `Elige a ${first}` }).click();
  await expect(game.getByRole("button", { name: `Elige a ${third}` })).toBeVisible();
  // «Cruce anterior» lo muestra con su ganador y sigue sin borrar nada.
  await game.getByRole("button", { name: /^Cruce anterior/ }).click();
  await game.getByRole("button", { name: `${first}, elegido` }).click();
  await expect(game.getByRole("button", { name: `Elige a ${third}` })).toBeVisible();

  // Recargar vuelve al juego y «Atrás» sale a la página, que dice cuánto falta.
  await page.reload();
  await expect(game.getByRole("button", { name: `Elige a ${third}` })).toBeVisible();
  // «Atrás» se escucha recién cuando la página terminó de arrancar, unas centésimas después de hidratar los botones. Que el juego responda
  // a un clic lo demuestra.
  const board = game.getByRole("button", { name: "Cuadro", exact: true });
  await expect(async () => {
    await board.click();
    await expect(board).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Así va el cuadro" })).toBeVisible();
  await expect(page.getByText("1 de 3 cruces")).toBeVisible();

  // La segunda forma de resolver: el cuadro.
  const resume = page.getByRole("button", { name: "Continuar torneo" });
  await waitForHydration(resume);
  await resume.click();
  await game.getByRole("button", { name: "Cuadro", exact: true }).click();
  await game.getByRole("button", { name: "Resolver la ronda por mis notas" }).click();
  await expect(game.getByRole("button", { name: "Final", exact: true })).toHaveAttribute("aria-pressed", "true");
  await game.getByRole("button", { name: "Duelo", exact: true }).click();
  await game.getByRole("button", { name: `Elige a ${second}` }).click();

  // Al decidir la final, el juego se cierra en la página con el campeón. Persistencia: tras recargar sigue ahí.
  await expect(game).toBeHidden();
  await expect(page.getByRole("heading", { name: "Así terminó el cuadro" })).toBeVisible();
  await expect(page.getByRole("heading", { name: second, level: 2 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: second, level: 2 })).toBeVisible();

  // Los mismos participantes, ordenados en una tier list propia (split-play-hub-phase3); después se vuelve al cuadro.
  const toTier = page.getByRole("button", { name: "Ordénalos en una tier list" });
  await waitForHydration(toTier);
  const bracketUrl = page.url();
  await toTier.click();
  await expect(page).not.toHaveURL(bracketUrl);
  await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Sin escuchar / sin valorar").first()).toBeVisible();
  await page.goto(bracketUrl);

  const publicOption = page.getByRole("button", { name: "Todos", exact: true });
  await waitForHydration(publicOption);
  await publicOption.click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await page.getByRole("link", { name: "Ver página" }).click();

  await expect(page).toHaveURL(/\/es\/users\/e2e_tester\/cards\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: second, level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Así terminó el cuadro" })).toBeVisible();

  // Video corto (add-tournaments-phase6): se graba en el navegador, en tiempo real (unos 10 s), y queda para descargar.
  const shareButton = page.getByRole("button", { name: "Compartir", exact: true }).first();
  await waitForHydration(shareButton);
  await shareButton.click();
  const createVideo = page.getByRole("button", { name: "Crear video" });
  // El WebKit de Playwright no siempre trae grabación (Safari sí): sin ella, la app no debe ofrecer el video.
  if (!(await page.evaluate(() => typeof MediaRecorder !== "undefined"))) {
    await expect(page.getByRole("button", { name: "Copiar enlace" }).first()).toBeVisible();
    await expect(createVideo).toHaveCount(0);
    return;
  }
  await createVideo.click();
  const video = page.getByRole("link", { name: "Descargar video" });
  await expect(video).toBeVisible({ timeout: 40_000 });
  await expect(video).toHaveAttribute("download", /\.(mp4|webm)$/);
});

// Flujo 8 — «Arma la tuya» sobre el cuadro de otra persona y la página del torneo (feature-map.md, F8; cambio add-tournaments-phase2).
// La otra persona sembrada publicó un cuadro de las cuatro canciones jugado a mano: el usuario de prueba juega el mismo torneo, elige un
// cruce a mano y la página del torneo cuenta las dos jugadas.
test("juega el cuadro de otra persona con «Arma la tuya» y ve el torneo", async ({ page }) => {
  const [first, second, , fourth] = TRACK_TITLES as [string, string, string, string];
  const { rivalBracketPath } = seedPaths();
  await page.goto(es(rivalBracketPath));
  await expect(page.getByRole("heading", { name: RIVAL_BRACKET_TITLE })).toBeVisible();

  const play = page.getByRole("button", { name: "Arma la tuya" });
  const own = page.getByRole("link", { name: "Tu cuadro en este torneo" });
  // Un reintento encuentra el cuadro ya creado: el enlace lleva al mismo editor.
  if (await own.isVisible()) {
    await own.click();
  } else {
    await waitForHydration(play);
    await play.click();
  }
  await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
  // Mismos participantes y siembra: la primera semifinal es la primera canción contra la cuarta.
  // En un reintento esa elección ya está hecha: «Cruce anterior» vuelve a ella.
  const enter = page.getByRole("button", { name: /^(Empezar|Continuar) torneo$/ });
  await waitForHydration(enter);
  const started = (await enter.textContent()) === "Continuar torneo";
  await enter.click();
  if (!started) await page.getByRole("button", { name: `Elige a ${fourth}` }).click();
  await expect(page.getByRole("button", { name: `Elige a ${second}` })).toBeVisible();
  await page.getByRole("button", { name: /^Cruce anterior/ }).click();
  await expect(page.getByRole("button", { name: `${fourth}, elegido` })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: `Elige a ${first}` })).toBeVisible();

  await page.goto(es(rivalBracketPath));
  await expect(page.getByRole("link", { name: "Tu cuadro en este torneo" })).toBeVisible();
  await page.getByRole("link", { name: "Ver el torneo" }).click();
  await expect(page).toHaveURL(/\/es\/tournaments\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: RIVAL_BRACKET_TITLE })).toBeVisible();
  await expect(page.getByText("2 jugadas")).toBeVisible();
  await expect(page.getByText("Falta 1 jugada para ver el cuadro de la comunidad.")).toBeVisible();
  // El cuadro propio no es público (nace para seguidores, add-bracket-default-audience): solo aparece el de la otra persona.
  const brackets = page.getByRole("region", { name: "Cuadros de quienes lo jugaron" });
  await expect(brackets.getByRole("link")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Tu cuadro en este torneo" })).toBeVisible();
});

// Flujo 14 — Jugar un torneo sin cuenta y guardarlo al entrar (feature-map.md, F14; cambio add-anonymous-tournament-play). Va después de F8:
// guardar suma una jugada, y F8 cuenta las del torneo. Sin sesión, lo jugado queda en el navegador; al entrar desde «Ya tengo cuenta», la
// página del torneo crea el cuadro con esas elecciones.
test.describe("sin sesión", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("juega un torneo sin cuenta, lo conserva al recargar y lo guarda al iniciar sesión", async ({ page }) => {
    const [first, second, third] = TRACK_TITLES as [string, string, string, string];
    const { rivalTournamentPath } = seedPaths();
    await page.goto(es(rivalTournamentPath));
    await expect(page.getByRole("heading", { level: 1, name: RIVAL_BRACKET_TITLE })).toBeVisible();
    await expect(page.getByText("2 jugadas")).toBeVisible();

    const play = page.getByRole("button", { name: "Jugar", exact: true });
    await waitForHydration(play);
    await expect(play).toBeEnabled();
    await play.click();
    // La siembra del torneo: primera contra cuarta y segunda contra tercera.
    await page.getByRole("button", { name: `Elige a ${first}` }).click();
    await expect(page.getByRole("button", { name: `Elige a ${third}` })).toBeVisible();
    await page.getByRole("button", { name: `Elige a ${second}` }).click();
    // Completar una ronda muestra quiénes pasan antes de seguir.
    await page.getByRole("button", { name: "Jugar la final" }).click();
    await page.getByRole("button", { name: `Elige a ${first}` }).click();
    await expect(page.getByText(`Tu campeón: ${first}`)).toBeVisible();
    // Nada llegó al servidor: el torneo sigue con dos jugadas.
    await expect(page.getByText("2 jugadas")).toBeVisible();

    await page.reload();
    await expect(page.getByText(`Tu campeón: ${first}`)).toBeVisible();

    const login = page.getByRole("link", { name: "Ya tengo cuenta" });
    await waitForHydration(login);
    await login.click();
    await expect(page).toHaveURL(/\/es\/auth\/login\?torneo=[0-9a-f-]{36}$/);
    const submit = page.getByRole("button", { name: "Iniciar sesión", exact: true });
    await waitForHydration(submit);
    await page.getByLabel("Email o nombre de usuario").fill(USER.guestUsername);
    await page.getByLabel("Contraseña", { exact: true }).fill(USER.password);
    await submit.click();

    await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: "Así terminó el cuadro" })).toBeVisible();
    await expect(page.getByText(first).first()).toBeVisible();

    // Guardado: ahora cuenta, y la copia del navegador ya no está.
    await page.goto(es(rivalTournamentPath));
    await expect(page.getByText("3 jugadas")).toBeVisible();
    await expect(page.getByRole("link", { name: "Tu cuadro en este torneo" })).toBeVisible();
    expect(await page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith("tournament-play:")))).toEqual([]);
  });

  // add-anonymous-play-from-shared-bracket: desde el cuadro compartido se juega lo mismo, sin pasar por el registro.
  test("juega sin cuenta desde el cuadro compartido de otra persona y sigue en la página del torneo", async ({ page }) => {
    const [first, second, , fourth] = TRACK_TITLES as [string, string, string, string];
    const { rivalBracketPath, rivalTournamentPath } = seedPaths();
    // Las jugadas de antes: depende de si el test anterior ya guardó su cuadro.
    await page.goto(es(rivalTournamentPath));
    const plays = (await page.getByText(/^\d+ jugadas?$/).first().textContent())?.trim() ?? "";
    expect(plays).toMatch(/^\d+ jugadas?$/);
    await page.goto(es(rivalBracketPath));
    await expect(page.getByRole("heading", { level: 1, name: RIVAL_BRACKET_TITLE })).toBeVisible();
    await expect(page.getByRole("link", { name: "Arma la tuya" })).toHaveCount(0);

    const play = page.getByRole("button", { name: "Jugar", exact: true });
    await waitForHydration(play);
    await expect(play).toBeEnabled();
    await play.click();
    // La siembra del torneo: primera contra cuarta.
    await expect(page.getByRole("button", { name: `Elige a ${fourth}` })).toBeVisible();
    await page.getByRole("button", { name: `Elige a ${first}` }).click();
    // Salir cuando ya se ve el cruce siguiente (tras el instante en que se revela el ganador).
    await expect(page.getByRole("button", { name: `Elige a ${second}` })).toBeVisible();
    await page.getByRole("button", { name: "Salir. Queda guardado" }).click();
    await expect(page.getByRole("button", { name: "Seguir jugando" })).toBeVisible();

    // La misma partida en la página del torneo, y nada llegó al servidor.
    await page.goto(es(rivalTournamentPath));
    await expect(page.getByRole("button", { name: "Seguir jugando" })).toBeVisible();
    await expect(page.getByText(plays, { exact: true }).first()).toBeVisible();
  });
});

// Flujo 10 — Jugar un cuadro de grupos (feature-map.md, F10; cambio add-tournaments-phase4). El usuario de prueba tiene un cuadro de
// grupos de ocho artistas sin elecciones: resuelve los dos grupos por sus notas (sin notas, gana la siembra), la eliminación se abre con
// primero contra segundo de otro grupo, la juega hasta el campeón y ve las tablas en la vista del cuadro.
test("juega un cuadro de grupos: grupos, eliminación y tablas", async ({ page }) => {
  await page.goto(es("/me/games"));
  await page.getByRole("link", { name: "Cuadros", exact: true }).click();
  await expect(page).toHaveURL(/\/es\/me\/games\?tab=brackets$/);
  const card = page.getByRole("link", { name: new RegExp(GROUPS_BRACKET_TITLE) });
  await expect(card).toContainText("Faltan 15 cruces");
  await card.click();
  await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
  await expect(page.getByText(/^8 artistas, grupos y después eliminación/)).toBeVisible();

  const start = page.getByRole("button", { name: "Empezar torneo" });
  await waitForHydration(start);
  await start.click();
  const game = page.getByRole("dialog", { name: /^Jugar / });
  await expect(game.getByRole("heading", { name: "Grupo A", level: 1 })).toBeVisible();
  await game.getByRole("button", { name: "Cuadro", exact: true }).click();
  const resolveGroup = game.getByRole("button", { name: "Resolver el grupo por mis notas" });
  await resolveGroup.click();
  await expect(game.getByRole("heading", { name: "Grupo B", level: 1 })).toBeVisible();
  await resolveGroup.click();

  // Grupo A = siembras 1, 4, 5, 8 y B = 2, 3, 6, 7: pasan 1 y 4, 2 y 3; semifinales 1 contra 3 y 2 contra 4.
  await expect(game.getByRole("heading", { name: "Semifinales", level: 1 })).toBeVisible();
  await game.getByRole("button", { name: "Resolver la ronda por mis notas" }).click();
  await expect(game.getByRole("heading", { name: "Final", level: 1 })).toBeVisible();
  await game.getByRole("button", { name: "Duelo", exact: true }).click();
  await game.getByRole("button", { name: `Elige a ${GROUP_ARTISTS[1]}` }).click();
  await expect(page.getByRole("heading", { name: "Así terminó el cuadro" })).toBeVisible();

  const groupA = page.getByRole("table", { name: "Grupo A" });
  await expect(groupA).toContainText(GROUP_ARTISTS[0]!);
  await expect(groupA.getByText("Pasa")).toHaveCount(2);
});

// F13 (add-musician-tournaments): una sugerencia, que puede ser cualquier guitarrista de la base, y tres músicos del buscador.
test("arma un cuadro de guitarristas con una sugerencia y el buscador, y lo juega", async ({ page }) => {
  await page.goto(es("/brackets/new"));
  const form = page.locator("form[data-game-create='bracket']");
  const musicians = form.getByRole("button", { name: "Músicos", exact: true });
  await waitForHydration(musicians);
  await musicians.click();
  await expect(form.getByRole("searchbox")).toHaveCount(0);
  await form.getByRole("button", { name: "Guitarra", exact: true }).click();

  const suggestion = form.getByRole("region", { name: "Guitarristas del catálogo" }).getByRole("listitem").first();
  const favorite = (await suggestion.locator("span").first().textContent())!;
  await suggestion.getByRole("button").click();
  await expect(form.getByRole("button", { name: `Quitar ${favorite}`, exact: true })).toBeVisible();
  const field = form.getByRole("searchbox", { name: "Buscar un músico" });
  for (const name of GROUP_ARTISTS.slice(1, 4)) {
    const option = form.getByRole("button", { name: new RegExp(`^${name}`) }).first();
    await fillWhenHydrated(field, name, () => expect(option).toBeVisible({ timeout: 5_000 }));
    await option.click();
  }
  await expect(form.getByRole("textbox", { name: "Nombre" })).toHaveValue("Mi cuadro de guitarristas");
  await form.getByRole("button", { name: "Crear cuadro" }).click();

  await expect(page).toHaveURL(/\/es\/me\/cards\/[0-9a-f-]{36}$/);
  await expect(page.getByText(/^4 guitarristas, eliminación directa/)).toBeVisible();
  const start = page.getByRole("button", { name: "Empezar torneo" });
  await waitForHydration(start);
  await start.click();
  const game = page.getByRole("dialog", { name: /^Jugar / });
  await expect(game.getByRole("button", { name: "Resolver por mis notas" })).toHaveCount(0);
  // La siembra es el orden elegido: el primero contra el cuarto, el segundo contra el tercero.
  for (const name of [favorite, GROUP_ARTISTS[2]!]) await game.getByRole("button", { name: `Elige a ${name}`, exact: true }).click();
  await game.getByRole("button", { name: "Jugar la final" }).click();
  await game.getByRole("button", { name: `Elige a ${favorite}`, exact: true }).click();
  await expect(game).toBeHidden();
  await expect(page.getByRole("heading", { name: favorite, level: 2 })).toBeVisible();
});
