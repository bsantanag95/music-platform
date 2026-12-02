"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ReleaseGroupCover } from "@/components/catalog/ReleaseGroupCover";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { PickedAlbum } from "./AlbumIdentityPicker";

/** Carátulas del abanico: la sugerencia del paso 1 (hasta 5). */
const FAN_SIZE = 5;

export interface WelcomeSummaryData {
  favorites: number;
  following: number;
  listens: number;
  wanted: number;
  /** Los álbumes de la estantería al cerrar, para el abanico. */
  shelf: PickedAlbum[];
}

interface WelcomeSummaryProps {
  summary: WelcomeSummaryData;
  username: string;
  exploreEnabled: boolean;
  onGoHome: () => void;
}

// Cierre de la bienvenida (redesign-welcome-phase3, cierre de la dirección «C»): la estantería en abanico, las cifras
// de lo hecho, «Ir a Inicio» como única acción principal y «Ver mi perfil» como secundaria; «También puedes» ofrece
// siempre géneros y valorar un disco, después Explorar y Buscar gente.
export function WelcomeSummary({ summary, username, exploreEnabled, onGoHome }: WelcomeSummaryProps) {
  const t = useTranslations("onboarding");
  const fan = summary.shelf.slice(0, FAN_SIZE);
  const middle = (fan.length - 1) / 2;
  const stats = [
    { key: "favorites", count: summary.favorites, label: t("summary.statFavorites", { count: summary.favorites }) },
    { key: "following", count: summary.following, label: t("summary.statFollowing", { count: summary.following }) },
    { key: "listens", count: summary.listens, label: t("summary.statListens", { count: summary.listens }) },
    { key: "wanted", count: summary.wanted, label: t("summary.statWanted", { count: summary.wanted }) },
  ].filter((stat) => stat.count > 0);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl text-paper sm:text-4xl">{t("summary.heading")}</h1>
        <p className="font-body text-paper-muted">{stats.length > 0 ? t("summary.intro") : t("summary.empty")}</p>
      </header>

      {/* La estantería en abanico: decorativa (los títulos ya están en el perfil). Sin animación de entrada si se
          pide menos movimiento. */}
      {fan.length > 0 && (
        <div aria-hidden="true" data-testid="summary-fan" className="relative mx-auto h-48 w-full max-w-xl sm:h-60">
          {fan.map((album, index) => {
            const offset = index - middle;
            return (
              <span
                key={album.id}
                className="absolute left-1/2 top-2 block w-32 overflow-hidden rounded-md shadow-[0_18px_40px_rgba(0,0,0,0.55)] motion-safe:animate-[fan-in_400ms_ease-out_both] sm:w-44"
                style={{
                  transform: `translateX(calc(-50% + ${offset * 72}px)) rotate(${offset * 6}deg)`,
                  transformOrigin: "50% 120%",
                  zIndex: 10 - Math.abs(offset),
                }}
              >
                <ReleaseGroupCover
                  releaseGroupId={album.id}
                  coverThumbUrl={album.coverThumbUrl}
                  coverResolved={album.coverResolved}
                  className="aspect-square w-full"
                />
              </span>
            );
          })}
        </div>
      )}

      {stats.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((stat) => (
            <li key={stat.key} className="rounded-lg border border-ink-border bg-ink-surface p-4">
              <span className="block font-display text-3xl text-paper">{stat.count}</span>
              <span className="font-data text-xs text-paper-muted">{stat.label}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Una sola acción principal; «Ver mi perfil» es secundaria y lo demás va en lista. */}
      <div className="flex flex-col gap-3">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{t("summary.next")}</p>
        <div className="flex flex-wrap gap-3">
          <Button type="button" className="min-h-11 w-full sm:w-auto" onClick={onGoHome}>
            {t("summary.goHome")}
          </Button>
          <Link
            href={`/users/${encodeURIComponent(username)}`}
            className="inline-flex min-h-11 w-full items-center justify-center rounded border border-ink-border px-4 font-display text-sm text-paper transition-colors hover:border-amber sm:w-auto"
          >
            {t("summary.viewProfile")}
          </Link>
        </div>
      </div>

      <nav aria-label={t("summary.also")} className="flex flex-col gap-3">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{t("summary.also")}</p>
        <ul className="flex flex-col divide-y divide-ink-border overflow-hidden rounded-lg border border-ink-border bg-ink-surface">
          <SummaryLink href="/me/settings/profile">{t("summary.suggestGenres")}</SummaryLink>
          <SummaryLink href="/search?type=album">{t("summary.suggestRate")}</SummaryLink>
          {exploreEnabled && <SummaryLink href="/explore">{t("summary.explore")}</SummaryLink>}
          <SummaryLink href="/users">{t("summary.findPeople")}</SummaryLink>
        </ul>
      </nav>
    </div>
  );
}

// Salida secundaria del resumen: fila de lista con flecha, para que no compita con «Ir a Inicio».
function SummaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="group flex min-h-11 items-center justify-between gap-3 px-4 py-3 font-body text-paper transition-colors hover:bg-ink hover:text-amber"
      >
        {children}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="size-4 shrink-0 text-paper-muted transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-amber"
        >
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>
    </li>
  );
}
