import { SHARE_FONT_FAMILIES } from "../fonts";
import type { ShareVersusCard } from "../types";
import { clip } from "./LaminaFrame";
import { TopShell, type TopShellProps } from "./TopFrame";

// «Canción por canción» (openspec: add-versus-albums, D12): los dos discos en campos de su color, con el marcador en grande y las canciones con
// las que ganó el que ganó. Sin carátulas. El campo del ganador es más ancho: el color no es lo único que lo dice.

/** Alto de los campos y tamaño del marcador en cada lienzo. */
const SIZE: Record<TopShellProps["canvas"], { height: number; score: number; name: number; song: number }> = {
  post: { height: 760, score: 220, name: 50, song: 30 },
  square: { height: 560, score: 180, name: 44, song: 28 },
  story: { height: 1080, score: 260, name: 58, song: 36 },
  link: { height: 330, score: 120, name: 34, song: 22 },
};

export function VersusChart({ card, ...shell }: Omit<TopShellProps, "children" | "byline"> & { card: ShareVersusCard }) {
  const size = SIZE[shell.canvas];
  return (
    <TopShell {...shell} byline={card.byline}>
      <div style={{ display: "flex", flexDirection: "column", gap: shell.canvas === "link" ? 14 : 28 }}>
        <div style={{ display: "flex", fontSize: shell.canvas === "link" ? 28 : 40, fontWeight: 700 }}>{clip(card.label, 70)}</div>
        <div style={{ display: "flex", height: size.height, borderRadius: 12, overflow: "hidden" }}>
          {(["a", "b"] as const).map((key) => {
            const side = card[key];
            const won = card.winner === key;
            return (
              <div
                key={key}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  width: won ? "58%" : card.winner ? "42%" : "50%",
                  padding: shell.canvas === "link" ? "20px 26px" : "36px 34px",
                  backgroundColor: side.color,
                  color: side.ink,
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", fontSize: size.name, fontWeight: 700, lineHeight: 1.08 }}>{clip(side.name, 34)}</div>
                  {side.artist ? <div style={{ display: "flex", fontFamily: SHARE_FONT_FAMILIES.data, fontSize: size.song * 0.8 }}>{clip(side.artist, 24)}</div> : null}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {won
                    ? card.songs.map((song) => (
                        <div key={song} style={{ display: "flex", fontSize: size.song, lineHeight: 1.2 }}>
                          {clip(song, 30)}
                        </div>
                      ))
                    : null}
                  {side.score === null ? null : <div style={{ display: "flex", fontSize: size.score, fontWeight: 700, lineHeight: 0.95 }}>{String(side.score)}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </TopShell>
  );
}
