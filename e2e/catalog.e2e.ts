// Flujo 2 — Buscar y abrir un álbum (feature-map.md, F2).

import { expect, test } from "./lib/test";
import { ALBUM_TITLE, ARTIST_NAME, TRACK_TITLES } from "./lib/fixtures";
import { fillWhenHydrated } from "./lib/hydration";

test("busca un álbum por título, lo abre y ve su ficha con la lista de canciones", async ({ page }) => {
  await page.goto("/es/search?type=album");
  // El cuadro del encabezado tiene el mismo nombre accesible: se acota al contenido principal.
  const main = page.getByRole("main");
  const field = main.getByRole("combobox", { name: "Texto a buscar" });
  // El desplegable solo se abre cuando React tiene el texto.
  await fillWhenHydrated(field, "Álbum E2E", () => expect(field).toHaveAttribute("aria-expanded", "true", { timeout: 1_000 }));
  await main.getByRole("button", { name: "Buscar", exact: true }).click();

  const result = page.getByRole("link", { name: new RegExp(ALBUM_TITLE) });
  await expect(result).toBeVisible();
  await result.click();

  await expect(page).toHaveURL(/\/es\/album\//);
  await expect(page.getByRole("heading", { name: ALBUM_TITLE, level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: ARTIST_NAME }).first()).toBeVisible();

  const songs = page.getByRole("region", { name: "Canciones" });
  for (const title of TRACK_TITLES) {
    await expect(songs.getByRole("link", { name: title })).toBeVisible();
  }
});

test("una búsqueda sin coincidencias en el catálogo no rompe la página", async ({ page }) => {
  await page.goto("/es/search?type=album&q=zzz-no-existe-e2e");
  await expect(page.getByRole("heading", { name: "Buscar", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(ALBUM_TITLE) })).toHaveCount(0);
});

// ADR 0107: React perdía a veces el aviso de que la página nueva ya estaba, y el filtro no hacía nada hasta recargar. Fallaba
// uno de cada dos o tres clics, así que se repite: con el defecto, veinte seguidos no salen.
test("los filtros rápidos de la búsqueda responden siempre", async ({ page }) => {
  test.setTimeout(120_000);
  const filters = page.getByRole("main").getByRole("link");
  for (let click = 0; click < 10; click++) {
    // Se carga de nuevo cada vez: el defecto depende de que la página llegue por partes a un router recién iniciado.
    await page.goto(`/es/search?type=album&q=${encodeURIComponent(ALBUM_TITLE)}`);
    await filters.filter({ hasText: /^De estudio$/ }).click();
    await expect(page).toHaveURL(/category=studio/, { timeout: 8_000 });
    await filters.filter({ hasText: /^1970s$/ }).click();
    await expect(page).toHaveURL(/decade=1970/, { timeout: 8_000 });
  }
});
