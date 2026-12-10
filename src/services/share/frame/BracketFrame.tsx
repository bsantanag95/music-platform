import { BRAND_COLORS } from "@/lib/share/brand-tokens";
import { SHARE_FONT_FAMILIES } from "../fonts";
import { clip } from "./LaminaFrame";
import { TopShell, type TopShellProps } from "./TopFrame";

// Cuadro (openspec: add-tournaments-phase1 tramo B, dirección D de mockups/torneos-2026-12): una Lámina tipográfica, sin carátulas ni
// fotos (T11). El campeón arriba en ámbar (o «en juego») y las rondas desde la final hacia atrás, con quién llegó a cada una; un cruce
// sin ganador todavía se dibuja como «?».

const data = SHARE_FONT_FAMILIES.data;

/** Rondas que entran en cada lienzo, desde la final. */
const STAGES_BY_CANVAS: Record<TopShellProps["canvas"], number> = { post: 4, square: 3, story: 5, link: 2 };

export interface BracketStage {
  label: string;
  names: Array<string | null>;
}

interface BracketChartProps extends Omit<TopShellProps, "children"> {
  champion: string | null;
  championLabel: string;
  inPlayLabel: string;
  stages: BracketStage[];
}

export function BracketChart({ champion, championLabel, inPlayLabel, stages, ...shell }: BracketChartProps) {
  const link = shell.canvas === "link";
  const shown = stages.slice(0, STAGES_BY_CANVAS[shell.canvas]);
  return (
    <TopShell {...shell}>
      <div style={{ display: "flex", flexDirection: "column", gap: link ? 14 : 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ display: "flex", fontFamily: data, fontSize: link ? 22 : 28, color: BRAND_COLORS.paperMuted, textTransform: "uppercase" }}>
            {champion ? championLabel : inPlayLabel}
          </div>
          <div style={{ display: "flex", fontSize: link ? 52 : 76, fontWeight: 700, lineHeight: 1.05, color: champion ? BRAND_COLORS.amber : BRAND_COLORS.paperMuted }}>
            {champion ? clip(champion, 40) : "?"}
          </div>
        </div>
        {shown.map((stage) => (
          <div key={stage.label} style={{ display: "flex", flexDirection: "column", gap: 6, borderTop: `2px solid ${BRAND_COLORS.inkBorder}`, paddingTop: link ? 8 : 14 }}>
            <div style={{ display: "flex", fontFamily: data, fontSize: link ? 18 : 24, color: BRAND_COLORS.paperMuted }}>{stage.label}</div>
            <div style={{ display: "flex", flexWrap: "wrap", fontSize: stage.names.length > 8 ? 26 : link ? 26 : 34, lineHeight: 1.25 }}>
              {clip(stage.names.map((name) => name ?? "?").join(stage.names.length === 2 ? "  vs  " : "  ·  "), link ? 110 : 420)}
            </div>
          </div>
        ))}
      </div>
    </TopShell>
  );
}
