import { describe, expect, test } from "bun:test";

import { firstParamValue, parsePageParam, parsePositiveIntParam } from "@/lib/page-params";

describe("parsePageParam", () => {
  test("defaults to page 1 for absent or malformed values", () => {
    expect(parsePageParam(undefined)).toBe(1);
    expect(parsePageParam("")).toBe(1);
    expect(parsePageParam("abc")).toBe(1);
    expect(parsePageParam("0")).toBe(1);
    expect(parsePageParam("-3")).toBe(1);
    expect(parsePageParam("2.5")).toBe(1);
  });

  test("parses and clamps to the configured max", () => {
    expect(parsePageParam("7")).toBe(7);
    expect(parsePageParam("250")).toBe(100);
    expect(parsePageParam("250", 500)).toBe(250);
    expect(parsePageParam("9999", 20)).toBe(20);
  });

  test("repeated params use the first value", () => {
    expect(parsePageParam(["3", "9"])).toBe(3);
    expect(firstParamValue(["a", "b"])).toBe("a");
    expect(firstParamValue([])).toBeUndefined();
  });
});

describe("parsePositiveIntParam", () => {
  test("accepts positive integers only", () => {
    expect(parsePositiveIntParam("42")).toBe(42);
    expect(parsePositiveIntParam(["7", "9"])).toBe(7);
    expect(parsePositiveIntParam("0")).toBeNull();
    expect(parsePositiveIntParam("-1")).toBeNull();
    expect(parsePositiveIntParam("x")).toBeNull();
    expect(parsePositiveIntParam(undefined)).toBeNull();
  });
});
