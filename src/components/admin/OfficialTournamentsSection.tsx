import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { OfficialBracketSummary } from "@/services/laminas/official";

// Torneos oficiales para `/admin` (openspec: add-official-tournaments): los que arma un admin y su estado. Se arman en el editor de cuadros
// con «Publicar como: torneo oficial» y se publican o retiran en su página. Solo se muestra con `editorial.publish`.

export async function OfficialTournamentsSection({ brackets }: { brackets: OfficialBracketSummary[] }) {
  const t = await getTranslations("common.adminConsole.tournaments");
  return (
    <section aria-labelledby="official-tournaments" className="flex w-full max-w-4xl flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="official-tournaments" className="font-display text-xl text-paper">
            {t("title")}
          </h2>
          <p className="font-body text-sm text-paper-muted">{t("description")}</p>
        </div>
        <Link
          href="/brackets/new"
          className="inline-flex min-h-11 items-center rounded border border-amber px-4 font-display text-sm text-amber transition-colors hover:bg-amber hover:text-ink"
        >
          {t("create")}
        </Link>
      </div>
      {brackets.length === 0 ? (
        <p className="font-body text-sm text-paper-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {brackets.map((bracket) => (
            <li key={bracket.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded border border-ink-border bg-ink-surface p-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <Link href={`/me/cards/${bracket.id}`} className="truncate font-display text-sm text-paper hover:text-amber">
                  {bracket.title}
                </Link>
                <span className="font-data text-xs text-paper-muted">
                  {t(`kinds.${bracket.entityType}`, { count: bracket.size })} · {t("players", { count: bracket.players })}
                  {bracket.author ? ` · ${t("author", { username: bracket.author.username })}` : ""}
                </span>
              </div>
              <span
                className={`shrink-0 rounded border px-2 py-0.5 font-data text-xs ${
                  bracket.state === "published" ? "border-amber/60 text-amber" : "border-ink-border text-paper-muted"
                }`}
              >
                {t(`state.${bracket.state}`)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
