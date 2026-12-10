import { BRAND_COLORS } from "@/lib/share/brand-tokens";
import { SHARE_FONT_FAMILIES } from "../fonts";
import { MAX_COVER_SIDE } from "../images";
import { clip } from "./LaminaFrame";
import { TopShell, type TopShellProps } from "./TopFrame";

// Duelo (openspec: add-tournaments-phase1, dirección D de mockups/torneos-2026-12): dos mitades del color de cada lado, una
// frente a la otra en Enlace y una sobre otra en Historia, con «VS» al centro. La carátula nunca pasa de 250 px ni se amplía
// (ADR 0018, 0049): la mitad la rodea con su color. Sin porcentajes ni votos (ADR 0082).

const data = SHARE_FONT_FAMILIES.data;

export const DUEL_PHOTO_SIDE = { link: 220, story: 420 } as const;

export interface DuelFrameSide {
  title: string;
  subtitle: string | null;
  src: string | null;
  imageKind: "photo" | "cover";
  initials: string;
  color: string;
}

interface DuelChartProps extends Omit<TopShellProps, "children" | "canvas"> {
  canvas: "link" | "story";
  sides: [DuelFrameSide, DuelFrameSide];
}

function SideImage({ side, canvas }: { side: DuelFrameSide; canvas: "link" | "story" }) {
  const box = side.imageKind === "cover" ? Math.min(MAX_COVER_SIDE, canvas === "link" ? 200 : MAX_COVER_SIDE) : DUEL_PHOTO_SIDE[canvas];
  if (side.src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- imagen para el renderizador, no para el navegador
      <img src={side.src} width={box} height={box} alt="" style={{ objectFit: "cover", borderRadius: side.imageKind === "photo" ? box / 2 : 6 }} />
    );
  }
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: box,
        height: box,
        borderRadius: side.imageKind === "photo" ? box / 2 : 6,
        backgroundColor: "rgba(0,0,0,0.25)",
        color: BRAND_COLORS.paper,
        fontSize: Math.round(box * 0.38),
        fontWeight: 700,
      }}
    >
      {side.initials}
    </div>
  );
}

function Half({ side, canvas }: { side: DuelFrameSide; canvas: "link" | "story" }) {
  const story = canvas === "story";
  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: story ? 28 : 16,
        padding: story ? 40 : 20,
        borderRadius: 16,
        backgroundColor: side.color,
        color: BRAND_COLORS.paper,
      }}
    >
      <SideImage side={side} canvas={canvas} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center" }}>
        <div style={{ display: "flex", fontSize: story ? 56 : 36, fontWeight: 700, lineHeight: 1.05 }}>{clip(side.title, story ? 40 : 30)}</div>
        {side.subtitle ? (
          <div style={{ display: "flex", fontFamily: data, fontSize: story ? 30 : 22, opacity: 0.85 }}>{clip(side.subtitle, 40)}</div>
        ) : null}
      </div>
    </div>
  );
}

function Versus({ size }: { size: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: BRAND_COLORS.ink,
        border: `3px solid ${BRAND_COLORS.amber}`,
        color: BRAND_COLORS.amber,
        fontFamily: data,
        fontSize: Math.round(size * 0.34),
        fontWeight: 700,
      }}
    >
      VS
    </div>
  );
}

/** Enlace: lado a lado; Historia: uno sobre otro, como el duelo vertical de la página. */
export function DuelChart({ sides, canvas, ...frame }: DuelChartProps) {
  const story = canvas === "story";
  return (
    <TopShell {...frame} canvas={canvas}>
      <div style={{ display: "flex", flexDirection: story ? "column" : "row", alignItems: "center", gap: 16, height: story ? 1240 : 330 }}>
        <Half side={sides[0]} canvas={canvas} />
        <Versus size={story ? 120 : 84} />
        <Half side={sides[1]} canvas={canvas} />
      </div>
    </TopShell>
  );
}
