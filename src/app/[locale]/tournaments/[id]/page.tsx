import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AnonymousTournamentPlay } from "@/components/laminas/AnonymousTournamentPlay";
import { BracketRoundsView } from "@/components/laminas/BracketRoundsView";
import { LaminaCtaActions } from "@/components/laminas/LaminaCta";
import { PlayTournamentButton } from "@/components/laminas/PlayTournamentButton";
import { SaveAnonymousPlay } from "@/components/laminas/SaveAnonymousPlay";
import { SourceAttribution } from "@/components/layout/SourceAttribution";
import { VersusCommunity } from "@/components/tournaments/VersusCommunity";
import { WinnerStaysCommunity } from "@/components/tournaments/WinnerStaysCommunity";
import { TournamentStatsTable } from "@/components/tournaments/TournamentStatsTable";
import { ShareAction } from "@/components/share/ShareAction";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { TOURNAMENT_SAVE_PARAM } from "@/lib/laminas/intent";
import { versusState } from "@/lib/brackets/versus";
import { participantKind } from "@/lib/musicians";
import { isValidUuid } from "@/lib/validation";
import { userHasPermission } from "@/services/auth/authorization";
import { resolveSession } from "@/services/auth/sessions";
import { getOwnedBracket } from "@/services/laminas/brackets";
import { buildShareMetadata } from "@/services/share/metadata";
import { getTournamentPage, tournamentPreviewBracket, type TournamentPage as TournamentPageData } from "@/services/tournaments/tournaments";

// Página del torneo (openspec: add-tournaments-phase2, spec tournament-page): el cuadro de la comunidad como planilla, con los votos
// directos y el criterio de cada cruce; cuántas personas lo jugaron; "Arma la tuya"; y los cuadros públicos de quienes lo jugaron.
// Existe mientras al menos un cuadro del torneo sea público y visible. Sin sesión se juega en el navegador y se guarda al volver con ella
// (add-anonymous-tournament-play).

interface TournamentPageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

const loadSession = cache(() => resolveSession());

export async function generateMetadata({ params }: TournamentPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidUuid(id)) return {};
  return buildShareMetadata("tournament", id, await getLocale(), { withTitle: true });
}

/** Título visible: el del cuadro original o uno generado por tipo y tamaño. */
async function tournamentTitle(page: Pick<TournamentPageData, "title" | "entityType" | "instrument" | "entries" | "versus">): Promise<string> {
  if (page.title) return page.title;
  if (page.versus) return (await getTranslations("laminas.versus"))("generatedTitle", { a: page.versus.a.name, b: page.versus.b.name });
  const t = await getTranslations("laminas.tournament");
  // Participantes, no lugares: con pases directos hay menos (add-bracket-byes).
  return t(`generatedTitle.${participantKind(page.entityType, page.instrument)}`, { count: page.entries.length });
}

/** Lo que eligió quien mira en «Canción por canción», si terminó: hasta entonces no ve lo que votó la gente (add-versus-albums, D9). */
async function finishedChoices(bracketId: string | null, viewerId: string) {
  if (!bracketId) return null;
  const { items, picks, versus } = await getOwnedBracket(bracketId, viewerId);
  const state = versusState(items.map((item) => item.id), picks, versus?.tieSide ?? null);
  return state.finished ? state.choices : null;
}

