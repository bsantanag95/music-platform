"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import type { Permission } from "@/services/auth/authorization";
import { UserAvatar } from "@/components/social/UserAvatar";
import {
  buildUserMenuItems,
  isCurrentMenuHref,
  USER_MENU_GROUP_LABELS,
  USER_MENU_GROUP_ORDER,
  type ResolvedUserMenuItem,
  type UserMenuGroup,
  type UserMenuSurface,
} from "./user-menu-items";
import { UserMenuIcon } from "./UserMenuIcons";

interface LogoutControls {
  logoutPending: boolean;
  logoutError: string | null;
  onLogout: () => void;
}

interface UserMenuListProps extends LogoutControls {
  username: string;
  surface: UserMenuSurface;
  /**
   * `columns`: panel de escritorio en dos columnas — «Tu música» a la izquierda; Social,
   * herramientas, Ajustes y cierre de sesión a la derecha. `stack`: una columna (panel móvil).
   * Ver openspec redesign-user-menu, D1.
   */
  layout?: "columns" | "stack";
  /** Permisos de plataforma: habilitan las herramientas de rol. */
  permissions?: readonly Permission[];
  /** `id` del contenedor, para `aria-controls` del disparador en escritorio. */
  id?: string;
  onNavigate?: () => void;
}

/** Grupos que van en la columna izquierda del panel de escritorio. */
const LEFT_COLUMN_GROUPS: readonly UserMenuGroup[] = ["music"];

