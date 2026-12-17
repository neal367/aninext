import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";

import { LocalTime } from "@/components/ui/local-time";

describe("LocalTime", () => {
  test("server-renders a deterministic wall-clock when the offset is known", () => {
    const html = renderToString(<LocalTime timestamp={0} offsetMinutes={420} />);
    expect(html).toContain("07:00");
    expect(html).toContain("1970-01-01T00:00:00.000Z");
    expect(html).not.toContain("--:--");
  });

  test("formats date-time in the supplied offset", () => {
    const html = renderToString(
      <LocalTime timestamp={0} format="date-time" offsetMinutes={-300} />,
    );
    expect(html).toContain("Dec 31");
    expect(html).toContain("19:00");
    expect(html).not.toContain("--:--");
  });

  test("falls back to a browser-only placeholder only when the timezone is unknown", () => {
    const html = renderToString(<LocalTime timestamp={0} />);
    expect(html).toContain("--:--");
    expect(renderToString(<LocalTime timestamp={0} format="date-time" />)).toContain(
      "-- ---, --:--",
    );
  });
});
