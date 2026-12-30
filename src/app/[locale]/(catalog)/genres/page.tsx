import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GenreIndexView } from "@/components/genres/GenreIndexView";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { isExploreEnabled } from "@/lib/config/discovery";
import { parseGenreIndexParams } from "@/services/genres/alphabet";
import { listGenreIndex } from "@/services/genres/genre-index";

// Géneros de la A a la Z (openspec: redesign-explore-cross-phase3, capability `genre-index`). La búsqueda y el filtro van en la dirección; si la
// lectura falla se ve la página de error, nunca una lista vacía.

interface GenresPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string | string[]; familia?: string | string[] }>;
}

export async function generateMetadata({ params }: GenresPageProps): Promise<Metadata> {
  await params;
  const t = await getTranslations("catalog.genres.index");
  return { title: t("heading") };
}

export default async function GenresPage({ params, searchParams }: GenresPageProps) {
  await params;
  const [{ q, family }, genres] = await Promise.all([searchParams.then(parseGenreIndexParams), listGenreIndex()]);
  const t = await getTranslations("catalog.genres.index");
  const tExplore = await getTranslations("catalog.explore");
  const tCommon = await getTranslations("common");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col items-start gap-6 px-4 py-12">
      <Breadcrumbs
        items={[
          { label: tCommon("home"), href: "/" },
          ...(isExploreEnabled() ? [{ label: tExplore("navLabel"), href: "/explore" }] : []),
          { label: t("crumb") },
        ]}
      />
      <GenreIndexView genres={genres} query={q} family={family} />
    </main>
  );
}
