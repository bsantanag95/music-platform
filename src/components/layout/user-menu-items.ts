// Fuente única de los destinos de gestión del usuario autenticado. La consumen
// el menú de usuario del Header (`UserMenu`), el panel móvil del Header y la
// pantalla Red del área de ajustes (`/me/settings/network`), de modo que no
// puedan divergir. Ver spec cross-view-navigation ("Estructura del Header para
// el usuario autenticado"), social-profiles ("Panel del dueño") y
// owner-settings ("Pantalla Red").
//
// Sin JSX ni dependencias de React: son datos. Cada consumidor aporta su marcado.

import type { Permission } from "@/services/auth/authorization";
import { SETTINGS_DEFAULT_HREF } from "@/components/settings/settings-screens";

/**
 * Superficie donde aparece un destino: `header` (desplegable de escritorio),
 * `panel` (bloque de usuario del panel móvil del Header) y `settings`
 * (pantalla Red del área de ajustes).
 */
export type UserMenuSurface = "header" | "panel" | "settings";

/** Bloque visual dentro del menú / panel; separa grupos con un divisor. */
export type UserMenuGroup = "music" | "social" | "tools" | "account";

/**
 * Ícono decorativo de cada acceso (`UserMenuIcons.tsx`). Es dato del ítem para que el menú y el panel
 * móvil no puedan divergir; la pantalla Red lo ignora (openspec: redesign-user-menu, D2).
 */
export type UserMenuIconName =
  | "diary"
  | "ratings"
  | "favorites"
  | "wantToListen"
  | "collection"
  | "concerts"
  | "lists"
  | "games"
  | "progress"
  | "feed"
  | "artists"
  | "followers"
  | "following"
  | "followRequests"
  | "moderation"
  | "administration"
  | "curation"
  | "blocks"
  | "settings"
  | "logout";

/**
 * Título (clave del namespace `common`) de los grupos que lo llevan. Hace de posesivo para todo
 * el bloque, así que ningún acceso lleva "Mi"/"Mis" (openspec: clarify-user-menu-names).
 */
export const USER_MENU_GROUP_LABELS: Partial<Record<UserMenuGroup, "menuGroups.music" | "menuGroups.social">> = {
  music: "menuGroups.music",
  social: "menuGroups.social",
};

/**
 * Claves de `common` con las etiquetas del menú. Unión cerrada para que el análisis de
 * textos del cliente sepa cuáles entregar (openspec: trim-client-messages).
 */
export type UserMenuLabelKey =
  | "administration"
  | "artists"
  | "blocks"
  | "collection"
  | "concerts"
  | "diary"
  | "favorites"
  | "feed"
  | "followRequests"
  | "followers"
  | "following"
  | "games"
  | "lists"
  | "curation"
  | "moderation"
  | "progress"
  | "ratings"
  | "settings"
  | "wantToListen";

export interface UserMenuItemDef {
  /** Identificador estable del ítem (para `key` de React y tests). */
  id: string;
  /**
   * Ruta destino. `:username` se sustituye por el username del usuario en
   * `buildUserMenuItems` — lo necesitan "followers" y "following",
   * en ambas superficies (la del panel debe pasar `username` explícitamente).
   */
  href: string;
  /** Clave del namespace `common` de i18n con la etiqueta corta del ítem. */
  labelKey: UserMenuLabelKey;
  group: UserMenuGroup;
  icon: UserMenuIconName;
  /** Superficies donde se muestra. */
  surfaces: readonly UserMenuSurface[];
  /** Si está presente, el ítem recibe un contador (bandeja de entrada). */
  badge?: "pendingFollowRequests";
  /** Permisos de plataforma que habilitan el ítem (basta uno); sin él, se muestra siempre. */
  requires?: readonly Permission[];
}

const BOTH: readonly UserMenuSurface[] = ["header", "panel"];
const NETWORK: readonly UserMenuSurface[] = ["header", "panel", "settings"];

