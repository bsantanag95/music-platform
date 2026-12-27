import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { AnonymousTournamentPlay } from "@/components/laminas/AnonymousTournamentPlay";
import { LaminaCta } from "@/components/laminas/LaminaCta";
import { SourceAttribution } from "@/components/layout/SourceAttribution";
import { BoardCredits, BracketBoard } from "@/components/laminas/BracketBoard";
import { BracketChampion } from "@/components/laminas/BracketChampion";
import { VersusResult } from "@/components/laminas/VersusResult";
import { versusOf, VersusRows, VersusScore, versusSongs } from "@/components/laminas/VersusRows";
import { WinnerStaysChain, WinnerStaysChampion, WinnerStaysEntrants } from "@/components/laminas/WinnerStaysResult";
import { TierListView } from "@/components/laminas/TierListView";
import { ShareAction } from "@/components/share/ShareAction";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { ApiError } from "@/lib/api/errors";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { bracketRounds } from "@/lib/brackets/seed";
import { bracketMoment } from "@/lib/brackets/view";
import { albumHref, songHref } from "@/lib/catalog-links";
import { laminaBuildHref } from "@/lib/laminas/intent";
import { isValidUuid } from "@/lib/validation";
import { resolveSession } from "@/services/auth/sessions";
import { getUserLamina, laminaKindById } from "@/services/laminas/laminas";
import { getUserBracket, ownBracketInTournament } from "@/services/laminas/brackets";
import { getTournamentPage, tournamentHasPage, tournamentPreviewBracket } from "@/services/tournaments/tournaments";
import { PlayTournamentButton } from "@/components/laminas/PlayTournamentButton";
import { getUserTierList } from "@/services/laminas/tiers";
import { buildShareMetadata } from "@/services/share/metadata";
import { ScoreChip } from "@/components/ratings/ScoreChip";

// Página pública de una Lámina (spec top-laminas): el destino de lo que se comparte. Cada ítem lleva a su disco o su
// canción. Las notas llegan solo si el dueño las encendió.

interface PageProps {
  params: Promise<{ username: string; id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidUuid(id)) return {};
  const kind = await laminaKindById(id);
  return buildShareMetadata(kind === "tier" || kind === "bracket" ? kind : "top", id, await getLocale(), { withTitle: true });
}

