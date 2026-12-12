import { getTranslations } from "next-intl/server";
import { SectionTabs } from "@/components/ui/SectionTabs";

/** Dirección de la pestaña «Tier lists y Tops» de Listas. */
export const RANKINGS_HREF = "/lists/tier-lists";

/** Las dos pestañas de Listas (openspec: split-play-hub-phase1, spec community-tier-lists). */
export async function ListsSectionTabs({ current }: { current: "lists" | "rankings" }) {
  const t = await getTranslations("laminas.community");
  return (
    <SectionTabs
      label={t("tabsLabel")}
      tabs={[
        { href: "/lists", label: t("tabLists"), current: current === "lists" },
        { href: RANKINGS_HREF, label: t("tabRankings"), current: current === "rankings" },
      ]}
    />
  );
}
