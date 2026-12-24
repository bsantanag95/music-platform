// Rutas y métodos de `src/app/api/` sin un esquema del cliente en el manifiesto de contratos, con el motivo
// (docs/06-operations/contract-testing.md). `manifest.test.ts` exige que toda ruta nueva tenga contrato (una llamada
// `apiFetch(ruta, Schema)`) o una entrada aquí, y que ninguna entrada quede vieja. Para cubrir una: que el cliente la
// llame con `apiFetch` y un esquema con nombre, correr `pnpm run api:contracts` y borrarla de esta lista.

export type UncoveredReason =
  /** No responde JSON al cliente: redirección, imagen, sondas o métricas para la infraestructura. */
  | "no-json"
  /** El cliente la llama con `fetch` directo (`keepalive` al salir de la página, o `multipart`) y solo mira el estado. */
  | "fetch-directo"
  /** Ningún componente la llama: la usan scripts u otras APIs, o es API pública documentada en docs/04-api/contracts.md. */
  | "sin-llamador";

export const UNCOVERED_ROUTES: Readonly<Record<string, UncoveredReason>> = {
  "GET /api/auth/google/callback": "no-json",
  "GET /api/auth/google/start": "no-json",
  "GET /api/health": "no-json",
  "GET /api/health/ready": "no-json",
  "GET /api/metrics": "no-json",
  "GET /api/out/watch/[id]": "no-json",
  "GET /api/share/image/[kind]/[ref]": "no-json",

  "DELETE /api/me/followers/[userId]": "fetch-directo",
  "PUT /api/me/profile/avatar": "fetch-directo",
  "PUT /api/me/cards/[id]/custom-items/[customId]/image": "fetch-directo",

  "PATCH /api/admin/editorial/lists/[listId]": "sin-llamador",
  "PUT /api/admin/editorial/lists/[listId]/items": "sin-llamador",
  "DELETE /api/admin/editorial/lists/[listId]/items/[itemId]": "sin-llamador",
  "GET /api/auth/me": "sin-llamador",
  "GET /api/catalog/recording/[id]": "sin-llamador",
  "GET /api/me/account/email": "sin-llamador",
  "GET /api/me/blocks": "sin-llamador",
  "GET /api/me/cards": "sin-llamador",
  "GET /api/me/concerts": "sin-llamador",
  "GET /api/me/followers": "sin-llamador",
  "GET /api/me/following": "sin-llamador",
  "GET /api/me/notification-preferences": "sin-llamador",
  "GET /api/me/profile": "sin-llamador",
  "DELETE /api/me/profile/links": "sin-llamador",
  "DELETE /api/me/profile/pinned": "sin-llamador",
  "DELETE /api/me/profile/prompts": "sin-llamador",
  "GET /api/me/sessions": "sin-llamador",
  "GET /api/users/[username]": "sin-llamador",
  "GET /api/users/[username]/affinity": "sin-llamador",
  "GET /api/users/[username]/concerts": "sin-llamador",
  "GET /api/users/[username]/fingerprint": "sin-llamador",
  "GET /api/users/[username]/in-rotation": "sin-llamador",
  "GET /api/users/[username]/rating-highlights": "sin-llamador",
};
