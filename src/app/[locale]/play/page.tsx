import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { PLAY_GRID, PlayDuelTile, PlayLaminaTile, PlayLeagueTile, PlayLiveTile, PlayTournamentTile, tournamentDisplayTitle } from "@/components/play/PlayTiles";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Link } from "@/i18n/navigation";
import { resolveSession } from "@/services/auth/sessions";
import { getPlayHub } from "@/services/play/play";

// Jugar (openspec: add-tournaments-phase3, spec play-hub; T9 de docs/05-features/tournaments.md): torneos, enfrentamientos y Láminas
// para jugar, en estantes que se omiten vacíos, y los accesos para crear. Pública; crear pide sesión.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("pageTitle"), description: t("pageDescription") };
}

export default async function PlayPage() {
  const session = await resolveSession();
  const viewerId = session?.user.id ?? null;
  const [t, tCommon, tBracket, format, hub] = await Promise.all([
    getTranslations("duels.play"),
    getTranslations("common"),
    getTranslations("laminas.bracket"),
    getFormatter(),
    getPlayHub(viewerId),
  ]);
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  const titles = await Promise.all(hub.tournaments.map((tournament) => tournamentDisplayTitle(tournament)));
  const empty = hub.live.length === 0 && hub.tournaments.length === 0 && hub.leagues.length === 0 && hub.duels.length === 0 && hub.laminas.length === 0;
  const create = viewerId ? "/me/cards" : "/auth/login";
  const action = "inline-flex items-center justify-center rounded px-4 py-2 font-display text-sm transition-colors [@media(pointer:coarse)]:min-h-11";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-12 px-4 py-8 sm:py-10">
      <div className="flex flex-col gap-4">
        <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: t("pageTitle") }]} />
        <header className="flex flex-col gap-3">
          <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">{t("pageTitle")}</h1>
          <p className="max-w-[60ch] font-body text-base text-paper-muted">{t("pageDescription")}</p>
        </header>
        <nav aria-label={t("createLabel")} className="flex flex-wrap gap-2">
          <Link href={create} className={`${action} bg-amber font-medium text-ink hover:bg-amber-hover`}>
            {t("createBracket")}
          </Link>
          <Link href={create} className={`${action} border border-ink-border text-paper hover:border-amber`}>
            {t("createTier")}
          </Link>
          <Link href={viewerId ? "/leagues/new" : "/auth/login"} className={`${action} border border-ink-border text-paper hover:border-amber`}>
            {t("createLeague")}
          </Link>
          <Link href={viewerId ? "/live/new" : "/auth/login"} className={`${action} border border-ink-border text-paper hover:border-amber`}>
            {t("createLive")}
          </Link>
          <Link href="/search" className={`${action} border border-ink-border text-paper hover:border-amber`}>
            {t("createDuel")}
          </Link>
        </nav>
        <p className="font-data text-xs text-paper-muted">{t("createDuelHint")}</p>
      </div>

      {empty ? <p className="rounded-xl border border-dashed border-ink-border px-4 py-8 text-center font-body text-paper-muted">{t("empty")}</p> : null}

      {hub.live.length > 0 ? (
        <section aria-labelledby="play-live" className="flex flex-col gap-5">
          <SectionHeading id="play-live" title={t("liveTitle")} description={t("liveDescription")} />
          <ul className={PLAY_GRID}>
            {hub.live.map((live) => (
              <li key={live.id}>
                <PlayLiveTile live={live} t={t} stage={(key) => tBracket(`stages.${key}`)} when={when} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hub.tournaments.length > 0 ? (
        <section aria-labelledby="play-tournaments" className="flex flex-col gap-5">
          <SectionHeading id="play-tournaments" title={t("tournamentsTitle")} description={t("tournamentsDescription")} />
          <ul className={PLAY_GRID}>
            {hub.tournaments.map((tournament, index) => (
              <li key={tournament.id}>
                <PlayTournamentTile tournament={tournament} title={titles[index]!} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hub.leagues.length > 0 ? (
        <section aria-labelledby="play-leagues" className="flex flex-col gap-5">
          <SectionHeading id="play-leagues" title={t("leaguesTitle")} description={t("leaguesDescription")} />
          <ul className={PLAY_GRID}>
            {hub.leagues.map((league) => (
              <li key={league.id}>
                <PlayLeagueTile league={league} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hub.duels.length > 0 ? (
        <section aria-labelledby="play-duels" className="flex flex-col gap-5">
          <SectionHeading id="play-duels" title={t("duelsTitle")} description={t("duelsDescription")} />
          <ul className={PLAY_GRID}>
            {hub.duels.map((duel) => (
              <li key={duel.id}>
                <PlayDuelTile duel={duel} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hub.laminas.length > 0 ? (
        <section aria-labelledby="play-laminas" className="flex flex-col gap-5">
          <SectionHeading id="play-laminas" title={t("laminasTitle")} description={t("laminasDescription")} />
          <ul className={PLAY_GRID}>
            {hub.laminas.map((lamina) => (
              <li key={lamina.id}>
                <PlayLaminaTile lamina={lamina} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
