import { rethrowUnexpected } from "@/lib/api/expected-error";
import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { resolveSession } from "@/services/auth/sessions";
import { getProfileByUsername } from "@/services/social/profiles";
import { getUserListDetail } from "@/services/lists/lists";
import { saveCountsFor, savedStateFor } from "@/services/lists/saved-lists";
import { countsByListId } from "@/services/journeys/progress";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListDetailHeader } from "@/components/lists/ListDetailHeader";
import { ListItemsView } from "@/components/lists/ListItemsView";
import { ShareAction } from "@/components/share/ShareAction";
import { collectionHref, listSegment } from "@/lib/catalog-links";
import { resolveCatalogRoute } from "@/lib/catalog-route";
import { parseCatalogSegment } from "@/lib/slug";
import { generatedRefsFor } from "@/services/discovery/collections/generated";
import { collectionTitle } from "@/services/discovery/collections/titles";
import { redirectIfRenamed } from "@/services/profiles/renamed-redirect";
import { buildShareMetadata } from "@/services/share/metadata";
import { withClientMessages } from "@/i18n/client-messages";

interface PageProps {
  params: Promise<{ username: string; listId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { listId } = await params;
  const parsed = parseCatalogSegment(listId);
  return parsed ? buildShareMetadata("list", parsed.id, await getLocale(), { withTitle: true }) : {};
}

// Detalle en modo lectura de una lista ajena visible. Mismo cuerpo de tres
// modos que el detalle propio, sin controles de gestión. Cierra los enlaces
// que Descubrir, Guardadas, el feed, los perfiles e Inicio ya apuntaban acá.
async function UserListDetailPage({ params }: PageProps) {
  const { username, listId: segment } = await params;
  const t = await getTranslations("lists");
  const parsed = parseCatalogSegment(segment);
  if (!parsed) notFound();
  const listId = parsed.id;

  const session = await resolveSession();
  const viewerId = session?.user.id ?? null;

  let profile;
  try {
    profile = await getProfileByUsername(username, viewerId);
  } catch (error) {
    rethrowUnexpected(error);
    await redirectIfRenamed(username, `/lists/${segment}`);
    notFound();
  }

  // El dueño gestiona su lista en /me/lists/[listId], no en la vista de lectura.
  const locale = await getLocale();
  if (profile.relation === "self") {
    redirect(`/${locale}/me/lists/${listId}`);
  }

  let list;
  try {
    list = await getUserListDetail(username, listId, viewerId);
  } catch (error) {
    rethrowUnexpected(error);
    notFound();
  }

  // Una colección generada por plantilla vive bajo Explorar, con el título y el slug del idioma activo: esta ruta
  // de usuario solo conserva los enlaces antiguos (openspec: localize-collection-titles).
  const generated = (await generatedRefsFor([list.id])).get(list.id);
  if (generated) {
    const title = collectionTitle(generated.templateKey, generated.periodKey, locale, list.title);
    permanentRedirect(`/${locale}${collectionHref(title, list.id)}`);
  }

  resolveCatalogRoute({
    locale,
    kind: "list",
    owner: profile.username,
    segment,
    canonical: listSegment(list.title, list.id),
  });

  const savedState = viewerId
    ? (await savedStateFor(viewerId, [listId])).get(listId)
    : undefined;
  // Conteo agregado de guardados: dato público para listas `public`.
  const saveCount =
    list.audience === "public"
      ? ((await saveCountsFor([listId])).get(listId) ?? 0)
      : undefined;
  // Progreso propio del visitante, solo si tiene tracking activo sobre esta
  // lista de álbumes (openspec: add-camino).
  const trackingProgress =
    viewerId && savedState?.tracking && list.entityType === "release-group"
      ? ((await countsByListId(viewerId, [listId])).get(listId) ?? { selected: 0, listened: 0 })
      : null;

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 px-4 py-12">
      <div className="flex w-full max-w-3xl flex-col gap-6">
        <ShareAction kind="list" refId={list.id} wrapperClassName="flex justify-end" />
        <ListDetailHeader
          list={list}
          canManage={false}
          owner={{ username: profile.username, displayName: profile.displayName }}
          saved={savedState?.saved ?? false}
          following={savedState?.following ?? false}
          canSave={Boolean(viewerId)}
          saveCount={saveCount}
          tracking={savedState?.tracking ?? false}
          trackingProgress={
            trackingProgress
              ? { selectedCount: trackingProgress.selected, listenedCount: trackingProgress.listened }
              : null
          }
        />

        {list.items.length === 0 ? (
          <EmptyState title={t("noItems")} description={t("readEmptyItems")} />
        ) : (
          <ListItemsView items={list.items} entityType={list.entityType} viewerAuthenticated={Boolean(viewerId)} />
        )}
      </div>
    </main>
  );
}

export default withClientMessages("users/[username]/lists/[listId]/page", UserListDetailPage);
