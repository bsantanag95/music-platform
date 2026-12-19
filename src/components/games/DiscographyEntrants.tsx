"use client";

import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { BracketFace } from "@/components/laminas/BracketFace";
import type { GameEntrant } from "@/lib/api/schemas/games";
import type { Discography } from "./use-entrants";

// Los discos o canciones de un artista, con los que entran marcados (openspec: redesign-game-creation-forms, D4). Los discos se reconocen por
// su carátula; las canciones, que pueden ser cientos, van en una lista con alto máximo.

export function DiscographyEntrants({
  entityType,
  discography,
  picked,
  max,
  onToggle,
}: {
  entityType: "release-group" | "recording";
  discography: Discography;
  picked: ReadonlySet<string>;
  max: number;
  onToggle: (id: string) => void;
}) {
  const t = useTranslations("duels.gameForm");
  // Sin región viva: lo anuncia la frase de estado del formulario.
  if (discography.status === "loading") return <p className="rounded-lg bg-ink-surface p-4 font-body text-[15px] text-paper-muted">{t("loadingDiscography")}</p>;
  if (discography.status === "failed") {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-ink-surface p-4">
        <p className="font-body text-[15px] text-paper">{t("discographyFailed")}</p>
        <button type="button" onClick={discography.retry} className="min-h-10 font-display text-sm font-medium text-amber underline-offset-4 hover:underline">
          {t("retry")}
        </button>
      </div>
    );
  }
  if (discography.entrants.length === 0) return <p className="rounded-lg bg-ink-surface p-4 font-body text-[15px] text-paper-muted">{t("discographyEmpty")}</p>;

  const full = picked.size >= max;
  const press = (entrant: GameEntrant) => ({
    type: "button" as const,
    "aria-pressed": picked.has(entrant.id),
    disabled: full && !picked.has(entrant.id),
    onClick: () => onToggle(entrant.id),
  });
  const mark = (active: boolean) => (
    <span
      aria-hidden="true"
      className={`grid size-[22px] shrink-0 place-items-center rounded-full font-display text-[13px] font-bold ${active ? "bg-amber text-ink" : "border-[1.5px] border-paper bg-ink text-transparent"}`}
    >
      ✓
    </span>
  );

  if (entityType === "recording") {
    return (
      <ul className="max-h-96 overflow-y-auto rounded-lg border border-ink-border bg-ink-surface p-1" aria-label={t("entrants")}>
        {discography.entrants.map((entrant) => (
          <li key={entrant.id}>
            <button {...press(entrant)} className="flex min-h-11 w-full items-center gap-3 rounded px-2 py-1 text-left transition-colors hover:bg-ink-border disabled:opacity-50">
              <BracketFace face={entrant.face} className="size-8 text-[10px]" />
              <span className={`min-w-0 flex-1 truncate font-display text-[15px] ${picked.has(entrant.id) ? "text-paper" : "text-paper-muted"}`}>{entrant.title}</span>
              {mark(picked.has(entrant.id))}
            </button>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2.5" aria-label={t("entrants")}>
      {discography.entrants.map((entrant) => {
        const active = picked.has(entrant.id);
        return (
          <li key={entrant.id} className="min-w-0">
            <button {...press(entrant)} title={entrant.title} className="group relative block w-full text-left disabled:cursor-not-allowed">
              <span className={`block transition-opacity ${active ? "" : "opacity-35 group-hover:opacity-70"}`}>
                <CoverThumb cover={entrant.face.imageUrl} label="" className="aspect-square w-full rounded" />
                <span className="mt-1.5 block truncate font-display text-xs font-medium text-paper">{entrant.title}</span>
              </span>
              <span className="absolute right-1 top-1">{mark(active)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
