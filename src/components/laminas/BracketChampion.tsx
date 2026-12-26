import type { ReactNode, Ref } from "react";
import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { AppImage } from "@/components/ui/AppImage";
import { Link } from "@/i18n/navigation";
import type { BracketDetail, BracketFace as Face } from "@/lib/api/schemas/laminas";
import { isPhotoSide, type DuelEntityType } from "@/lib/duels";
import { bracketRounds } from "@/lib/brackets/seed";
import { championPath } from "@/lib/brackets/view";
import { BracketFace } from "./BracketFace";
import { stageKey } from "./BracketRoundsView";

// El campeón, en grande, con los rivales que venció (openspec: redesign-bracket-play). `BracketChampion` lo saca de un cuadro personal: lo
// muestran la página del dueño, con sus acciones como `children`, y la pública. Un torneo en vivo le pasa a `ChampionView` los suyos, con el
// resultado de cada cruce (redesign-live-page). La carátula va a 250 px como máximo, por licencia.

interface ChampionEntry {
  id: string;
  name: string;
  artistName: string | null;
  bands?: readonly string[];
  face: Face;
  /** Su ficha, si el nombre la enlaza. */
  href?: string;
}

export interface ChampionRival {
  round: number;
  /** Participantes que llegaban a esa ronda. */
  participants: number;
  name: string;
  face: Face;
  /** Con qué resultado le ganó. */
  note?: string;
}

export function BracketChampion({
  bracket,
  headingRef,
  children,
}: {
  bracket: Pick<BracketDetail, "title" | "entityType" | "items" | "picks" | "layout">;
  headingRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}) {
  const byId = new Map(bracket.items.map((item) => [item.id, item]));
  const rounds = bracketRounds(
    bracket.items.map((item) => item.id),
    bracket.picks,
    bracket.layout,
  );
  const champion = byId.get(rounds.at(-1)?.[0]?.winner ?? "");
  if (!champion) return null;
  return (
    <ChampionView
      title={bracket.title}
      entityType={bracket.entityType}
      champion={{ id: champion.id, name: champion.target.title, artistName: champion.target.artistName, bands: champion.bands, face: champion.face }}
      rivals={championPath(rounds).map(({ round, participants, rival }) => {
        const item = byId.get(rival)!;
        return { round, participants, name: item.target.title, face: item.face };
      })}
      headingRef={headingRef}
    >
      {children}
    </ChampionView>
  );
}

export function ChampionView({
  title,
  label,
  entityType,
  champion,
  rivals,
  headingRef,
  children,
}: {
  /** Nombre del cuadro o del torneo. */
  title: string;
  /** Sobre el nombre; sin él, «Campeón de …». */
  label?: string;
  entityType: DuelEntityType;
  champion: ChampionEntry;
  rivals: readonly ChampionRival[];
  headingRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}) {
  const t = useTranslations("laminas.bracket");
  const { face, name, artistName, bands = [] } = champion;
  const initials = <span className="font-display text-8xl font-bold text-white/85">{face.initials}</span>;

  return (
    <section aria-labelledby="bracket-champion" className="grid grid-cols-1 items-center gap-x-12 gap-y-6 md:grid-cols-[5fr_6fr]">
      <div className="flex flex-col gap-2">
        <div
          aria-hidden="true"
          className="relative flex h-72 items-center justify-center overflow-hidden rounded-lg md:h-[min(54vh,28rem)]"
          style={{ backgroundColor: isPhotoSide(entityType, face.imageKind) || !face.imageUrl ? face.color : "var(--color-ink-surface)" }}
        >
          {!isPhotoSide(entityType, face.imageKind) ? (
            <CoverThumb cover={face.imageUrl} label="" className="size-[250px]" fallback={initials} />
          ) : face.imageUrl ? (
            <AppImage src={face.imageUrl} alt="" fill sizes="(min-width: 768px) 45vw, 100vw" className="object-cover object-[center_25%]" />
          ) : (
            initials
          )}
        </div>
        <PhotoCredits sides={[{ id: champion.id, name, imageCredit: face.imageCredit }]} />
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-col gap-2">
          <p className="font-display text-base font-medium text-amber">{label ?? t("championOf", { title })}</p>
          <h2
            id="bracket-champion"
            ref={headingRef}
            tabIndex={headingRef ? -1 : undefined}
            className={`line-clamp-5 text-balance break-words font-display font-bold leading-[1.15] tracking-tight text-paper outline-none ${
              name.length > 40 ? "text-2xl sm:text-3xl" : "text-4xl sm:text-5xl xl:text-6xl"
            }`}
          >
            {champion.href ? (
              <Link href={champion.href} className="hover:text-amber">
                {name}
              </Link>
            ) : (
              name
            )}
          </h2>
          {artistName ? <p className="font-data text-sm text-paper-muted">{artistName}</p> : null}
          {bands.length > 0 ? <p className="font-data text-sm text-paper-muted">{bands.join(" · ")}</p> : null}
        </div>
        {rivals.length > 0 ? (
          <ul aria-label={t("beat")} className="flex flex-wrap gap-x-6 gap-y-3">
            {rivals.map(({ round, participants, name: rival, face: rivalFace, note }) => (
              <li key={round} className="flex min-w-0 items-center gap-2.5">
                <BracketFace face={rivalFace} className="size-11 text-base" />
                <span className="min-w-0">
                  <span className="block truncate font-display text-sm text-paper">{rival}</span>
                  <span className="block font-data text-xs text-paper-muted">
                    {t(`stages.${stageKey(participants)}`)}
                    {note ? ` · ${note}` : null}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {children}
      </div>
    </section>
  );
}
