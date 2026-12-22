import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { creditedFaces, ProfileGameCard } from "@/components/profiles/ProfileGameCard";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageNav } from "@/components/ui/PageNav";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { rethrowUnexpected } from "@/lib/api/expected-error";
import { LISTING_PAGE_SIZE, listingHref, parseListingChoice, parseListingPage, resolveListingPage } from "@/lib/listing";
import { resolveSession } from "@/services/auth/sessions";
import { countProfileGames, listProfileGames, PROFILE_GAME_TABS, totalOf } from "@/services/play/profile-games";
import { redirectIfRenamed } from "@/services/profiles/renamed-redirect";
import { getProfileByUsername } from "@/services/social/profiles";

// Todos los juegos de una persona (openspec: redesign-profile-tournaments, spec profile-tournaments): el destino de «Ver todo» de la sección
// «Torneos» del perfil. Lo mismo que esa sección muestra a quien mira, con pestañas por tipo y paginación. Sin acciones de gestión: las de la
// dueña viven en «Mis juegos». Mismo trato que las demás páginas del perfil para uno que no se puede ver.

interface PageProps {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  const t = await getTranslations("duels.games.profile");
  return { title: t("metaTitle", { name: `@${username}` }) };
}

export default async function ProfileGamesPage({ params, searchParams }: PageProps) {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  const session = await resolveSession();
  const viewerId = session?.user.id ?? null;

  let profile;
  try {
    profile = await getProfileByUsername(username, viewerId);
  } catch (error) {
    rethrowUnexpected(error);
    await redirectIfRenamed(username, "/games");
    notFound();
  }

  const base = `/users/${encodeURIComponent(profile.username)}/games`;
  const tab = parseListingChoice(query.tab, PROFILE_GAME_TABS);
  const counts = await countProfileGames(profile.username, viewerId);
  const total = totalOf(counts);
  const { page, pages, offset } = resolveListingPage(parseListingPage(query.page), tab && counts ? counts[tab] : total);
  const [t, tGames, tPlay, tLamina, tUsers, tCommon, format, games] = await Promise.all([
    getTranslations("duels.games.profile"),
    getTranslations("duels.games"),
    getTranslations("duels.play"),
    getTranslations("laminas"),
    getTranslations("users"),
    getTranslations("common"),
    getFormatter(),
    total > 0 ? listProfileGames(profile.username, viewerId, { tab, limit: LISTING_PAGE_SIZE, offset }) : [],
  ]);
  const name = profile.displayName ?? `@${profile.username}`;
  const own = profile.relation === "self";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:py-10">
      <div className="flex flex-col gap-5">
        <Breadcrumbs
          items={[
            { label: tCommon("home"), href: "/" },
            { label: name, href: `/users/${encodeURIComponent(profile.username)}` },
            { label: tLamina("tournament.profileTitle") },
          ]}
        />
        <h1 className="break-words font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">{t("pageTitle", { name })}</h1>
        {counts && total > 0 ? (
          <SectionTabs
            label={t("tabsLabel")}
            tabs={[
              { href: base, label: t("tabs.all"), current: !tab, count: total },
              ...PROFILE_GAME_TABS.filter((key) => counts[key] > 0 || tab === key).map((key) => ({
                href: listingHref(base, { tab: key }),
                label: t(`tabs.${key}`),
                current: tab === key,
                count: counts[key],
              })),
            ]}
          />
        ) : null}
      </div>

      {counts === null ? (
        <p className="font-body text-base text-paper-muted">{tUsers("connections.privateNotice")}</p>
      ) : games.length === 0 ? (
        <p className="font-body text-base text-paper-muted">{own ? (tab ? t("emptyOwnTab") : t("emptyOwn")) : t("empty")}</p>
      ) : (
        <div className="flex flex-col gap-6">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-listing="profile-games">
            {games.map((game) => (
              <li key={game.id} className="min-w-0">
                <ProfileGameCard game={game} username={profile.username} own={own} texts={{ t: tGames, tLamina, format }} />
              </li>
            ))}
          </ul>
          <PageNav
            page={page}
            pages={pages}
            hrefFor={(n) => listingHref(base, { tab }, n)}
            labels={{ previous: tPlay("previous"), next: tPlay("next"), position: tPlay("pageOf", { page, pages }) }}
          />
          <PhotoCredits collapsed sides={creditedFaces(games)} />
        </div>
      )}
    </main>
  );
}