/** Tier list (spec tier-laminas): los seis niveles, sin la bandeja, y "Arma la tuya" para quien no es su dueño (add-tier-list-lamina-phase3). */
async function tierListPage(username: string, id: string, viewerId: string | null, viewerUsername: string | null) {
  const tierList = await getUserTierList(username, id, viewerId).catch((error: unknown) => {
    if (error instanceof ApiError) return null;
    throw error;
  });
  if (!tierList) notFound();
  const t = await getTranslations("laminas");
  const owner = viewerUsername === username;
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/users/${encodeURIComponent(username)}`} className="font-data text-xs text-paper-muted hover:text-paper">
          @{username}
        </Link>
        <div className="flex items-center gap-4">
          {owner ? (
            <Link href={`/me/cards/${tierList.id}`} className="font-data text-xs text-paper-muted hover:text-paper">
              {t("edit")}
            </Link>
          ) : null}
          <ShareAction kind="tier" refId={tierList.id} />
        </div>
      </div>
      <header className="flex flex-col gap-1">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{t("formats.tier")}</p>
        <h1 className="font-display text-3xl text-paper">{tierList.title}</h1>
      </header>
      <TierListView
        tierList={tierList}
        canReport={Boolean(viewerId) && !owner}
        tierItemsLabel={(label, count) => t("tier.tierItems", { group: label, count, kind: tierList.instrument ? "musician" : tierList.entityType })}
      />
      {owner ? null : (
        <LaminaCta
          intent={{ kind: "lamina", id: tierList.id }}
          signedInHref={viewerId ? laminaBuildHref(tierList.id) : null}
          title={t("tier.cta.title")}
          description={t(`tier.cta.description.${tierList.instrument ? "musician" : tierList.entityType}`)}
        />
      )}
    </main>
  );
}

/** Los cruces de «Canción por canción» (add-versus-albums); sin terminar, con el marcador de cómo va. */
function VersusBoard({ bracket, sides, heading }: { bracket: BracketDetail; sides: NonNullable<BracketDetail["versus"]>; heading: string }) {
  const { choices, score, finished } = versusOf(bracket);
  return (
    <section aria-labelledby="bracket-board-heading" className="flex w-full flex-col gap-4">
      <h2 id="bracket-board-heading" className="font-display text-xl font-semibold text-paper">
        {heading}
      </h2>
      {finished ? null : <VersusScore sides={sides} score={score} />}
      <VersusRows sides={sides} songs={versusSongs(bracket.items)} choices={choices} />
    </section>
  );
}

/** Cuadro (spec bracket-laminas): el mismo cuadro que ve su dueño y, si está completo, su campeón; solo lectura. */
async function bracketPage(username: string, id: string, viewerId: string | null, viewerUsername: string | null) {
  const bracket = await getUserBracket(username, id, viewerId).catch((error: unknown) => {
    if (error instanceof ApiError) return null;
    throw error;
  });
  if (!bracket) notFound();
  const t = await getTranslations("laminas");
  const owner = viewerUsername === username;
  const chain = bracket.layout === "winner_stays";
  const { versus } = bracket;
  // Los formatos con sus propias palabras: no es un cuadro para quien lo lee.
  const words = versus ? "versus" : chain ? "winnerStays" : null;
  const cta = { title: t("bracket.cta.title"), signedIn: words ? t(`${words}.ctaText`) : t("bracket.cta.description"), signedOut: words ? t(`${words}.ctaTextSignedOut`) : t("bracket.cta.descriptionSignedOut") };
  // Torneo (add-tournaments-phase2): enlace a su página si la tiene, y "Arma la tuya" en el mismo torneo para quien no es el dueño.
  const [hasPage, ownInTournament] = await Promise.all([
    tournamentHasPage(bracket.tournamentId),
    viewerId && !owner ? ownBracketInTournament(viewerId, bracket.tournamentId) : Promise.resolve(null),
  ]);
  // Sin sesión se juega aquí mismo (add-anonymous-play-from-shared-bracket), con la siembra del torneo y no la de este cuadro:
  // así es la misma partida que en la página del torneo, comparte su copia en el navegador y encaja al guardarla allí.
  const tournamentPage = !viewerId && hasPage ? await getTournamentPage(bracket.tournamentId, null) : null;
  const preview = tournamentPage ? await tournamentPreviewBracket(tournamentPage, bracket.title) : null;
  const items = bracket.items.map((item) => ({ id: item.id, seed: item.seed, title: item.target.title, face: item.face }));
  const moment = bracketMoment(
    bracketRounds(
      items.map((item) => item.id),
      bracket.picks,
      bracket.layout,
    ),
  );
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[84rem] flex-col gap-8 px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/users/${encodeURIComponent(username)}`} className="font-data text-xs text-paper-muted hover:text-paper">
          @{username}
        </Link>
        <div className="flex items-center gap-4">
          {owner ? (
            <Link href={`/me/cards/${bracket.id}`} className="font-data text-xs text-paper-muted hover:text-paper">
              {t("edit")}
            </Link>
          ) : null}
          <ShareAction kind="bracket" refId={bracket.id} />
        </div>
      </div>
      <header className="flex flex-col gap-1">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">
          {/* Con instrumento, «Torneo de 8 guitarristas» ya dice el tamaño. */}
          {bracket.instrument ? t(`tournament.generatedTitle.${bracket.instrument}`, { count: bracket.items.length }) : null}
          {bracket.instrument && bracket.layout === "groups" ? " · " : null}
          {words ? t(`${words}.name`) : bracket.layout === "groups" ? t("bracket.formatGroups", { size: bracket.size }) : bracket.instrument ? null : t("bracket.format", { size: bracket.size })}
        </p>
        <h1 className="font-display text-3xl text-paper">{bracket.title}</h1>
        {hasPage ? (
          <Link href={`/tournaments/${bracket.tournamentId}`} className="font-data text-xs text-amber underline-offset-4 hover:underline">
            {t("tournament.viewTournament")}
          </Link>
        ) : null}
      </header>
      {versus ? <VersusResult bracket={bracket} /> : chain ? <WinnerStaysChampion bracket={bracket} /> : <BracketChampion bracket={bracket} />}
      {versus ? <VersusBoard bracket={bracket} sides={versus} heading={t("versus.rows")} /> : <section aria-labelledby="bracket-board-heading" className="flex flex-col gap-4">
        <h2 id="bracket-board-heading" className="font-display text-xl font-semibold text-paper">
          {!chain ? t(`bracket.moment.${moment}`) : moment === "ready" ? t("winnerStays.entrants") : t(`winnerStays.chain.${moment}`)}
        </h2>
        {!chain ? (
          <BracketBoard items={items} picks={bracket.picks} layout={bracket.layout} />
        ) : moment === "ready" ? (
          <WinnerStaysEntrants items={bracket.items} />
        ) : (
          <WinnerStaysChain bracket={bracket} />
        )}
        <BoardCredits items={chain ? [...items].sort((a, b) => a.title.localeCompare(b.title)) : items} />
      </section>}
      {owner ? null : viewerId ? (
        <aside className="flex flex-wrap items-center justify-between gap-4 rounded border border-ink-border bg-ink-surface p-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="font-display text-base text-paper">{cta.title}</h2>
            <p className="font-body text-sm text-paper-muted">{cta.signedIn}</p>
          </div>
          {ownInTournament ? (
            <Link
              href={`/me/cards/${ownInTournament}`}
              className="rounded border border-amber px-4 py-2 font-display text-sm text-amber transition-colors hover:bg-amber hover:text-ink"
            >
              {words ? t(`${words}.yourGame`) : t("tournament.yourBracket")}
            </Link>
          ) : (
            <PlayTournamentButton tournamentId={bracket.tournamentId} title={bracket.title} fromBracketId={bracket.id} label={words ? t(`${words}.play`) : undefined} />
          )}
        </aside>
      ) : preview ? (
        <aside className="flex flex-wrap items-center justify-between gap-4 rounded border border-ink-border bg-ink-surface p-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="font-display text-base text-paper">{cta.title}</h2>
            <p className="font-body text-sm text-paper-muted">{cta.signedOut}</p>
          </div>
          <AnonymousTournamentPlay preview={preview} attribution={<SourceAttribution />} />
        </aside>
      ) : (
        // Sin sesión y sin página del torneo: la intención de Lámina lleva al registro y vuelve a `/me/cards?desde=<id>`.
        <LaminaCta
          intent={{ kind: "lamina", id: bracket.id }}
          signedInHref={null}
          title={cta.title}
          description={cta.signedIn}
        />
      )}
    </main>
  );
}

