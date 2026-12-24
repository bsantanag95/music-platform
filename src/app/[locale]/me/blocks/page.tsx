import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/services/auth/page-auth";
import { listBlocks } from "@/services/social/blocking";
import { UserList } from "@/components/social/UserList";
import { withClientMessages } from "@/i18n/client-messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("users");
  return { title: t("blocksTitle") };
}

async function BlocksPage() {
  const t = await getTranslations("users");
  const user = await requirePageUser();
  const { users } = await listBlocks(user.id, 1, 50);

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 px-4 py-12">
      <h1 className="font-display text-2xl text-paper">{t("blocksTitle")}</h1>
      <UserList users={users} variant="blocks" />
    </main>
  );
}

export default withClientMessages("me/blocks/page", BlocksPage);