// El orden del array es el orden de presentación.
export const USER_MENU_ITEMS: readonly UserMenuItemDef[] = [
  // El perfil propio no es un ítem: lo enlaza la cabecera de identidad del menú y del panel móvil
  // (openspec: redesign-user-menu, D3).
  { id: "diary", href: "/me/diary", labelKey: "diary", group: "music", icon: "diary", surfaces: BOTH },
  { id: "ratings", href: "/me/ratings", labelKey: "ratings", group: "music", icon: "ratings", surfaces: BOTH },
  { id: "favorites", href: "/me/favorites", labelKey: "favorites", group: "music", icon: "favorites", surfaces: BOTH },
  { id: "wantToListen", href: "/me/want-to-listen", labelKey: "wantToListen", group: "music", icon: "wantToListen", surfaces: BOTH },
  { id: "collection", href: "/me/collection", labelKey: "collection", group: "music", icon: "collection", surfaces: BOTH },
  // Conciertos a los que fue (openspec: add-my-concerts).
  { id: "concerts", href: "/me/concerts", labelKey: "concerts", group: "music", icon: "concerts", surfaces: BOTH },
  { id: "lists", href: "/me/lists", labelKey: "lists", group: "music", icon: "lists", surfaces: BOTH },
  // Los editores de Láminas ya creadas siguen en `/me/cards/<id>`; las altas tienen el suyo (openspec: separate-game-editors).
  { id: "games", href: "/me/games", labelKey: "games", group: "music", icon: "games", surfaces: BOTH },
  // Un solo acceso para recorridos de artista, Caminos y listas seguidas (panel con pestañas).
  { id: "progress", href: "/me/progress", labelKey: "progress", group: "music", icon: "progress", surfaces: BOTH },

  { id: "feed", href: "/me/feed", labelKey: "feed", group: "social", icon: "feed", surfaces: ["header"] },
  { id: "artists", href: "/me/artists", labelKey: "artists", group: "social", icon: "artists", surfaces: BOTH },
  {
    id: "followers",
    href: "/users/:username/connections/followers",
    labelKey: "followers",
    group: "social",
    icon: "followers",
    surfaces: NETWORK,
  },
  {
    id: "following",
    href: "/users/:username/connections/following",
    labelKey: "following",
    group: "social",
    icon: "following",
    surfaces: NETWORK,
  },
  {
    id: "followRequests",
    href: "/me/follow-requests",
    labelKey: "followRequests",
    group: "social",
    icon: "followRequests",
    surfaces: NETWORK,
    badge: "pendingFollowRequests",
  },

  // Herramientas de rol (openspec: fix-header-overflow): viven en el menú y no en la barra
  // general, que queda para navegación de contenido y así entra en una fila.
  {
    id: "moderation",
    href: "/moderation",
    labelKey: "moderation",
    group: "tools",
    icon: "moderation",
    surfaces: BOTH,
    requires: ["moderation.review_content", "moderation.suspend_social"],
  },
  {
    // Reportes de datos del catálogo (openspec: add-catalog-data-reports).
    id: "curation",
    href: "/curation",
    labelKey: "curation",
    group: "tools",
    icon: "curation",
    surfaces: BOTH,
    requires: ["catalog.curate"],
  },
  {
    id: "administration",
    href: "/admin",
    labelKey: "administration",
    group: "tools",
    icon: "administration",
    surfaces: BOTH,
    requires: ["editorial.author"],
  },

  {
    id: "blocks",
    href: "/me/blocks",
    labelKey: "blocks",
    group: "account",
    icon: "blocks",
    surfaces: ["panel", "settings"],
  },
  // Directo a la primera pantalla: `/me/settings` solo redirige (openspec: refine-settings-phase1, D2).
  { id: "settings", href: SETTINGS_DEFAULT_HREF, labelKey: "settings", group: "account", icon: "settings", surfaces: BOTH },
] as const;

/** Un destino ya resuelto para una superficie concreta. */
export interface ResolvedUserMenuItem {
  id: string;
  href: string;
  labelKey: UserMenuLabelKey;
  group: UserMenuGroup;
  icon: UserMenuIconName;
  /** Número de pendientes cuando el ítem tiene badge y el conteo es > 0. */
  badgeCount?: number;
}

interface BuildUserMenuItemsOptions {
  /**
   * Username del usuario, para resolver los destinos con `:username`
   * ("followers", "following"). Ambas superficies lo necesitan.
   */
  username?: string;
  /** Solicitudes de seguimiento pendientes recibidas. */
  pendingFollowRequests?: number;
  /** Superficie que consume la lista. */
  surface: UserMenuSurface;
  /** Permisos de plataforma del usuario, para los ítems con `requires`. */
  permissions?: readonly Permission[];
}

/**
 * Resuelve `USER_MENU_ITEMS` para una superficie: filtra por `surface` y permisos,
 * sustituye `:username` y, solo en la pantalla Red (`settings`), adjunta el conteo
 * de solicitudes pendientes al ítem con badge cuando es mayor que cero.
 */
export function buildUserMenuItems({
  username = "",
  pendingFollowRequests = 0,
  surface,
  permissions = [],
}: BuildUserMenuItemsOptions): ResolvedUserMenuItem[] {
  return USER_MENU_ITEMS.filter(
    (item) =>
      item.surfaces.includes(surface) &&
      (!item.requires || item.requires.some((permission) => permissions.includes(permission))),
  ).map((item) => ({
    id: item.id,
    href: item.href.replace(":username", encodeURIComponent(username)),
    labelKey: item.labelKey,
    group: item.group,
    icon: item.icon,
    // El contador de solicitudes solo se pinta en Red (openspec:
    // add-notifications-core, tarea 5.4): en el Header esa información ya la
    // lleva la campana y en el panel móvil el acceso a la bandeja.
    badgeCount:
      surface === "settings" &&
      item.badge === "pendingFollowRequests" &&
      pendingFollowRequests > 0
        ? pendingFollowRequests
        : undefined,
  }));
}

/** Grupos en orden de presentación, para insertar divisores entre bloques. */
export const USER_MENU_GROUP_ORDER: readonly UserMenuGroup[] = [
  "music",
  "social",
  "tools",
  "account",
];

/** Altas de los juegos que pertenecen a Mis juegos (openspec: separate-game-editors). */
const GAME_EDITOR_PATHS = ["/brackets/new", "/winner-stays/new", "/versus/new", "/tier-lists/new", "/tops/new"];

/**
 * Si `href` es la página en la que está el usuario: igualdad exacta o prefijo de segmento
 * (`/me/progress/...`, `/me/settings/...`). `pathname` llega sin locale (`usePathname` de
 * next-intl). Ver openspec redesign-user-menu, D4.
 */
export function isCurrentMenuHref(href: string, pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === href) return true;
  // Ajustes enlaza a su primera pantalla; cualquier pantalla de ajustes cuenta como actual.
  const base = href.startsWith("/me/settings/") ? "/me/settings" : href;
  // Armar o editar un juego es parte de Juegos.
  if (href === "/me/games" && (path === "/me/cards" || path.startsWith("/me/cards/") || GAME_EDITOR_PATHS.some((editor) => path === editor))) return true;
  return path.startsWith(`${base}/`);
}
