// Espera a que React haya hidratado un elemento antes de interactuar con él. Sin esto, en `next dev` (que compila
// cada ruta al primer acceso) un clic llega antes que los handlers y el formulario se envía como un GET nativo.
// Es una espera por condición (no un `sleep`): los elementos hidratados llevan las claves de React.
// Esas claves aparecen mientras React aún prepara el árbol, unas centésimas antes de confirmarlo, y un clic en ese intervalo se pierde.
// Por eso se comprueba además que el elemento ya esté en el árbol confirmado.

import { expect, type Locator } from "@playwright/test";

interface Fiber {
  return: Fiber | null;
  child: Fiber | null;
  sibling: Fiber | null;
  alternate: Fiber | null;
  stateNode: unknown;
}

/** Corre en el navegador: baja desde la raíz confirmada de React hasta el elemento; si falta un eslabón, su árbol aún no se confirmó. */
function isCommitted(el: Element): boolean {
  const key = Object.keys(el).find((k) => k.startsWith("__reactFiber"));
  if (!key) return false;
  const path: Fiber[] = [];
  for (let f: Fiber | null = (el as unknown as Record<string, Fiber>)[key] ?? null; f; f = f.return) path.unshift(f);
  let current = (path.shift()?.stateNode as { current?: Fiber } | null)?.current ?? null;
  for (const step of path) {
    let child: Fiber | null = current?.child ?? null;
    while (child && child !== step && child !== step.alternate) child = child.sibling;
    if (!child) return false;
    current = child;
  }
  return current !== null;
}

export async function waitForHydration(target: Locator): Promise<void> {
  await expect.poll(() => target.first().evaluate(isCommitted), { message: "el elemento no se hidrató", timeout: 30_000 }).toBe(true);
}

/**
 * Escribe en un campo de cliente y comprueba que React recibió el texto: lo escrito antes de que la hidratación
 * termine se pierde y el formulario se envía vacío. `expectReceived` debe afirmar algo que solo pueda salir del
 * estado de React; mientras no se cumpla, se vuelve a escribir.
 */
export async function fillWhenHydrated(target: Locator, value: string, expectReceived: () => Promise<void>): Promise<void> {
  await waitForHydration(target);
  await expect(async () => {
    // Vaciar primero: si el campo ya muestra el texto, volver a escribirlo no dispara `onChange`.
    await target.fill("");
    await target.fill(value);
    await expectReceived();
  }).toPass({ timeout: 30_000 });
}
