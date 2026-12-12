import { getTranslations } from "next-intl/server";
import { DuelCard } from "@/components/duels/DuelCard";
import { Link } from "@/i18n/navigation";
import { getDuel } from "@/services/duels/duels";
import { getFeaturedDuelId } from "@/services/play/play";

// Duelo destacado de Inicio sin sesión (openspec: add-tournaments-phase3, spec home-play): el más popular, votable con un toque.
// Sin cuenta, tocar un lado invita a entrar con la intención de votarlo (T5, ADR 0082): el voto se emite al volver con sesión.

export async function FeaturedDuel() {
  const id = await getFeaturedDuelId();
  const duel = id ? await getDuel(id, null) : null;
  if (!duel) return null;
  const t = await getTranslations("duels.play");
  return (
    <section aria-labelledby="home-featured-duel" className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16" data-featured-duel>
      <div className="flex flex-col gap-3">
        <h2 id="home-featured-duel" className="text-balance font-display text-[clamp(1.875rem,2.8vw,2.5rem)] font-bold leading-[1.05] tracking-[-0.025em] text-paper">
          {t("featuredTitle")}
        </h2>
        <p className="max-w-[48ch] font-body text-base text-paper-muted">{t("featuredDescription")}</p>
        <Link href="/tournaments" className="self-start font-data text-sm text-amber underline-offset-4 hover:underline [@media(pointer:coarse)]:min-h-11">
          {t("seeAll")} →
        </Link>
      </div>
      <div className="w-full max-w-[400px] justify-self-center lg:justify-self-end">
        <DuelCard initial={duel} authenticated={false} compact />
      </div>
    </section>
  );
}
