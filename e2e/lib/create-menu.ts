import type { Page } from "@playwright/test";
import { waitForHydration } from "./hydration";

/** Abre «Crear» de Torneos: el botón solo despliega sus opciones ya hidratado. */
export async function openCreateMenu(page: Page): Promise<void> {
  const trigger = page.getByRole("button", { name: "Crear", exact: true });
  await waitForHydration(trigger);
  await trigger.click();
}
