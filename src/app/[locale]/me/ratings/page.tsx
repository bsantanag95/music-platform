import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/services/auth/page-auth";
import { listMyRatings } from "@/services/ratings/my-ratings";
import { MyRatingsFiltersSchema, type MyRatingsFilters } from "@/lib/api/schemas/my-ratings";
import { MyRatingsList } from "@/components/ratings/MyRatingsList";
import { RATINGS_PAGE_SIZE } from "@/components/ratings/ratings-shared";
import { withClientMessages } from "@/i18n/client-messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ratings");
  return { title: t("title") };
}

type SearchParams = Record<string, string | string[] | undefined>;

function parseRatingsFilters(searchParams: SearchParams): MyRatingsFilters {
  const pick = (key: string): string | undefined => {
    const value = searchParams[key];
    return typeof value === "string" && value ? value : undefined;
  };
  const raw = {
    sort: pick("sort"),
    stars: pick("stars") ? Number(pick("stars")) : undefined,
    type: pick("type"),
    year: pick("year") ? Number(pick("year")) : undefined,
    decade: pick("decade") ? Number(pick("decade")) : undefined,
    q: pick("q")?.trim() || undefined,
    group: pick("group"),
  };
  const parsed = MyRatingsFiltersSchema.safeParse(raw);
  return parsed.success ? parsed.data : {};
}

async function RatingsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const t = await getTranslations("ratings");
  const user = await requirePageUser();
  const filters = parseRatingsFilters(await searchParams);
  const initial = await listMyRatings(user.id, 1, RATINGS_PAGE_SIZE, filters);
  // Un solo ancho para Muro y Lista (6xl, redesign-ratings-score-phase3) y el título alineado con el contenido: cambiar de modo
  // no mueve la cabecera ni la barra.
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 py-12">
      <h1 className="font-display text-2xl text-paper">{t("title")}</h1>
      <MyRatingsList initial={initial} initialFilters={filters} />
    </main>
  );
}

export default withClientMessages("me/ratings/page", RatingsPage);
