import { rethrowUnexpected } from "@/lib/api/expected-error";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { RawSearchParams } from "@/lib/search-params";
import { resolveSession } from "@/services/auth/sessions";
import { getProfileByUsername } from "@/services/social/profiles";
import { listProfileCollection } from "@/services/collection/collection";
import { CollectionShelf } from "@/components/collection/CollectionShelf";
import { readCollectionUrlFilters } from "@/components/collection/collection-url-filters";
import { ShareAction } from "@/components/share/ShareAction";
import { redirectIfRenamed } from "@/services/profiles/renamed-redirect";
import { buildAccountShareMetadata } from "@/services/share/metadata";
import { withClientMessages } from "@/i18n/client-messages";

interface PageProps {
  params: Promise<{ username: string }>;
  searchParams: Promise<RawSearchParams>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  return buildAccountShareMetadata("user_collection", username, await getLocale());
}

// Colección completa de un perfil, de solo lectura — el destino de "Ver toda la
// colección" y de "Ver los N" de cada artista en el estante del Nivel 2
// (`CollectionPreview`, que muestra solo los artistas de los que más copias
// tiene). Distinta de `/me/collection`: esa es la vista de gestión del propio
// dueño (editar, quitar, cambiar audiencia, lista de deseados); esta sirve a
// cualquier perfil accesible, dueño incluido, con los mismos conteos, buscador y
// filtros pero sin ninguna acción de gestión. Mismo criterio de acceso que el
// resto del perfil (`profile.accessible` + la matriz de audiencia de
// `listProfileCollection`).
async function ProfileCollectionPage({ params, searchParams }: PageProps) {
  const { username } = await params;
  const t = await getTranslations("collection");
  const tUsers = await getTranslations("users");

  const session = await resolveSession();
  const viewerId = session?.user.id ?? null;

  let profile;
  try {
    profile = await getProfileByUsername(username, viewerId);
  } catch (error) {
    rethrowUnexpected(error);
    await redirectIfRenamed(username, "/collection");
    notFound();
  }

  // El "Ver los N" de un artista en el estante del perfil abre esta página con `?q=<artista>`.
  const filters = readCollectionUrlFilters(await searchParams);
  const initial = profile.accessible
    ? await listProfileCollection(username, viewerId, 1, 20, filters)
    : null;

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 px-4 py-12">
      <div className="flex w-full max-w-6xl flex-col gap-6">
        <Link href={`/users/${profile.username}`} className="font-data text-xs text-paper-muted hover:text-paper">
          @{profile.username}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl text-paper">{t("title")}</h1>
          <ShareAction kind="user_collection" refId={profile.id} />
        </div>
        {initial === null ? (
          <p className="font-body text-sm text-paper-muted">{tUsers("connections.privateNotice")}</p>
        ) : (
          <CollectionShelf initial={initial} initialFilters={filters} readOnly username={profile.username} />
        )}
      </div>
    </main>
  );
}

export default withClientMessages("users/[username]/collection/page", ProfileCollectionPage);
