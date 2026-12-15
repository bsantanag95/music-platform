import { rethrowUnexpected } from "@/lib/api/expected-error";
import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/services/auth/page-auth";
import { getOwnedList } from "@/services/lists/lists";
import { saveCountsFor } from "@/services/lists/saved-lists";
import { ListDetail } from "@/components/lists/ListDetail";
import { ShareAction } from "@/components/share/ShareAction";
import { notFound } from "next/navigation";
import { z } from "zod";
import { withClientMessages } from "@/i18n/client-messages";

async function ListDetailPage({ params }: { params: Promise<{ listId: string }> }) {
  const t = await getTranslations("lists");
  const { listId } = await params;
  if (!z.uuid().safeParse(listId).success) notFound();
  const user = await requirePageUser();
  let list;
  try {
    list = await getOwnedList(listId, user.id);
  } catch (error) {
    rethrowUnexpected(error);
    notFound();
  }

  const saveCount =
    list.audience === "public" ? ((await saveCountsFor([listId])).get(listId) ?? 0) : undefined;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 px-4 py-12">
      <ShareAction kind="list" refId={listId} wrapperClassName="flex justify-end" />
      <ListDetail initial={list} saveCount={saveCount} />
      <span className="sr-only">{t("title")}</span>
    </main>
  );
}

export default withClientMessages("me/lists/[listId]/page", ListDetailPage);
