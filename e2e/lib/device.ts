// Dispositivo de la corrida (`E2E_DEVICE`). Uno por corrida: los flujos dejan rastro en la cuenta de prueba (un duelo descartado no
// vuelve), así que cada dispositivo necesita sus datos recién sembrados.

import { chromium, devices, webkit, type BrowserType, type PlaywrightTestOptions } from "@playwright/test";

type Device = { browser: BrowserType; use: Partial<PlaywrightTestOptions> & { channel?: string } };

const channel = process.env.E2E_CHANNEL || undefined;

const DEVICES: Record<string, Device> = {
  chromium: { browser: chromium, use: { ...devices["Desktop Chrome"], channel } },
  android: { browser: chromium, use: { ...devices["Pixel 7"], channel } },
  safari: { browser: webkit, use: { ...devices["Desktop Safari"] } },
  iphone: { browser: webkit, use: { ...devices["iPhone 15"] } },
};

export const DEVICE_NAME = process.env.E2E_DEVICE || "chromium";

const found = DEVICES[DEVICE_NAME];
if (!found) throw new Error(`E2E_DEVICE="${DEVICE_NAME}" no existe: usa ${Object.keys(DEVICES).join(", ")}.`);
export const DEVICE: Device = found;
