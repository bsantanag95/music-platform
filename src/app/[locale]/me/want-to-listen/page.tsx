import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/services/auth/page-auth";
import { listMyWantToListen } from "@/services/want-to-listen/want-to-listen";
import { AddPendingButton } from "@/components/want-to-listen/AddPendingButton";
import { WantToListenList } from "@/components/want-to-listen/WantToListenList";
import { parseWantToListenFilters } from "@/components/want-to-listen/want-to-listen-shared";
import type { RawSearchParams } from "@/lib/search-params";
import { withClientMessages } from "@/i18n/client-messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("wantToListen");
  return { title: t("title") };
}

async function WantToListenPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const t = await getTranslations("wantToListen");
  const user = await requirePageUser();
  const filters = parseWantToListenFilters(await searchParams);
  const initial = await listMyWantToListen(user.id, 1, 20, filters);

  // Un solo ancho para los tres modos (4xl, como Calificaciones y Favoritos) y la cabecera alineada con
  // el contenido: cambiar de modo no la mueve. El listado llena su contenedor.
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 px-4 py-12">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl text-paper">{t("title")}</h1>
          <p className="font-body text-sm text-paper-muted">{t("description")}</p>
        </div>
        <AddPendingButton />
      </header>
      <WantToListenList initial={initial} initialFilters={filters} />
    </main>
  );
}

export default withClientMessages("me/want-to-listen/page", WantToListenPage);
