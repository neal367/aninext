import { describe, expect, test } from "bun:test";

import { buildActivityGrid } from "@/features/anime/lib/user-activity";

describe("buildActivityGrid", () => {
  test("returns no columns for empty history", () => {
    expect(buildActivityGrid([])).toEqual([]);
  });

  test("builds a trailing-weeks grid anchored on the last active day", () => {
    // 2026-01-01 and 2026-01-15 as epoch seconds (UTC midnight).
    const grid = buildActivityGrid(
      [
        { date: Date.UTC(2026, 0, 1) / 1000, amount: 3, level: 2 },
        { date: Date.UTC(2026, 0, 15) / 1000, amount: 5, level: 4 },
      ],
      3,
    );
    expect(grid).toHaveLength(3);
    expect(grid[0]).toHaveLength(7);
    const flat = grid.flat();
    expect(flat[0]?.day).toBe("2025-12-26");
    expect(flat.at(-1)?.day).toBe("2026-01-15");
    expect(flat.find((c) => c.day === "2026-01-01")?.amount).toBe(3);
    expect(flat.find((c) => c.day === "2026-01-15")?.level).toBe(4);
    expect(flat.find((c) => c.day === "2026-01-02")?.amount).toBe(0);
  });

  test("duplicate days keep the last point", () => {
    const grid = buildActivityGrid(
      [
        { date: Date.UTC(2026, 0, 1) / 1000, amount: 1, level: 1 },
        { date: Date.UTC(2026, 0, 1) / 1000, amount: 9, level: 8 },
      ],
      1,
    );
    expect(grid.flat().find((c) => c.day === "2026-01-01")?.amount).toBe(9);
  });
});
