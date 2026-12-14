import { describe, expect, test } from "bun:test";

import {
  formatCountry,
  formatFormat,
  formatSource,
  formatStaffLanguage,
  formatStatus,
} from "@/features/anime/lib/labels";

describe("labels", () => {
  test("known values get friendly labels, unknown values pass through", () => {
    expect(formatFormat("TV_SHORT")).toBe("TV Short");
    expect(formatFormat("SOMETHING_NEW")).toBe("SOMETHING_NEW");
    expect(formatSource("LIGHT_NOVEL")).toBe("Light novel");
    expect(formatSource("PICTURE_BOOK")).toBe("Picture book");
    expect(formatCountry("JP")).toBe("Japan");
    expect(formatCountry("BR")).toBe("BR");
    expect(formatStaffLanguage("KOREAN")).toBe("Korean");
    expect(formatStaffLanguage("KLINGON")).toBe("KLINGON");
  });

  test("status wording depends on media type", () => {
    expect(formatStatus("RELEASING", "ANIME")).toBe("Airing");
    expect(formatStatus("RELEASING", "MANGA")).toBe("Publishing");
    expect(formatStatus("FINISHED", "MANGA")).toBe("Finished");
    expect(formatStatus("HIATUS")).toBe("Hiatus");
  });
});
