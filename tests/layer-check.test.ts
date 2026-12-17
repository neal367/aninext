import { describe, expect, test } from "bun:test";

import {
  checkFileImports,
  extractImportSpecifiers,
  importedLayer,
  layerOf,
  resolveInternalPath,
} from "@/lib/layer-check";

describe("layer resolution", () => {
  test("maps top-level folders onto layers", () => {
    expect(layerOf("app/page.tsx")).toBe("app");
    expect(layerOf("features/anime/queries/home.ts")).toBe("features");
    expect(layerOf("components/ui/button.tsx")).toBe("components");
    expect(layerOf("lib/date.ts")).toBe("lib");
    expect(layerOf("scripts/e2e-smoke.ts")).toBe("other");
    expect(layerOf("tests/dom.ts")).toBe("other");
  });

  test("resolves aliases and relative paths, ignores packages and escapes", () => {
    expect(resolveInternalPath("@/features/anime/anime-queries", "app/page.tsx")).toBe(
      "features/anime/anime-queries",
    );
    expect(resolveInternalPath("../../../lib/date", "features/anime/queries/home.ts")).toBe(
      "lib/date",
    );
    expect(resolveInternalPath("../features/anime/x", "lib/date.ts")).toBe("features/anime/x");
    expect(resolveInternalPath("next/link", "app/page.tsx")).toBeNull();
    expect(resolveInternalPath("../../outside", "lib/date.ts")).toBeNull();
    expect(importedLayer("@/features/anime/anime-queries", "components/x.tsx")).toBe("features");
    expect(importedLayer("./local", "lib/date.ts")).toBe("lib");
  });

  test("extracts static, side-effect, export-from, require and dynamic imports", () => {
    const source = `
      import Link from "next/link";
      import "server-only";
      export { x } from "./other";
      const a = require("../lib/date");
      const b = () => import("@/features/anime/anime-queries");
      const c = () => import(/* webpackChunkName: "x" */ "./lazy");
    `;
    expect(extractImportSpecifiers(source)).toEqual([
      "next/link",
      "./other",
      "server-only",
      "../lib/date",
      "@/features/anime/anime-queries",
      "./lazy",
    ]);
  });
});

describe("checkFileImports", () => {
  test("allows the documented direction", () => {
    expect(
      checkFileImports(
        "app/page.tsx",
        `import { Home } from "@/features/anime/components/home";\nimport { x } from "@/lib/utils";`,
      ),
    ).toEqual([]);
    expect(
      checkFileImports(
        "features/anime/components/x.tsx",
        `import { Button } from "@/components/ui/button";\nimport { date } from "@/lib/date";`,
      ),
    ).toEqual([]);
  });

  test("flags shared UI and lib importing features, including dynamic imports", () => {
    expect(
      checkFileImports(
        "components/ui/x.tsx",
        `import { helper } from "@/features/anime/lib/helper";`,
      ),
    ).toEqual([
      "components/ui/x.tsx: components/ must not import features/ (shared UI must not depend on a feature)",
    ]);
    expect(
      checkFileImports(
        "lib/x.ts",
        `export const load = () => import("../features/anime/lib/helper");`,
      ),
    ).toEqual([
      "lib/x.ts: lib/ must not import features/ (the leaf layer depends on nothing but itself)",
    ]);
  });

  test("enforces the data-layer pyramid against UI imports", () => {
    expect(
      checkFileImports(
        "features/anime/queries/x.ts",
        `import { Card } from "@/components/ui/card";`,
      ),
    ).toEqual([
      "features/anime/queries/x.ts: data layer must not import UI (@/components/ui/card) (pyramid: lib/schemas/types/queries form the base)",
    ]);
  });

  test("ignores files outside the enforced layers", () => {
    expect(
      checkFileImports("tests/example.test.ts", `import x from "@/features/anime/x";`),
    ).toEqual([]);
  });
});
