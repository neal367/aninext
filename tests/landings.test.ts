import { describe, expect, test } from "bun:test";

import {
  COUNTRY_LANDINGS,
  FORMAT_LANDINGS,
  SOURCE_LANDINGS,
  parseCountryLanding,
  parseDecadeLanding,
  parseFormatLanding,
  parseSourceLanding,
  parseYearLanding,
} from "@/features/anime/lib/landings";

describe("landing param parsing", () => {
  test("countries accept readable lowercase codes", () => {
    expect(parseCountryLanding("jp")?.value).toBe("JP");
    expect(parseCountryLanding("KR")?.label).toBe("South Korea");
    expect(parseCountryLanding("us")).toBeNull();
    expect(parseCountryLanding("")).toBeNull();
    expect(parseCountryLanding(undefined)).toBeNull();
  });

  test("formats cover anime and manga vocabularies", () => {
    expect(parseFormatLanding("tv")?.value).toBe("TV");
    expect(parseFormatLanding("TV_SHORT")?.param).toBe("tv_short");
    expect(parseFormatLanding("manga")?.value).toBe("MANGA");
    expect(parseFormatLanding("one_shot")?.label).toBe("One-shot");
    expect(parseFormatLanding("banana")).toBeNull();
  });

  test("sources cover the full MediaSource enum", () => {
    expect(parseSourceLanding("light_novel")?.value).toBe("LIGHT_NOVEL");
    expect(parseSourceLanding("PICTURE_BOOK")?.label).toBe("Picture book");
    expect(parseSourceLanding("book")).toBeNull();
  });

  test("years and decades validate like browse filters", () => {
    expect(parseYearLanding("1998")).toBe(1998);
    expect(parseYearLanding("98")).toBeNull();
    expect(parseYearLanding("1899")).toBeNull();
    expect(parseYearLanding("abcd")).toBeNull();
    expect(parseDecadeLanding("1990")).toBe(1990);
    expect(parseDecadeLanding("2020")).toBe(2020);
    expect(parseDecadeLanding("1970")).toBeNull();
    expect(parseDecadeLanding("2025")).toBeNull();
  });

  test("vocabularies are complete and unique", () => {
    expect(COUNTRY_LANDINGS).toHaveLength(4);
    expect(FORMAT_LANDINGS).toHaveLength(10);
    expect(SOURCE_LANDINGS).toHaveLength(15);
    for (const defs of [COUNTRY_LANDINGS, FORMAT_LANDINGS, SOURCE_LANDINGS]) {
      expect(new Set(defs.map((d) => d.param)).size).toBe(defs.length);
      for (const def of defs)
        expect(
          parseCountryLanding(def.param) ??
            parseFormatLanding(def.param) ??
            parseSourceLanding(def.param),
        ).not.toBeNull();
    }
  });
});
