import type { Locator, Page } from "@playwright/test";
import { waitForHydration } from "./hydration";

/** Abre «Crear» de Torneos: el botón solo despliega sus opciones ya hidratado. */
export async function openCreateMenu(page: Page): Promise<Locator> {
  const trigger = page.getByRole("button", { name: "Crear", exact: true });
  await waitForHydration(trigger);
  await trigger.click();
  // La portada repite las mismas opciones si falta un formato: se elige en el menú.
  return page.locator("[data-create-menu]");
}
