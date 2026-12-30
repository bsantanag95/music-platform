import { expect, type Page } from "@playwright/test";
import { waitForHydration } from "./hydration";

/** Abre el menú de las pantallas angostas; en las anchas no existe y no hace nada. */
async function openNarrowMenu(page: Page): Promise<boolean> {
  const menu = page.getByRole("button", { name: "Abrir menú", exact: true });
  await expect(page.getByRole("banner")).toBeVisible();
  if (!(await menu.isVisible())) return false;
  await waitForHydration(menu);
  await menu.click();
  return true;
}

/** Va a una sección por la navegación del encabezado. En pantallas angostas los enlaces están dentro del menú, que se abre primero. */
export async function goToSection(page: Page, name: string): Promise<void> {
  await openNarrowMenu(page);
  await page.getByRole("banner").getByRole("link", { name, exact: true }).click();
}

/** Va a una página propia por el menú de usuario, que en pantallas angostas es parte del mismo menú. */
export async function goToOwnPage(page: Page, username: string, name: string): Promise<void> {
  const banner = page.getByRole("banner");
  if (!(await openNarrowMenu(page))) {
    const userButton = banner.getByRole("button", { name: username, exact: true });
    await waitForHydration(userButton);
    await userButton.click();
  }
  await banner.getByRole("navigation", { name: "Menú de usuario" }).getByRole("link", { name, exact: true }).click();
}
