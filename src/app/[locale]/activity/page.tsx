import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { resolveSession } from "@/services/auth/sessions";
import { listCommunityActivity } from "@/services/activity/community-activity";
import { listFeed, listFeedAuthors } from "@/services/feed/feed";
import { listMyRecentActivity } from "@/services/home/home";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { Link } from "@/i18n/navigation";
import { CommunityActivitySection } from "@/components/activity/CommunityActivitySection";
import { ActivityTabs } from "@/components/activity/ActivityTabs";
import { ActivityContextRail } from "@/components/activity/ActivityContextRail";
import { ConversationStrip } from "@/components/activity/ConversationStrip";
import { JoinInvite } from "@/components/activity/JoinInvite";
import type { FeedInterlude } from "@/components/feed/FeedActivityList";
import { listTrendingConversations } from "@/services/activity/trending-conversations";
import { kindFromParam, tabFromParam, type ActivitySource } from "@/components/activity/activity-tab-param";
import type { CommunityActivityKind } from "@/lib/api/schemas/feed";
import { withClientMessages } from "@/i18n/client-messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("feed");
  return { title: t("community.pageTitle") };
}

const PAGE_SIZE = 10;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Superficie pública de actividad de la comunidad (add-community-activity-surface,
// add-community-activity-tabs, redesign-activity-page). Sin sesión solo existe "Recientes" (ratings, comentarios y
// reseñas públicos) y se renderiza directo, sin pestañas — con una sola fuente, una barra de pestañas no aporta nada.
// Con sesión se suman "Siguiendo" (mismo feed que `/me/feed`) y "Tú" (mismo rastro que "Tu rastro reciente" de
// Inicio) como pestañas, y la pestaña activa llega en `?tab=`.
async function CommunityActivityPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("feed");
  const tCommon = await getTranslations("common");
  const session = await resolveSession();
  const viewerId = session?.user.id ?? null;
  const { tab: tabParam, kind: kindParam } = await searchParams;
  // Sin sesión no hay pestañas: `tab` se ignora.
  const active: ActivitySource = viewerId ? tabFromParam(typeof tabParam === "string" ? tabParam : null) : "recent";
  // Filtro de tipo de la pestaña activa; uno que no aplica a esa pestaña se ignora.
  const kind = kindFromParam(active, typeof kindParam === "string" ? kindParam : null);

  // Solo la pestaña activa trae su primera página completa; de las otras basta saber si tienen algo (una entrada)
  // para decidir el estado vacío global. Antes se pedían las tres páginas aunque nunca se abrieran. El filtro solo se
  // aplica a la página completa de la pestaña activa: las otras se piden sin filtro.
  const sizeFor = (source: ActivitySource) => (source === active ? PAGE_SIZE : 1);
  const kindFor = (source: ActivitySource) => (source === active ? kind : undefined);
  const [recent, fromFollowing, own, followedAuthors, conversations] = await Promise.all([
    listCommunityActivity(viewerId, null, sizeFor("recent"), {
      kind: kindFor("recent") as CommunityActivityKind | undefined,
    }),
    viewerId
      ? listFeed(viewerId, null, sizeFor("from-following"), { kind: kindFor("from-following") })
      : Promise.resolve(null),
    viewerId ? listMyRecentActivity(viewerId, null, sizeFor("own")) : Promise.resolve(null),
    viewerId ? listFeedAuthors(viewerId) : Promise.resolve(null),
    listTrendingConversations(viewerId),
  ]);

  // Con un filtro activo la pestaña puede venir vacía aunque haya actividad: no es el caso de "nada que mostrar", el
  // panel ya ofrece "Ver todo".
  const anySection =
    kind !== undefined ||
    recent.entries.length > 0 ||
    (fromFollowing?.entries.length ?? 0) > 0 ||
    (own?.entries.length ?? 0) > 0;

  // Cada panel vacío con una salida (D9): a Explorar, o a descubrir personas si "Siguiendo" está vacío. Distingue
  // "no sigue a nadie" de "la gente que sigue no publicó nada".
  const followsAnyone = (followedAuthors?.length ?? 0) > 0;
  const explore = { label: t("community.empty.exploreAction"), href: "/explore" };

  // Por debajo de `lg` el riel va después de la lista: la conversación y la invitación sin sesión entran al feed, tras la cuarta y
  // la octava fila (redesign-activity-phase3). Desde `lg` siguen en el riel.
  const interludes: FeedInterlude[] = [
    ...(conversations.length > 0
      ? [{ key: "conversation", after: 4, node: <ConversationStrip conversations={conversations} /> }]
      : []),
    ...(viewerId ? [] : [{ key: "join", after: 8, node: <JoinInvite variant="compact" /> }]),
  ];
  // Lo que queda del riel para después de la lista en el teléfono es, con sesión, «Sigue a más gente»
  // (con menos de 3 seguidos) o «Gente que sigues» (balance-activity-layout): con sesión siempre hay uno.
  const railBelowLg = Boolean(viewerId);
  const discover = { label: t("community.empty.discoverAction"), href: "/users" };

  // Marco de 88rem de Inicio y Explorar (redesign-activity-phase1). Riel de contexto (redesign-activity-page, D10): desde
  // `lg` a la derecha del feed, que conserva su ancho de lectura (`max-w-3xl`) — el espacio sobrante queda entre los dos,
  // no estira la lectura; por debajo, después de la lista.
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[88rem] flex-col items-start gap-8 px-4 pb-16 pt-10 sm:px-8 xl:px-12">
      {/* Cabecera de página: miga, título en la escala de Explorar y una frase de entrada. Sin sesión, la invitación va acá
          y no solo en el riel, que en el teléfono queda debajo de la lista (redesign-activity-phase1). */}
      <header className="flex w-full flex-col gap-3 border-b border-ink-border pb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-10 sm:pb-8">
        <div className="flex min-w-0 flex-col gap-3">
          <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: t("community.heading") }]} />
          <h1 className="font-display text-[clamp(2.5rem,5vw,4rem)] font-bold leading-[0.95] tracking-[-0.035em] text-paper">
            {t("community.heading")}
          </h1>
          <p className="max-w-[56ch] font-body text-lg text-paper-muted">{t("community.subtitle")}</p>
        </div>
        {viewerId ? null : (
          <div className="mt-2 flex shrink-0 items-center gap-2 font-display text-sm sm:mt-0">
            <Link
              href="/auth/register"
              className="inline-flex h-11 flex-1 items-center justify-center rounded-md bg-accent px-5 font-medium text-ink transition-colors hover:bg-amber-hover sm:h-10 sm:flex-none"
            >
              {tCommon("createAccount")}
            </Link>
            <Link
              href="/auth/login"
              className="inline-flex h-11 items-center rounded-md px-3.5 text-paper-muted transition-colors hover:bg-ink-surface hover:text-paper sm:h-10"
            >
              {tCommon("login")}
            </Link>
          </div>
        )}
      </header>

      {/* El feed crece hasta 52rem y el riel a 360 px desde `xl`, para no dejar media página vacía a la derecha
          (balance-activity-layout). La lectura no se estira: reseñas y comentarios limitan su ancho a 60 caracteres. */}
      <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="w-full min-w-0 max-w-[52rem]">
          {!anySection ? (
            <EmptyState title={t("community.emptyTitle")} description={t("community.emptyDescription")} />
          ) : fromFollowing && own ? (
            <ActivityTabs
              tablistLabel={t("community.tablistLabel")}
              interludes={interludes}
              tabs={[
                {
                  key: "recent",
                  label: t("community.recentHeading"),
                  initial: active === "recent" ? recent : undefined,
                  initialKind: active === "recent" ? kind : undefined,
                  empty: {
                    title: t("community.empty.recentTitle"),
                    description: t("community.empty.recentDescription"),
                    action: explore,
                  },
                },
                {
                  key: "from-following",
                  label: t("community.followingHeading"),
                  initial: active === "from-following" ? fromFollowing : undefined,
                  initialKind: active === "from-following" ? kind : undefined,
                  empty: followsAnyone
                    ? {
                        title: t("community.empty.followingQuietTitle"),
                        description: t("community.empty.followingQuietDescription"),
                        action: discover,
                      }
                    : {
                        title: t("community.empty.followingNoneTitle"),
                        description: t("community.empty.followingNoneDescription"),
                        action: discover,
                      },
                },
                {
                  key: "own",
                  label: t("community.ownHeading"),
                  initial: active === "own" ? own : undefined,
                  empty: {
                    title: t("community.empty.ownTitle"),
                    description: t("community.empty.ownDescription"),
                    action: explore,
                  },
                },
              ]}
            />
          ) : recent.entries.length > 0 || kind ? (
            <CommunityActivitySection
              source="recent"
              headingKey="community.recentHeading"
              initial={recent}
              initialKind={kind}
              interludes={interludes}
            />
          ) : null}
        </div>
        <div className={`lg:sticky lg:top-24 lg:block lg:self-start${railBelowLg ? "" : " hidden"}`}>
          <ActivityContextRail
            conversations={conversations}
            followingCount={followedAuthors?.length ?? null}
            following={followedAuthors}
            inlineBelowLg
          />
        </div>
      </div>
    </main>
  );
}

export default withClientMessages("activity/page", CommunityActivityPage);
