import { BRAND_COLORS } from "@/lib/share/brand-tokens";
import { SHARE_FONT_FAMILIES } from "../fonts";
import { MAX_COVER_SIDE } from "../images";
import type { ShareWinnerStaysCard } from "../types";
import { clip } from "./LaminaFrame";
import { TopShell, type TopShellProps } from "./TopFrame";

// «El que gana sigue» (openspec: add-winner-stays-format, design D11): quién quedó en pie, en grande, con su foto o su carátula. La carátula
// nunca pasa de 250 px ni se amplía (ADR 0018). La del torneo no lleva imagen.

/** Lado de la foto en cada lienzo; una carátula se queda en su tope. */
export const WINNER_STAYS_PHOTO_SIDE: Record<TopShellProps["canvas"], number> = { post: 420, square: 360, story: 560, link: 260 };

export function WinnerStaysChart({ card, src, ...shell }: Omit<TopShellProps, "children" | "byline"> & { card: ShareWinnerStaysCard; src: string | null }) {
  const link = shell.canvas === "link";
  const { side, name, label, lines } = card;
  const photo = WINNER_STAYS_PHOTO_SIDE[shell.canvas];
  const box = side?.imageKind === "cover" ? Math.min(photo, MAX_COVER_SIDE) : photo;
  const long = Array.from(name ?? "").length > 18;
  return (
    <TopShell {...shell} byline={card.byline}>
      <div style={{ display: "flex", flexDirection: link ? "row" : "column", alignItems: link ? "center" : "flex-start", gap: link ? 40 : 44 }}>
        {!side ? null : src ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagen para el renderizador, no para el navegador
          <img src={src} width={box} height={box} alt="" style={{ objectFit: "cover", borderRadius: 8 }} />
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: box,
              height: box,
              borderRadius: 8,
              backgroundColor: side.color,
              fontSize: Math.round(box * 0.38),
              fontWeight: 700,
            }}
          >
            {side.initials}
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", ...(link ? { flex: 1 } : {}), gap: link ? 10 : 18 }}>
          <div style={{ display: "flex", fontFamily: SHARE_FONT_FAMILIES.data, fontSize: link ? 24 : 32, color: BRAND_COLORS.paperMuted }}>{label}</div>
          <div style={{ display: "flex", fontSize: link ? (long ? 46 : 64) : long ? 76 : 104, fontWeight: 700, lineHeight: 1.05, color: name ? BRAND_COLORS.amber : BRAND_COLORS.paperMuted }}>
            {name ? clip(name, link ? 44 : 60) : "?"}
          </div>
          {lines.map((line, index) => (
            <div key={line} style={{ display: "flex", fontSize: link ? 26 : 38, lineHeight: 1.3, color: index === 0 ? BRAND_COLORS.paper : BRAND_COLORS.paperMuted }}>
              {clip(line, 110)}
            </div>
          ))}
        </div>
      </div>
    </TopShell>
  );
}