async function UserLaminaPage({ params }: PageProps) {
  const { username, id } = await params;
  if (!isValidUuid(id)) notFound();
  const session = await resolveSession();
  const kind = await laminaKindById(id);
  if (kind === "tier") return tierListPage(username, id, session?.user.id ?? null, session?.user.username ?? null);
  if (kind === "bracket") return bracketPage(username, id, session?.user.id ?? null, session?.user.username ?? null);
  const lamina = await getUserLamina(username, id, session?.user.id ?? null).catch((error: unknown) => {
    if (error instanceof ApiError) return null;
    throw error;
  });
  if (!lamina) notFound();

  const t = await getTranslations("laminas");
  const owner = session?.user.username === username;
  const ranked = lamina.format !== "grid9";
  const href = (item: (typeof lamina.items)[number]) =>
    lamina.entityType === "recording" ? songHref(null, item.target.title, item.target.id) : albumHref(null, item.target.title, item.target.id);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/users/${encodeURIComponent(username)}`} className="font-data text-xs text-paper-muted hover:text-paper">
          @{username}
        </Link>
        <div className="flex items-center gap-4">
          {owner ? (
            <Link href={`/me/cards/${lamina.id}`} className="font-data text-xs text-paper-muted hover:text-paper">
              {t("edit")}
            </Link>
          ) : null}
          <ShareAction kind="top" refId={lamina.id} />
        </div>
      </div>
      <header className="flex flex-col gap-1">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{t(`formats.${lamina.format}`)}</p>
        <h1 className="font-display text-3xl text-paper">{lamina.title}</h1>
      </header>
      <ol className={ranked ? "flex flex-col gap-2" : "grid grid-cols-3 gap-2"}>
        {lamina.items.map((item, index) => (
          <li key={item.id}>
            <Link
              href={href(item)}
              className={ranked ? "flex items-center gap-3 rounded border border-ink-border bg-ink-surface p-2 transition-colors hover:border-amber" : "block"}
            >
              {ranked ? <span className={`w-8 text-center font-data text-lg ${index === 0 ? "text-amber" : "text-paper-muted"}`}>{index + 1}</span> : null}
              <CoverThumb cover={item.target.coverThumbUrl} label={ranked ? "" : item.target.title} className={ranked ? "size-16 shrink-0 rounded" : "aspect-square w-full rounded"} />
              {ranked ? (
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-display text-base text-paper">{item.target.title}</span>
                  {item.target.artistName ? <span className="truncate font-data text-xs text-paper-muted">{item.target.artistName}</span> : null}
                </span>
              ) : null}
              {ranked && lamina.showScores && item.score ? (
                item.score.detailedScore != null ? (
                  // El puntaje en su ficha de color (openspec: color-scores-sitewide), leído tal cual.
                  <ScoreChip score={item.score.detailedScore} size="md" announce className="shrink-0" />
                ) : (
                  <span className="font-data text-sm text-paper">{`${Number(item.score.stars)}★`}</span>
                )
              ) : null}
            </Link>
          </li>
        ))}
      </ol>
      {owner ? null : <LaminaCta intent={{ kind: "lamina", id: lamina.id }} signedInHref={session ? laminaBuildHref(lamina.id) : null} />}
    </main>
  );
}

export default withClientMessages("users/[username]/cards/[id]/page", UserLaminaPage);
