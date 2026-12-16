import { ImageResponse } from "next/og";

import { BRAND_SIGNAL } from "@/components/brand-mark";
import { SITE_URL } from "@/lib/site";

// Root-level file convention: every route that does not bring its own image
// (home, airing, collections, 404) shares this card. Detail pages override it
// with the title's banner art.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "AniNext — a quiet index of anime and manga worth your evening";

const INK = "#f5f0e8";
const MUTED = "#a3a3a3";
const HAIRLINE = "#262626";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#060606",
        color: INK,
        padding: "72px 80px",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
        <span
          style={{
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: 84,
            letterSpacing: "-0.03em",
            lineHeight: 1,
          }}
        >
          AniNext
        </span>
        <span style={{ width: 12, height: 12, borderRadius: 999, background: BRAND_SIGNAL }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <span style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 52 }}>
          What to watch next.
        </span>
        <span
          style={{
            fontSize: 20,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: MUTED,
          }}
        >
          A quiet index of anime and manga worth your evening
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span style={{ flexGrow: 1, height: 1, background: HAIRLINE }} />
        <span style={{ fontSize: 18, letterSpacing: "0.18em", color: MUTED }}>
          {new URL(SITE_URL).host.toUpperCase()}
        </span>
      </div>
    </div>,
    { ...size },
  );
}
