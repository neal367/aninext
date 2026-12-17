import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";

import { ShortcutKey } from "@/components/ui/shortcut-key";
import { PLATFORM_LABEL_SCRIPT } from "@/lib/platform-script";

describe("ShortcutKey", () => {
  test("server-renders both platform labels for the pre-paint CSS switch", () => {
    const html = renderToString(<ShortcutKey className="text-foreground/70" />);
    expect(html).toContain("shortcut-mac");
    expect(html).toContain("⌘K");
    expect(html).toContain("shortcut-other");
    expect(html).toContain("Ctrl K");
    expect(html).toContain("text-foreground/70");
  });

  test("platform script marks Mac user agents before paint", () => {
    expect(PLATFORM_LABEL_SCRIPT).toContain('document.documentElement.dataset.platform = "mac"');
    expect(PLATFORM_LABEL_SCRIPT).toContain("Mac|iPhone|iPad|iPod");
  });
});
