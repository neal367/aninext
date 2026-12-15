import { afterEach, beforeAll, describe, expect, test } from "bun:test";

import { ErrorBoundary, InlineErrorBoundary } from "@/components/ui/error-boundary";
import { CollectionNav } from "@/features/anime/components/browse/collection-nav";
import { AnimeCharacters } from "@/features/anime/components/detail/anime-characters";
import { StaffCredits } from "@/features/anime/components/people/staff-credits";
import { AniListError } from "@/lib/anilist-errors";

import { installDom } from "./dom";

import type { CharacterEdge, StaffVoiceEdge } from "@/features/anime/types/anime";

let rtl: typeof import("@testing-library/react/pure");

beforeAll(async () => {
  installDom();
  rtl = await import("@testing-library/react/pure");
});

afterEach(() => {
  rtl.cleanup();
});

describe("CollectionNav", () => {
  test("marks the active collection passed by the server, without reading pathname", () => {
    const { getByRole, rerender } = rtl.render(<CollectionNav activeCollection="popular" />);
    expect(getByRole("navigation", { name: "Anime collections" })).toBeTruthy();
    expect(getByRole("link", { name: "Season" }).getAttribute("aria-current")).toBe("page");
    expect(getByRole("link", { name: "Trending" }).getAttribute("aria-current")).toBeNull();

    rerender(<CollectionNav activeCollection="top100" />);
    expect(getByRole("link", { name: "Top 100" }).getAttribute("aria-current")).toBe("page");
    expect(getByRole("link", { name: "Season" }).getAttribute("aria-current")).toBeNull();
  });

  test("switches labels for manga collections", () => {
    const { getByRole } = rtl.render(<CollectionNav activeCollection="newest" mediaType="MANGA" />);
    expect(getByRole("navigation", { name: "Manga collections" })).toBeTruthy();
    expect(getByRole("link", { name: "Newest" }).getAttribute("aria-current")).toBe("page");
  });
});

describe("AnimeCharacters", () => {
  const edges: CharacterEdge[] = Array.from({ length: 12 }, (_, index) => ({
    role: "MAIN",
    voiceActorsByLanguage: {},
    node: {
      id: index + 1,
      name: { full: `Character ${index + 1}` },
      image: { medium: "" },
    },
  }));

  test("collapses long detail lists behind Show all", () => {
    const { container, getByRole } = rtl.render(<AnimeCharacters edges={edges} />);
    expect(container.querySelectorAll("article")).toHaveLength(8);
    expect(getByRole("button", { name: /Show all 12 characters/ })).toBeTruthy();
  });

  test("shows every row on the dedicated cast page", () => {
    const { container, queryByRole } = rtl.render(
      <AnimeCharacters edges={edges} defaultExpanded />,
    );
    expect(container.querySelectorAll("article")).toHaveLength(12);
    expect(queryByRole("button", { name: /Show all/ })).toBeNull();
  });
});

describe("StaffCredits", () => {
  test("renders duplicate media voice edges without duplicate React keys", () => {
    const originalError = console.error;
    const errors: string[] = [];
    console.error = (...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
    };
    try {
      const base: StaffVoiceEdge = {
        characters: [{ id: 1, name: { full: "Monkey D. Luffy" } }],
        node: {
          id: 21234,
          title: { english: "One Piece" },
          coverImage: {},
        },
      };
      const second: StaffVoiceEdge = {
        characters: [{ id: 2, name: { full: "Nami" } }],
        node: base.node,
      };
      const { container } = rtl.render(<StaffCredits voice={[base, second]} production={[]} />);

      expect(container.querySelectorAll("a.row-title")).toHaveLength(2);
      expect(errors.filter((message) => message.includes("same key"))).toEqual([]);
    } finally {
      console.error = originalError;
    }
  });
});

function Thrower({ error }: { error: Error }): never {
  throw error;
}

describe("ErrorBoundary", () => {
  test("classifies AniList errors structurally and shows a retry countdown", async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      const error = new AniListError("rate limited", "rate_limited", 5, 429);
      const { findByText } = rtl.render(
        <ErrorBoundary title="Fallback title">
          <Thrower error={error} />
        </ErrorBoundary>,
      );

      expect(await findByText("Rate limited")).toBeTruthy();
      expect(await findByText("Retrying in 5s")).toBeTruthy();
    } finally {
      console.error = originalError;
    }
  });

  test("shows generic errors with a retry action instead of hiding the message", async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      const { findByText, getByRole } = rtl.render(
        <ErrorBoundary title="Section unavailable">
          <Thrower error={new Error("boom")} />
        </ErrorBoundary>,
      );

      expect(await findByText("Section unavailable")).toBeTruthy();
      expect(await findByText("boom")).toBeTruthy();
      expect(getByRole("button", { name: "Try again" })).toBeTruthy();
    } finally {
      console.error = originalError;
    }
  });

  test("InlineErrorBoundary renders compact copy and retry", async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      const { findByText, getByRole } = rtl.render(
        <InlineErrorBoundary title="Filters unavailable">
          <Thrower error={new Error("boom")} />
        </InlineErrorBoundary>,
      );

      expect(await findByText("Filters unavailable")).toBeTruthy();
      expect(getByRole("button", { name: "Retry" })).toBeTruthy();
    } finally {
      console.error = originalError;
    }
  });
});
