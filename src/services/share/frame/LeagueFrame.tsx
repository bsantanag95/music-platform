import { BRAND_COLORS } from "@/lib/share/brand-tokens";
import { SHARE_FONT_FAMILIES } from "../fonts";
import { clip } from "./LaminaFrame";
import { TopShell, type TopShellProps } from "./TopFrame";

// Tabla de una liga (openspec: add-tournaments-phase5, T11): una Lámina tipográfica, sin carátulas ni fotos. La jornada o el estado
// arriba y la tabla de Primera con su puesto y sus puntos; las plazas de descenso, en gris.

const data = SHARE_FONT_FAMILIES.data;

/** Filas que entran en cada lienzo. */
const ROWS_BY_CANVAS: Record<TopShellProps["canvas"], number> = { post: 8, square: 6, story: 10, link: 4 };

export interface LeagueTableRow {
  rank: number;
  name: string;
  points: number;
  relegated: boolean;
}

interface LeagueChartProps extends Omit<TopShellProps, "children"> {
  status: string;
  division: string;
  pointsLabel: string;
  rows: LeagueTableRow[];
}

export function LeagueChart({ status, division, pointsLabel, rows, ...shell }: LeagueChartProps) {
  const link = shell.canvas === "link";
  const shown = rows.slice(0, ROWS_BY_CANVAS[shell.canvas]);
  const size = link ? 26 : 34;
  return (
    <TopShell {...shell}>
      <div style={{ display: "flex", flexDirection: "column", gap: link ? 10 : 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: data, fontSize: link ? 20 : 26, color: BRAND_COLORS.paperMuted, textTransform: "uppercase" }}>
          <div style={{ display: "flex" }}>{division}</div>
          <div style={{ display: "flex" }}>{status}</div>
        </div>
        {shown.map((row) => (
          <div
            key={row.rank}
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 18,
              borderTop: `2px solid ${BRAND_COLORS.inkBorder}`,
              paddingTop: link ? 6 : 10,
              color: row.relegated ? BRAND_COLORS.paperMuted : row.rank === 1 ? BRAND_COLORS.amber : BRAND_COLORS.paper,
            }}
          >
            <div style={{ display: "flex", width: link ? 40 : 56, fontFamily: data, fontSize: size }}>{row.rank}</div>
            <div style={{ display: "flex", flexGrow: 1, fontSize: size, fontWeight: row.rank === 1 ? 700 : 400 }}>{clip(row.name, link ? 30 : 34)}</div>
            <div style={{ display: "flex", fontFamily: data, fontSize: size }}>
              {row.points} {pointsLabel}
            </div>
          </div>
        ))}
      </div>
    </TopShell>
  );
}