async function TournamentPage({ params, searchParams }: TournamentPageProps) {
  const { id } = await params;
  const autoSave = (await searchParams)?.[TOURNAMENT_SAVE_PARAM] === "1";
  if (!isValidUuid(id)) notFound();
  const session = await loadSession();
  const viewerId = session?.user.id ?? null;
  const page = await getTournamentPage(id, viewerId);
  if (!page) notFound();

  const chain = page.layout === "winner_stays";
  // Los formatos con sus propias palabras para la partida: no es un cuadro para quien lo lee.
  const special = chain || page.versus !== null;
  const { versus } = page;
  const [tFormat, tVersus, t, tBracket, tCommon, title, tPlay] = await Promise.all([
    getTranslations(versus ? "laminas.versus" : "laminas.winnerStays"),
    getTranslations("laminas.versus"),
    getTranslations("laminas.tournament"),
    getTranslations("laminas.bracket"),
    getTranslations("common"),
    tournamentTitle(page),
    getTranslations("duels.play"),
  ]);
  // En grupos (add-tournaments-phase4), los duelos de grupo de la comunidad van como ronda 0.
  const communityMatches = page.community ? [...page.community.groupMatches, ...page.community.rounds.flat()] : [];
  const notes = new Map(
    communityMatches.map((match) => {
      const votes = t("matchVotes", { count: match.directVotes });
      return [`${match.round}:${match.slot}`, match.basis === "direct" ? votes : `${votes} · ${t(`basis.${match.basis}`)}`] as const;
    }),
  );
  // En un torneo de músicos, las bandas donde toca cada uno.
  const subtitleOf = (entry: { id: string; artistName: string | null }) => entry.artistName ?? (page.bands[entry.id]?.join(" · ") || null);
  const missing = Math.max(page.minPlays - page.plays, 0);
  const invitationFrom = page.brackets[0]?.id;
  // Sin sesión se juega aquí mismo, sobre los participantes del torneo.
  const preview = viewerId ? null : await tournamentPreviewBracket(page, title);
  // Quien publica los oficiales llega desde aquí a sus controles (publicar, retirar, borrar), que viven en la página del cuadro oficial.
  const manageHref =
    page.officialBracketId && viewerId && (await userHasPermission(viewerId, "editorial.publish")) ? `/me/cards/${page.officialBracketId}` : null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:py-10">
      <Breadcrumbs
        items={[
          { label: tCommon("home"), href: "/" },
          { label: tPlay("pageTitle"), href: "/tournaments" },
          versus ? { label: tPlay("tabs.versus"), href: "/tournaments/versus" } : chain ? { label: tPlay("tabs.winnerStays"), href: "/tournaments/winner-stays" } : { label: tPlay("tabs.brackets"), href: "/tournaments/brackets" },
          { label: title },
        ]}
        action={<ShareAction kind="tournament" refId={page.id} />}
      />
      <header className="flex flex-col gap-1">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">
          {page.official ? <span className="text-amber">{t("official")} · </span> : null}
          {versus ? tVersus("crossingsCount", { count: page.entries.length / 2 }) : t(`generatedTitle.${participantKind(page.entityType, page.instrument)}`, { count: page.entries.length })}
          {page.layout === "groups" ? ` · ${tBracket("create.layouts.groups")}` : null}
          {special ? ` · ${versus ? tVersus("name", { mode: versus.mode }) : tFormat("name")}` : null}
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">{title}</h1>
        <p className="font-data text-sm text-paper-muted">{t("plays", { count: page.plays })}</p>
        {page.entryOrder ? <p className="font-body text-sm text-paper-muted">{(await getTranslations("laminas.winnerStays"))(`order.${page.entryOrder}`)}</p> : null}
        {manageHref ? (
          <Link href={manageHref} className="w-fit font-data text-xs text-amber underline underline-offset-4">
            {t("manageOfficial")}
          </Link>
        ) : null}
      </header>

      <aside className="flex flex-wrap items-center justify-between gap-4 rounded border border-ink-border bg-ink-surface p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-display text-base text-paper">{t("ctaTitle")}</h2>
          {/* Sin sesión lo jugado queda en el navegador y no suma hasta guardarlo con una cuenta. */}
          <p className="font-body text-sm text-paper-muted">{special ? tFormat(viewerId ? "ctaText" : "ctaTextSignedOut") : t(viewerId ? "ctaText" : "ctaTextSignedOut")}</p>
        </div>
        {viewerId ? (
          <SaveAnonymousPlay
            tournamentId={page.id}
            title={title}
            participants={page.entries.map((entry) => entry.id)}
            ownBracketId={page.viewerBracketId}
            autoSave={autoSave}
            ownLabel={versus ? tVersus("yourGame") : undefined}
            fallback={
              page.viewerBracketId ? (
                <Link
                  href={`/me/cards/${page.viewerBracketId}`}
                  className="rounded border border-amber px-4 py-2 font-display text-sm text-amber transition-colors hover:bg-amber hover:text-ink"
                >
                  {special ? tFormat("yourGame") : t("yourBracket")}
                </Link>
              ) : (
                <PlayTournamentButton tournamentId={page.id} title={title} label={special ? tFormat("play") : undefined} />
              )
            }
          />
        ) : preview ? (
          <AnonymousTournamentPlay preview={preview} attribution={<SourceAttribution />} />
        ) : invitationFrom ? (
          <LaminaCtaActions intent={{ kind: "lamina", id: invitationFrom }} signedInHref={null} />
        ) : null}
      </aside>

      {versus ? (
        <VersusCommunity
          tournamentId={page.id}
          sides={versus}
          songs={page.entries.map(({ id: songId, name, href }) => ({ id: songId, title: name, href }))}
          community={versus.community}
          missing={missing}
          viewer={viewerId ? await finishedChoices(page.viewerBracketId, viewerId) : "anonymous"}
        />
      ) : chain ? (
        <WinnerStaysCommunity page={page} />
      ) : (
        <section className="flex flex-col gap-3" aria-labelledby="comunidad">
          <h2 id="comunidad" className="font-display text-xl text-paper">
            {t("communityTitle")}
          </h2>
          {page.community ? (
            <>
              <BracketRoundsView
                items={page.entries.map((entry, index) => ({ id: entry.id, seed: index + 1, title: entry.name, artistName: subtitleOf(entry) }))}
                picks={communityMatches.map((match) => ({ round: match.round, slot: match.slot, winner: match.winner.id }))}
                layout={page.layout}
                matchNote={(match) => notes.get(`${match.round}:${match.slot}`) ?? null}
                championLabel={t("communityChampion")}
              />
              <p className="font-data text-xs text-paper-muted">{t(page.instrument ? "communityHintMusicians" : "communityHint")}</p>
            </>
          ) : (
            <>
              <p className="font-body text-sm text-paper-muted">{t("missingPlays", { count: missing })}</p>
              <ol className="grid gap-1 sm:grid-cols-2">
                {page.entries.map((entry, index) => (
                  <li key={entry.id} className="flex items-baseline gap-2 font-display text-sm text-paper">
                    <span className="w-6 shrink-0 font-data text-[11px] text-paper-muted">{index + 1}</span>
                    <Link href={entry.href} className="min-w-0 truncate hover:text-amber">
                      {entry.name}
                    </Link>
                    {subtitleOf(entry) ? <span className="truncate font-data text-xs text-paper-muted">{subtitleOf(entry)}</span> : null}
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}

      {page.stats ? (
        // Desde las jugadas mínimas, como el cuadro de la comunidad (add-tournament-stats).
        <section className="flex flex-col gap-3" aria-labelledby="estadisticas">
          <h2 id="estadisticas" className="font-display text-xl text-paper">
            {t("stats.title")}
          </h2>
          <TournamentStatsTable stats={page.stats} subtitleOf={subtitleOf} />
        </section>
      ) : null}

      {page.brackets.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="cuadros">
          <h2 id="cuadros" className="font-display text-xl text-paper">
            {special ? tFormat("gamesTitle") : t("bracketsTitle")}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {page.brackets.map((bracket) => (
              <li key={bracket.id} className="min-w-0">
                <Link
                  href={`/users/${encodeURIComponent(bracket.username)}/cards/${bracket.id}`}
                  className="flex flex-col gap-0.5 rounded border border-ink-border bg-ink-surface p-3 transition-colors hover:border-amber"
                >
                  <span className="truncate font-display text-sm text-paper">{bracket.title}</span>
                  <span className="truncate font-data text-xs text-paper-muted">
                    @{bracket.username} · {bracket.champion ? (versus ? tVersus("own.keeps", { name: bracket.champion.name }) : t("bracketChampion", { name: bracket.champion.name })) : t("inPlay")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}

export default withClientMessages("tournaments/[id]/page", TournamentPage);
