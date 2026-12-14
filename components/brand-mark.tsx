/**
 * The AniNext glyph, shared by the metadata icon routes.
 *
 * One vermilion tile with a serif "A" is all the brand is; keeping the art here
 * means the favicon, the Apple touch icon and the PWA icons cannot drift apart.
 * `ImageResponse` (satori) only supports flexbox, so every wrapper declares its
 * display explicitly and no text sits directly inside a block container.
 */
export const BRAND_SIGNAL = "#ff5433";
const BRAND_INK = "#fff8f4";

export function BrandMark({
  size,
  rounded = false,
  padded = false,
}: {
  size: number;
  // iOS masks Apple icons itself, and maskable PWA icons must survive a crop,
  // so both want a full-bleed square instead of the small-radius favicon tile.
  rounded?: boolean;
  padded?: boolean;
}) {
  const fontSize = Math.round(size * (padded ? 0.46 : 0.68));
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND_SIGNAL,
        borderRadius: rounded ? Math.max(2, Math.round(size * 0.09)) : 0,
      }}
    >
      <span
        style={{
          color: BRAND_INK,
          fontSize,
          lineHeight: 1,
          fontFamily: "Georgia, 'Times New Roman', serif",
        }}
      >
        A
      </span>
    </div>
  );
}
