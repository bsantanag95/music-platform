import { describe, expect, it } from "vitest";
import commonEs from "../../../messages/es/common.json";
import commonEn from "../../../messages/en/common.json";
import {
  USER_MENU_GROUP_LABELS,
  USER_MENU_ITEMS,
  buildUserMenuItems,
  isCurrentMenuHref,
} from "./user-menu-items";

describe("user-menu-items", () => {
  it("cada labelKey resuelve en common de es y en", () => {
    for (const item of USER_MENU_ITEMS) {
      expect(commonEs, `es.common.${item.labelKey}`).toHaveProperty(item.labelKey);
      expect(commonEn, `en.common.${item.labelKey}`).toHaveProperty(item.labelKey);
    }
  });

  it("los rótulos de grupo resuelven en common de es y en", () => {
    for (const key of Object.values(USER_MENU_GROUP_LABELS)) {
      const [group, name] = key!.split(".");
      expect(commonEs).toHaveProperty([group!, name!]);
      expect(commonEn).toHaveProperty([group!, name!]);
    }
  });

  it("ninguna etiqueta de acceso lleva posesivo, en es ni en en", () => {
    for (const item of USER_MENU_ITEMS) {
      for (const messages of [commonEs, commonEn]) {
        const label = (messages as Record<string, unknown>)[item.labelKey] as string;
        expect(label, item.id).not.toMatch(/^(Mi|Mis|My)\b/);
      }
    }
  });

  it("el menú agrupa en Tu música y Social, con un solo acceso a Progreso", () => {
    const items = buildUserMenuItems({ username: "ana", surface: "header" });
    const idsOf = (group: string) => items.filter((i) => i.group === group).map((i) => i.id);
    expect(idsOf("music")).toEqual([
      "diary",
      "ratings",
      "favorites",
      "wantToListen",
      "collection",
      "concerts",
      "lists",
      "games",
      "progress",
    ]);
    expect(idsOf("social")).toEqual(["feed", "artists", "followers", "following", "followRequests"]);
    expect(items.find((i) => i.id === "progress")?.href).toBe("/me/progress");
    expect(items.map((i) => i.id)).not.toContain("artistJourneys");
    expect(items.map((i) => i.id)).not.toContain("caminos");
  });

  it("Juegos se marca también al armar o editar una Lámina", () => {
    for (const path of ["/me/games", "/me/cards", "/me/cards/abc", "/brackets/new", "/tier-lists/new", "/tops/new"]) {
      expect(isCurrentMenuHref("/me/games", path)).toBe(true);
    }
    expect(isCurrentMenuHref("/me/games", "/brackets")).toBe(false);
    expect(isCurrentMenuHref("/me/games", "/me/cardsx")).toBe(false);
    expect(isCurrentMenuHref("/me/progress", "/me/cards")).toBe(false);
  });

  it("common tiene la cadena de solicitudes pendientes en ambos locales", () => {
    expect(commonEs).toHaveProperty("pendingFollowRequests");
    expect(commonEn).toHaveProperty("pendingFollowRequests");
  });

  it("la superficie header incluye el feed y no un ítem de perfil (lo enlaza la cabecera)", () => {
    const ids = buildUserMenuItems({ username: "ana", surface: "header" }).map((i) => i.id);
    expect(ids).not.toContain("profile");
    expect(ids).toContain("feed");
  });

  it("todos los ítems llevan ícono y lo conservan al resolverse", () => {
    for (const item of USER_MENU_ITEMS) expect(item.icon, item.id).toBeTruthy();
    const resolved = buildUserMenuItems({ username: "ana", surface: "header" });
    expect(resolved.find((i) => i.id === "ratings")?.icon).toBe("ratings");
  });

  describe("isCurrentMenuHref", () => {
    it("igualdad exacta y barra final", () => {
      expect(isCurrentMenuHref("/me/ratings", "/me/ratings")).toBe(true);
      expect(isCurrentMenuHref("/me/ratings", "/me/ratings/")).toBe(true);
      expect(isCurrentMenuHref("/me/ratings", "/me/rating")).toBe(false);
    });

    it("prefijo de segmento, no de texto", () => {
      expect(isCurrentMenuHref("/me/progress", "/me/progress/caminos")).toBe(true);
      expect(isCurrentMenuHref("/me/lists", "/me/lists-archive")).toBe(false);
      expect(isCurrentMenuHref("/users/ana/connections/followers", "/users/ana/connections/following")).toBe(false);
    });

    it("cualquier pantalla de ajustes cuenta como Ajustes", () => {
      expect(isCurrentMenuHref("/me/settings/profile", "/me/settings/account")).toBe(true);
      expect(isCurrentMenuHref("/me/settings/profile", "/me/settings")).toBe(false);
    });
  });

  it("la superficie panel excluye el perfil propio y el feed, e incluye bloqueos", () => {
    const ids = buildUserMenuItems({ surface: "panel" }).map((i) => i.id);
    expect(ids).not.toContain("profile");
    expect(ids).not.toContain("feed");
    expect(ids).toContain("blocks");
  });

  it("sustituye :username en seguidos y seguidores; el resto no lo necesita", () => {
    const items = buildUserMenuItems({ username: "an a", surface: "header" });
    expect(items.find((i) => i.id === "followers")?.href).toBe("/users/an%20a/connections/followers");
    expect(items.find((i) => i.id === "following")?.href).toBe("/users/an%20a/connections/following");
    expect(items.find((i) => i.id === "diary")?.href).toBe("/me/diary");
  });

  it("la superficie panel también sustituye :username en seguidos y seguidores", () => {
    const items = buildUserMenuItems({ username: "ana", surface: "panel" });
    expect(items.find((i) => i.id === "followers")?.href).toBe("/users/ana/connections/followers");
    expect(items.find((i) => i.id === "following")?.href).toBe("/users/ana/connections/following");
  });

  it("adjunta el conteo al ítem con badge solo en Red y solo cuando es > 0", () => {
    const withPending = buildUserMenuItems({ username: "ana", surface: "settings", pendingFollowRequests: 2 });
    expect(withPending.find((i) => i.id === "followRequests")?.badgeCount).toBe(2);

    const none = buildUserMenuItems({ username: "ana", surface: "settings", pendingFollowRequests: 0 });
    expect(none.find((i) => i.id === "followRequests")?.badgeCount).toBeUndefined();
  });

  it("el Header y su panel no repiten el contador de solicitudes (lo lleva la campana)", () => {
    for (const surface of ["header", "panel"] as const) {
      const items = buildUserMenuItems({ username: "ana", surface, pendingFollowRequests: 4 });
      expect(items.find((i) => i.id === "followRequests")?.badgeCount).toBeUndefined();
    }
  });

  it("la superficie settings reúne solo los destinos de red y los bloqueos", () => {
    const ids = buildUserMenuItems({ username: "ana", surface: "settings" }).map((i) => i.id);
    expect(ids).toEqual(["followers", "following", "followRequests", "blocks"]);
  });

  it("la superficie settings sustituye :username y adjunta el conteo de solicitudes", () => {
    const items = buildUserMenuItems({ username: "ana", surface: "settings", pendingFollowRequests: 3 });
    expect(items.find((i) => i.id === "followers")?.href).toBe("/users/ana/connections/followers");
    expect(items.find((i) => i.id === "followRequests")?.badgeCount).toBe(3);
  });

  it("los destinos de biblioteca y ajustes no aparecen en la superficie settings", () => {
    const ids = buildUserMenuItems({ username: "ana", surface: "settings" }).map((i) => i.id);
    for (const id of ["diary", "favorites", "lists", "collection", "settings", "profile", "feed"]) {
      expect(ids).not.toContain(id);
    }
  });

  it("las superficies header y panel conservan los mismos destinos de red", () => {
    for (const surface of ["header", "panel"] as const) {
      const ids = buildUserMenuItems({ username: "ana", surface }).map((i) => i.id);
      expect(ids).toEqual(expect.arrayContaining(["followers", "following", "followRequests"]));
    }
  });

  it("las herramientas de rol solo aparecen con el permiso, en un grupo antes de la cuenta", () => {
    const none = buildUserMenuItems({ username: "ana", surface: "header" }).map((i) => i.id);
    expect(none).not.toContain("moderation");
    expect(none).not.toContain("administration");

    const items = buildUserMenuItems({
      username: "ana",
      surface: "header",
      permissions: ["moderation.suspend_social", "editorial.author"],
    });
    const ids = items.map((i) => i.id);
    expect(ids.slice(-3)).toEqual(["moderation", "administration", "settings"]);
    expect(items.find((i) => i.id === "moderation")).toMatchObject({ href: "/moderation", group: "tools" });

    const panel = buildUserMenuItems({ surface: "panel", permissions: ["editorial.author"] }).map((i) => i.id);
    expect(panel).toContain("administration");
    expect(panel).not.toContain("moderation");

    const settings = buildUserMenuItems({ surface: "settings", permissions: ["editorial.author"] }).map((i) => i.id);
    expect(settings).not.toContain("administration");
  });
  it("Ajustes enlaza directo a la pantalla Perfil, sin pasar por la redirección de /me/settings", () => {
    const settings = buildUserMenuItems({ username: "ana", surface: "header" }).find((item) => item.id === "settings");
    expect(settings?.href).toBe("/me/settings/profile");
  });
});
