import type { Metadata } from "next";
import { getTimeZone, getTranslations } from "next-intl/server";
import { requirePageUser } from "@/services/auth/page-auth";
import { listMyDiary } from "@/services/diary/diary";
import { DiaryActivityList } from "@/components/diary/DiaryActivityList";
import { DiaryBridgeProvider } from "@/components/diary/DiaryBridge";
import { DiaryContextRail } from "@/components/diary/DiaryContextRail";
import { LogListenButton } from "@/components/diary/LogListenButton";
import { listMyWantToListen } from "@/services/want-to-listen/want-to-listen";
import { filtersFromSearchParams, toApiFilters } from "@/components/diary/diary-filters";
import { withClientMessages } from "@/i18n/client-messages";
import { Link } from "@/i18n/navigation";
import { currentYearIn, listYearsWithListens } from "@/services/laminas/year";
import { YearInvitationCard } from "@/components/laminas/YearInvitationCard";
import { yearInvitationForRequest } from "@/lib/year-invitation-request";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("diary");
  return { title: t("title") };
}

const RAIL_TO_LOG = 4;

async function DiaryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations("diary");
  const user = await requirePageUser();
  // La página 1 se siembra en la misma zona horaria con la que el cliente
  // agrupa por mes y filtra (openspec: redesign-diary-page, D1).
  const timeZone = await getTimeZone();
  // Los filtros de la URL siembran la primera página (D7); los valores
  // inválidos se ignoran en vez de propagar el 400 de la API.
  const initialFilters = filtersFromSearchParams(await searchParams);
  const [initial, wanted, years, invitation] = await Promise.all([
    listMyDiary(user.id, 1, 20, { ...toApiFilters(initialFilters), timeZone }),
    // «Para anotar» del riel (D10): los Pendientes más recientes.
    listMyWantToListen(user.id, 1, RAIL_TO_LOG),
    listYearsWithListens(user.id, timeZone),
    // Invitación de diciembre (add-year-in-discs-phase3): del 1 de diciembre al 15 de enero, el año que cierra.
    yearInvitationForRequest(user.id),
  ]);
  // "Tu año en discos" del año que se mira (openspec: add-year-in-discs-phase1): el del filtro o el actual, si tiene escuchas.
  const yearInView = initialFilters.year ? Number(initialFilters.year) : currentYearIn(timeZone);
  const yearHref = years.includes(yearInView) ? `/users/${encodeURIComponent(user.username)}/year/${yearInView}` : null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-10 sm:py-12 lg:max-w-6xl">
      {/* Cabecera con punto de partida (openspec: redesign-diary-page, D5). */}
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl text-paper">{t("title")}</h1>
          <p className="mt-1 font-body text-sm text-paper-muted">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {yearHref ? (
            <Link href={yearHref} className="min-h-9 font-data text-xs text-amber underline-offset-2 hover:underline">
              {t("yearInDiscs", { year: yearInView })}
            </Link>
          ) : null}
          <LogListenButton />
        </div>
      </header>
      {invitation ? <YearInvitationCard username={user.username} year={invitation.year} inProgress={invitation.inProgress} /> : null}
      {/* Desde 1024px, la lista junto a un riel fijo (D10). Por debajo no hay
          riel: la fecha ya está en el filtro y una lista con carga continua no
          tiene final donde ponerlo. */}
      <DiaryBridgeProvider>
        <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-12">
          <div className="min-w-0">
            <DiaryActivityList initial={initial} initialFilters={initialFilters} />
          </div>
          <div className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
            <DiaryContextRail
              toLog={wanted.items}
              profileDiaryHref={`/users/${encodeURIComponent(user.username)}/diary`}
            />
          </div>
        </div>
      </DiaryBridgeProvider>
    </main>
  );
}

export default withClientMessages("me/diary/page", DiaryPage);