// Lista de destinos del usuario, agrupada con rótulos y divisores. Compartida por el
// desplegable de escritorio y el panel móvil del Header — el contenido sale de
// `user-menu-items.ts`, única fuente junto con la pantalla Red de ajustes.
export function UserMenuList({
  username,
  surface,
  layout = "stack",
  permissions = [],
  id,
  onNavigate,
  logoutPending,
  logoutError,
  onLogout,
}: UserMenuListProps) {
  const t = useTranslations("common");
  const tErrors = useTranslations("errors");
  const pathname = usePathname();
  const items = buildUserMenuItems({ username, surface, permissions });

  const groups = USER_MENU_GROUP_ORDER.map((group) => ({
    group,
    items: items.filter((item) => item.group === group),
  })).filter((entry) => entry.items.length > 0);

  const renderGroups = (entries: typeof groups, divided: boolean) =>
    entries.map(({ group, items: groupItems }, index) => (
      <div
        key={group}
        className={
          divided && index > 0
            ? "mt-1 flex flex-col gap-0.5 border-t border-ink-border pt-1"
            : "flex flex-col gap-0.5"
        }
      >
        {USER_MENU_GROUP_LABELS[group] ? (
          // Rótulo no interactivo: no recibe foco ni es un enlace.
          <p className="px-2.5 pb-1 pt-1.5 font-data text-[10.5px] uppercase tracking-wider text-paper-muted">
            {t(USER_MENU_GROUP_LABELS[group])}
          </p>
        ) : null}
        {groupItems.map((item) => (
          <UserMenuLink
            key={item.id}
            item={item}
            label={t(item.labelKey)}
            current={isCurrentMenuHref(item.href, pathname)}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    ));

  const logout = (
    <>
      <button
        type="button"
        onClick={onLogout}
        disabled={logoutPending}
        className="group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-left font-display text-sm text-paper-muted transition-colors hover:bg-ink hover:text-danger disabled:cursor-wait disabled:opacity-60"
      >
        <UserMenuIcon name="logout" className="text-paper-muted group-hover:text-danger" />
        {logoutPending ? t("logoutPending") : t("logout")}
      </button>
      {logoutError && (
        <span role="alert" className="px-2.5 font-data text-xs text-danger">
          {tErrors(`${logoutError}.description`)}
        </span>
      )}
    </>
  );

  if (layout === "columns") {
    const left = groups.filter((entry) => LEFT_COLUMN_GROUPS.includes(entry.group));
    const right = groups.filter((entry) => !LEFT_COLUMN_GROUPS.includes(entry.group));
    // La cuenta (Ajustes) va al pie de la columna derecha, junto al cierre de sesión.
    const rightBody = right.filter((entry) => entry.group !== "account");
    const account = right.filter((entry) => entry.group === "account");
    return (
      <nav id={id} aria-label={t("userMenu")} className="grid grid-cols-2">
        <div className="flex flex-col p-2">{renderGroups(left, true)}</div>
        <div className="flex flex-col border-l border-ink-border p-2">
          {renderGroups(rightBody, true)}
          <div className="mt-auto flex flex-col gap-0.5 border-t border-ink-border pt-1.5">
            {renderGroups(account, false)}
            {logout}
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav id={id} className="flex flex-col gap-1" aria-label={t("userMenu")}>
      {renderGroups(groups, true)}
      <div className="mt-1 flex flex-col gap-1 border-t border-ink-border pt-1">{logout}</div>
    </nav>
  );
}

function UserMenuLink({
  item,
  label,
  current,
  onNavigate,
}: {
  item: ResolvedUserMenuItem;
  label: string;
  current: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      className={`group relative flex h-8 items-center gap-2.5 rounded-md px-2.5 font-display text-sm transition-colors hover:bg-ink hover:text-paper ${
        current
          ? "bg-amber/10 text-paper before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-amber"
          : "text-paper/85"
      }`}
    >
      <UserMenuIcon
        name={item.icon}
        className={current ? "text-amber" : "text-paper-muted group-hover:text-amber"}
      />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function ChevronDown({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`transition-transform ${open ? "rotate-180" : ""}`}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

interface UserMenuProps extends LogoutControls {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  permissions?: readonly Permission[];
}

/**
 * Intención de apertura por cursor: pasar de largo sobre el control (camino de la campana o del
 * selector de idioma) no despliega el menú. Ver openspec redesign-user-menu, D5.
 */
export const USER_MENU_OPEN_DELAY_MS = 120;

/**
 * Margen antes de replegar el menú abierto por cursor cuando este sale del conjunto
 * control + menú: un desvío corto (típico al desplazar con la rueda o el trackpad) no lo
 * cierra si el cursor vuelve a tiempo.
 */
export const USER_MENU_CLOSE_DELAY_MS = 400;

// Menú de usuario de escritorio: disparador anclado al nombre visible que despliega un panel
// de dos columnas **al posar el cursor** (tras `USER_MENU_OPEN_DELAY_MS`). El clic sobre el
// disparador también lo abre (soporte táctil y teclado). Cierra con Escape (devuelve foco), al
// navegar, al hacer clic fuera y al salir el cursor — esto último con un margen
// (`USER_MENU_CLOSE_DELAY_MS`) y solo mientras el menú no esté **fijado**: queda fijado si se
// abrió con clic o si el usuario lo desplazó o pulsó dentro de él, porque a partir de ahí está
// usándolo y salirse unos píxeles no debe hacerle perder el sitio. El control sigue el patrón de
// revelación (`aria-expanded` + `aria-controls`, sin `aria-haspopup`): despliega navegación, no
// un menú de comandos. Ver spec cross-view-navigation y openspec redesign-user-menu.
export function UserMenu({
  username,
  displayName,
  avatarUrl = null,
  permissions = [],
  logoutPending,
  logoutError,
  onLogout,
}: UserMenuProps) {
  const t = useTranslations("common");
  const tErrors = useTranslations("errors");
  const [open, setOpenState] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Fijado: el cursor ya no lo cierra (ver comentario del componente).
  const pinnedRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelId = useId();
  const pathname = usePathname();

  function clearTimers() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    closeTimerRef.current = null;
    openTimerRef.current = null;
  }

  function setOpen(value: boolean) {
    clearTimers();
    if (!value) pinnedRef.current = false;
    setOpenState(value);
  }

  function pin() {
    clearTimers();
    pinnedRef.current = true;
  }

  // Cierra al cambiar de ruta — cada Link del menú es un cambio de ruta — y limpia los
  // temporizadores pendientes al desmontar.
  useEffect(() => {
    pinnedRef.current = false;
    setOpenState(false);
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      closeTimerRef.current = null;
      openTimerRef.current = null;
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const close = () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
      pinnedRef.current = false;
      setOpenState(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        close();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={() => {
        clearTimers();
        if (open) return;
        openTimerRef.current = setTimeout(() => {
          openTimerRef.current = null;
          setOpenState(true);
        }, USER_MENU_OPEN_DELAY_MS);
      }}
      onMouseLeave={() => {
        clearTimers();
        if (!open || pinnedRef.current) return;
        closeTimerRef.current = setTimeout(() => {
          closeTimerRef.current = null;
          setOpenState(false);
        }, USER_MENU_CLOSE_DELAY_MS);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        // Con el menú ya desplegado por el cursor, el clic lo fija en vez de cerrarlo: quien
        // pasa el cursor y luego hace clic quiere el menú, no que desaparezca.
        onClick={() => {
          if (!open) {
            setOpenState(true);
            pin();
          } else if (!pinnedRef.current) {
            pin();
          } else {
            setOpen(false);
          }
        }}
        className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 font-data text-xs text-paper transition-colors hover:bg-ink-surface ${
          open ? "bg-ink-surface" : ""
        }`}
      >
        {/* El aviso de solicitudes pendientes vive en la campana de
            notificaciones (openspec: add-notifications-core, D7): aquí no se
            duplica con un punto sobre el avatar. */}
        <UserAvatar avatarUrl={avatarUrl} username={username} name={displayName} size="nav" />
        {/* Por debajo de `xl` la barra no tiene sitio para el nombre (hasta 160 px): pisaba el buscador. Sigue siendo el nombre accesible. */}
        <span className="max-w-40 truncate max-xl:sr-only">{displayName}</span>
        <ChevronDown open={open} />
      </button>
      {open && (
        // `pt-2` invisible entre el disparador y el panel: el cursor cruza ese
        // hueco sin salir del contenedor (el menú se abre al pasar el cursor).
        <div className="absolute right-0 top-full z-20 w-[32.5rem] pt-2">
          {/* Desplazar o pulsar dentro fija el menú; `overscroll-contain` evita que la rueda
              arrastre la página. El panel cabe sin desplazarse en 768 px de alto; el
              `max-h` es solo una red para ventanas muy bajas. */}
          <div
            onWheel={pin}
            onTouchMove={pin}
            onPointerDown={pin}
            className="themed-scrollbar max-h-[calc(100vh-5rem)] overflow-y-auto overscroll-contain rounded-lg border border-ink-border bg-ink-surface shadow-xl shadow-black/50"
          >
            <div className="flex items-center gap-3 border-b border-ink-border px-4 py-3">
              <UserAvatar avatarUrl={avatarUrl} username={username} name={displayName} size="menu" />
              <span className="min-w-0">
                <span className="block truncate font-display text-[15px] font-medium leading-tight text-paper">
                  {displayName}
                </span>
                <span className="block truncate font-data text-xs text-paper-muted">@{username}</span>
              </span>
              <Link
                href={`/users/${encodeURIComponent(username)}`}
                onClick={() => setOpen(false)}
                className="ml-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-ink-border px-3 font-display text-[13px] text-paper transition-colors hover:border-paper-muted"
              >
                {t("viewProfile")}
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
            </div>
            <UserMenuList
              id={panelId}
              username={username}
              surface="header"
              layout="columns"
              permissions={permissions}
              onNavigate={() => setOpen(false)}
              logoutPending={logoutPending}
              logoutError={logoutError}
              onLogout={onLogout}
            />
          </div>
        </div>
      )}
      {!open && logoutError && (
        <span
          role="alert"
          className="absolute right-0 z-20 mt-2 whitespace-nowrap font-data text-xs text-danger"
        >
          {tErrors(`${logoutError}.description`)}
        </span>
      )}
    </div>
  );
}
