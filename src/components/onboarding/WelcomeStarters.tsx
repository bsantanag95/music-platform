"use client";

import { useTranslations } from "next-intl";
import { ReleaseGroupCover } from "@/components/catalog/ReleaseGroupCover";
import type { WelcomeStarterAlbum } from "@/services/onboarding/starters";

interface WelcomeStartersProps {
  starters: WelcomeStarterAlbum[];
  pickedIds: ReadonlySet<string>;
  busyIds: string[];
  /** Ya no caben más (tope de la estantería). */
  full: boolean;
  onPick: (album: WelcomeStarterAlbum) => void;
}

// «Para empezar» (redesign-welcome-phase2): álbumes de estudio para elegir sin escribir. Cada tesela es un
// botón con verbo; lo ya elegido queda marcado. Se muestra mientras el campo del paso 1 está vacío.
export function WelcomeStarters({ starters, pickedIds, busyIds, full, onPick }: WelcomeStartersProps) {
  const t = useTranslations("onboarding");
  if (starters.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{t("starters.heading")}</p>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {starters.map((album) => {
          const chosen = pickedIds.has(album.id);
          const label = album.artistName
            ? t("starters.addLabel", { title: album.title, artist: album.artistName })
            : t("starters.addLabelNoArtist", { title: album.title });
          return (
            <li key={album.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={chosen}
                aria-label={label}
                disabled={busyIds.includes(album.id) || (full && !chosen) || chosen}
                onClick={() => onPick(album)}
                className="group block w-full min-w-0 text-left disabled:cursor-default"
              >
                <span
                  className={`relative block aspect-square overflow-hidden rounded-md bg-ink transition-transform group-enabled:group-hover:-translate-y-0.5 ${
                    chosen ? "outline outline-2 outline-offset-2 outline-amber" : ""
                  } ${full && !chosen ? "opacity-40" : ""}`}
                >
                  <span aria-hidden="true" className="absolute inset-0 [&>*]:size-full">
                    <ReleaseGroupCover
                      releaseGroupId={album.id}
                      coverThumbUrl={album.coverThumbUrl}
                      coverResolved={album.coverResolved}
                      className="size-full"
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className={`absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full border font-display text-base leading-none ${
                      chosen ? "border-transparent bg-amber text-ink" : "border-white/25 bg-ink/85 text-paper"
                    }`}
                  >
                    {chosen ? "✓" : "+"}
                  </span>
                </span>
                <span className="mt-1.5 block truncate font-display text-xs text-paper">{album.title}</span>
                {album.artistName && <span className="block truncate font-data text-[0.6875rem] text-paper-muted">{album.artistName}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
