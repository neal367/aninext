import { afterEach, beforeAll, describe, expect, jest, test } from "bun:test";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ErrorBoundary, InlineErrorBoundary } from "@/components/ui/error-boundary";
import { LocalTime } from "@/components/ui/local-time";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { AdultContentFilter } from "@/features/anime/components/browse/adult-content-filter";
import { CollectionNav } from "@/features/anime/components/browse/collection-nav";
import { AnimeCharacters } from "@/features/anime/components/detail/anime-characters";
import { AnimeRecommendations } from "@/features/anime/components/detail/anime-recommendations";
import { AnimeStaff } from "@/features/anime/components/detail/anime-staff";
import { HeroCarousel } from "@/features/anime/components/home/hero-carousel";
import { StaffCredits } from "@/features/anime/components/people/staff-credits";
import { MediaCard } from "@/features/anime/components/shared/media-card";
import { PosterHero } from "@/features/anime/components/shared/poster-hero";
import { AniListError } from "@/lib/anilist-errors";

import { installDom } from "./dom";

import type { CharacterEdge, Media, StaffEdge, StaffVoiceEdge } from "@/features/anime/types/anime";

let rtl: typeof import("@testing-library/react/pure");

beforeAll(async () => {
  installDom();
  rtl = await import("@testing-library/react/pure");
});

afterEach(() => {
  rtl.cleanup();
});

describe("LocalTime", () => {
  test("resolves an unknown timezone from the browser without a Suspense fallback", () => {
    const { container } = rtl.render(<LocalTime timestamp={0} />);
    expect(container.textContent).toMatch(/^\d{2}:\d{2}$/);
    expect(container.textContent).not.toBe("--:--");
  });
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

  test("switches voice actor language while keeping the cast list mounted", async () => {
    const edge: CharacterEdge = {
      role: "MAIN",
      node: { id: 40, name: { full: "Monkey D. Luffy" }, image: { medium: "" } },
      voiceActorsByLanguage: {
        JAPANESE: [{ id: 1, name: { full: "Mayumi Tanaka" }, image: { medium: "" } }],
        ENGLISH: [{ id: 2, name: { full: "Colleen Clinkenbeard" }, image: { medium: "" } }],
      },
    };
    const { getByRole, findByText } = rtl.render(
      <AnimeCharacters edges={[edge]} defaultExpanded />,
    );
    expect(await findByText("Mayumi Tanaka")).toBeTruthy();

    await rtl.act(async () => {
      rtl.fireEvent.click(getByRole("button", { name: "English" }));
    });
    expect(await findByText("Colleen Clinkenbeard")).toBeTruthy();
  });

  test("does not leave duplicate staff morph names after a language switch", async () => {
    const originalError = console.error;
    const errors: string[] = [];
    console.error = (...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
    };
    try {
      const edge: CharacterEdge = {
        role: "MAIN",
        node: { id: 40, name: { full: "Monkey D. Luffy" }, image: { medium: "" } },
        voiceActorsByLanguage: {
          JAPANESE: [{ id: 1, name: { full: "Mayumi Tanaka" }, image: { medium: "" } }],
          ENGLISH: [{ id: 2, name: { full: "Colleen Clinkenbeard" }, image: { medium: "" } }],
        },
      };
      const first = rtl.render(<AnimeCharacters edges={[edge]} defaultExpanded />);
      expect(await first.findByText("Mayumi Tanaka")).toBeTruthy();
      await rtl.act(async () => {
        rtl.fireEvent.click(first.getByRole("button", { name: "English" }));
      });
      expect(await first.findByText("Colleen Clinkenbeard")).toBeTruthy();
      first.unmount();

      const second = rtl.render(<AnimeCharacters edges={[edge]} defaultExpanded />);
      expect(await second.findByText("Mayumi Tanaka")).toBeTruthy();
      expect(
        errors.filter(
          (message) => message.includes("ViewTransition") || message.includes("same name"),
        ),
      ).toEqual([]);
    } finally {
      console.error = originalError;
    }
  });

  test("uses the large portrait tier for the 64px cast frame and medium for the 48px voice actor", () => {
    const edge: CharacterEdge = {
      role: "MAIN",
      node: {
        id: 40,
        name: { full: "Monkey D. Luffy" },
        image: {
          medium: "https://s4.anilist.co/file/anilistcdn/character/medium/40.jpg",
          large: "https://s4.anilist.co/file/anilistcdn/character/large/40.jpg",
        },
      },
      voiceActorsByLanguage: {
        JAPANESE: [
          {
            id: 1,
            name: { full: "Mayumi Tanaka" },
            image: {
              medium: "https://s4.anilist.co/file/anilistcdn/staff/medium/1.jpg",
              large: "https://s4.anilist.co/file/anilistcdn/staff/large/1.jpg",
            },
          },
        ],
      },
    };
    const { container } = rtl.render(<AnimeCharacters edges={[edge]} defaultExpanded />);
    const sources = Array.from(container.querySelectorAll("img")).map((image) =>
      decodeURIComponent(image.getAttribute("src") ?? ""),
    );

    expect(sources.some((src) => src.includes("/character/large/40.jpg"))).toBe(true);
    expect(sources.some((src) => src.includes("/staff/medium/1.jpg"))).toBe(true);
    expect(sources.some((src) => src.includes("/staff/large/1.jpg"))).toBe(false);
  });
});

describe("AnimeStaff", () => {
  test("does not claim a staff morph name already used by a voice actor portrait", () => {
    const originalError = console.error;
    const errors: string[] = [];
    console.error = (...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
    };
    try {
      const person = {
        id: 50,
        name: { full: "Shared Person" },
        image: { medium: "https://s4.anilist.co/file/anilistcdn/staff/medium/50.jpg" },
      };
      const characters: CharacterEdge[] = [
        {
          role: "MAIN",
          node: { id: 1, name: { full: "Hero" }, image: { medium: "" } },
          voiceActorsByLanguage: { JAPANESE: [person] },
        },
      ];
      const staff: StaffEdge[] = [{ role: "Director", node: person }];
      const { getAllByRole } = rtl.render(
        <>
          <AnimeCharacters edges={characters} defaultExpanded />
          <AnimeStaff edges={staff} reservedMorphIds={[person.id]} />
        </>,
      );

      expect(getAllByRole("link", { name: "Shared Person" })).toHaveLength(2);
      expect(errors.filter((message) => message.includes("same name"))).toEqual([]);
    } finally {
      console.error = originalError;
    }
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

  test("deduplicates character morph names across duplicate voice edges", () => {
    const originalError = console.error;
    const errors: string[] = [];
    console.error = (...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
    };
    try {
      const character = { id: 40, name: { full: "Monkey D. Luffy" } };
      const edge = (mediaId: number): StaffVoiceEdge => ({
        characters: [character],
        node: { id: mediaId, title: { english: `Voice work ${mediaId}` }, coverImage: {} },
      });
      const { container } = rtl.render(<StaffCredits voice={[edge(1), edge(2)]} production={[]} />);

      expect(container.querySelectorAll('a[href*="/character/40"]')).toHaveLength(2);
      expect(errors.filter((message) => message.includes("same name"))).toEqual([]);
    } finally {
      console.error = originalError;
    }
  });

  test("keeps 32px character chips on the medium image tier", () => {
    const base: StaffVoiceEdge = {
      characters: [
        {
          id: 1,
          name: { full: "Monkey D. Luffy" },
          image: {
            medium: "https://s4.anilist.co/file/anilistcdn/character/medium/40.jpg",
            large: "https://s4.anilist.co/file/anilistcdn/character/large/40.jpg",
          },
        },
      ],
      node: { id: 21234, title: { english: "One Piece" }, coverImage: {} },
    };
    const { container } = rtl.render(<StaffCredits voice={[base]} production={[]} />);
    const sources = Array.from(container.querySelectorAll("img")).map((image) =>
      decodeURIComponent(image.getAttribute("src") ?? ""),
    );

    expect(sources.some((src) => src.includes("/character/medium/40.jpg"))).toBe(true);
    expect(sources.some((src) => src.includes("/character/large/40.jpg"))).toBe(false);
  });

  test("falls back to production when updated credits no longer have voice roles", () => {
    const voice: StaffVoiceEdge = {
      characters: [{ id: 1, name: { full: "Luffy" } }],
      node: { id: 1, title: { english: "Voice work" }, coverImage: {} },
    };
    const production = {
      staffRole: "Director",
      node: { id: 2, title: { english: "Direction credit" }, coverImage: {} },
    };
    const { container, getByRole, rerender } = rtl.render(
      <StaffCredits voice={[voice]} production={[production]} />,
    );

    rerender(<StaffCredits voice={[]} production={[production]} />);
    expect(container.textContent).toContain("Direction credit");
    expect(getByRole("button", { name: /Production/ }).getAttribute("aria-pressed")).toBe("true");
  });

  test("switches between voice and production credits", async () => {
    const voice: StaffVoiceEdge = {
      characters: [{ id: 1, name: { full: "Luffy" } }],
      node: { id: 1, title: { english: "Voice work" }, coverImage: {} },
    };
    const production = {
      staffRole: "Director",
      node: { id: 2, title: { english: "Direction credit" }, coverImage: {} },
    };
    const { getByRole, findAllByText } = rtl.render(
      <StaffCredits voice={[voice]} production={[production]} />,
    );
    expect((await findAllByText("Voice work")).length).toBeGreaterThan(0);

    await rtl.act(async () => {
      rtl.fireEvent.click(getByRole("button", { name: /Production/ }));
    });
    expect((await findAllByText("Direction credit")).length).toBeGreaterThan(0);
    expect(getByRole("button", { name: /Production/ }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("AnimeRecommendations", () => {
  const media: Media = {
    id: 22,
    title: { english: "Hunter x Hunter (2011)" },
    coverImage: {
      medium: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/22.jpg",
      large: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/22.jpg",
    },
    genres: [],
    format: "TV",
    seasonYear: 2011,
  };

  test("shows the empty state when every recommendation points to a removed title", () => {
    const { getByText, queryByRole } = rtl.render(
      <AnimeRecommendations nodes={[{ mediaRecommendation: null, rating: 12 }]} />,
    );
    expect(getByText("No recommendations yet")).toBeTruthy();
    expect(queryByRole("region", { name: "Recommended titles" })).toBeNull();
  });

  test("deduplicates recommendations and labels votes and author clearly", () => {
    const originalMatchMedia = window.matchMedia;
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;
    const originalWindowRaf = window.requestAnimationFrame;
    const originalWindowCancelRaf = window.cancelAnimationFrame;
    const raf = () => 1;
    window.matchMedia = () => ({
      matches: false,
      media: "",
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    });
    globalThis.requestAnimationFrame = raf;
    globalThis.cancelAnimationFrame = () => {};
    window.requestAnimationFrame = raf;
    window.cancelAnimationFrame = () => {};
    try {
      const { container, getByTitle } = rtl.render(
        <AnimeRecommendations
          nodes={[
            { mediaRecommendation: media, rating: 2219, user: { id: 1, name: "Kaizo" } },
            { mediaRecommendation: media, rating: 10, user: { id: 2, name: "Other" } },
            { mediaRecommendation: null, rating: 4 },
          ]}
        />,
      );
      expect(getByTitle("2,219 recommendation votes")).toBeTruthy();
      expect(getByTitle("Recommended by Kaizo")).toBeTruthy();
      expect(container.querySelectorAll("article, [data-slot='card-preview']")).toHaveLength(0);
      expect(container.textContent).toContain("recommendation votes");
      expect(container.textContent).not.toContain("recommend ·");
      expect(container.textContent?.match(/Hunter x Hunter/g)?.length).toBe(1);
    } finally {
      window.matchMedia = originalMatchMedia;
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      window.requestAnimationFrame = originalWindowRaf;
      window.cancelAnimationFrame = originalWindowCancelRaf;
    }
  });
});

describe("card image preload hints", () => {
  const media: Media = {
    id: 21,
    title: { english: "One Piece" },
    coverImage: {
      medium: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/21.jpg",
      large: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/21.jpg",
      extraLarge: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/extraLarge/21.jpg",
    },
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/21.jpg",
    genres: [],
  };

  test("MediaCard hovers the morph cover and presses the banner separately", () => {
    const { container } = rtl.render(<MediaCard media={media} />);
    const link = container.querySelector("a");

    expect(link?.getAttribute("data-preload-images")).toBe(media.coverImage.extraLarge);
    expect(link?.getAttribute("data-preload-images-on-press")).toBe(media.bannerImage);
  });

  test("PosterHero exposes the same separate hover and press hints", () => {
    const { container } = rtl.render(
      <PosterHero media={media} sizes="100vw" titleClassName="text-2xl" />,
    );
    const link = container.querySelector("a");

    expect(link?.getAttribute("data-preload-images")).toBe(media.coverImage.extraLarge);
    expect(link?.getAttribute("data-preload-images-on-press")).toBe(media.bannerImage);
  });

  test("HeroCarousel Play resumes autoplay while focus stays on the control", async () => {
    jest.useFakeTimers();
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = () =>
      ({
        matches: false,
        media: "",
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList;
    try {
      const second: Media = { ...media, id: 22, title: { english: "Second title" } };
      const { getByRole } = rtl.render(<HeroCarousel items={[media, second]} />);
      const pause = getByRole("button", { name: "Pause slideshow" });
      rtl.act(() => {
        rtl.fireEvent.focus(pause);
      });
      rtl.act(() => {
        rtl.fireEvent.click(pause);
      });
      rtl.act(() => {
        rtl.fireEvent.click(getByRole("button", { name: "Play slideshow" }));
      });
      rtl.act(() => {
        jest.advanceTimersByTime(9_000);
      });
      expect(getByRole("button", { name: "Go to slide 2" }).getAttribute("aria-current")).toBe(
        "true",
      );
    } finally {
      window.matchMedia = originalMatchMedia;
      jest.useRealTimers();
    }
  });

  test("HeroCarousel supports Home/End navigation and announces the active slide when paused", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = () =>
      ({
        matches: false,
        media: "",
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList;
    try {
      const second: Media = { ...media, id: 22, title: { english: "Second title" } };
      const third: Media = { ...media, id: 23, title: { english: "Third title" } };
      const { getByRole } = rtl.render(<HeroCarousel items={[media, second, third]} />);
      const carousel = getByRole("region", { name: "Featured anime" });
      const status = getByRole("status");
      expect(status.textContent).toContain("Slide 1 of 3: One Piece");
      expect(status.getAttribute("aria-live")).toBe("off");

      rtl.fireEvent.focus(carousel);
      expect(status.getAttribute("aria-live")).toBe("polite");

      rtl.fireEvent.keyDown(carousel, { key: "End" });
      expect(getByRole("button", { name: "Go to slide 3" }).getAttribute("aria-current")).toBe(
        "true",
      );
      expect(status.textContent).toContain("Slide 3 of 3: Third title");

      rtl.fireEvent.keyDown(carousel, { key: "Home" });
      expect(getByRole("button", { name: "Go to slide 1" }).getAttribute("aria-current")).toBe(
        "true",
      );
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  test("HeroCarousel transitions without combining preload and lazy loading", () => {
    const second: Media = { ...media, id: 22, title: { english: "Second title" } };
    const matchMedia = () =>
      ({
        matches: false,
        media: "",
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList;
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = matchMedia;
    try {
      const { getByRole } = rtl.render(<HeroCarousel items={[media, second]} />);
      rtl.act(() => {
        rtl.fireEvent.click(getByRole("button", { name: "Go to slide 2" }));
      });
      expect(getByRole("button", { name: "Go to slide 2" }).getAttribute("aria-current")).toBe(
        "true",
      );
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});

describe("Accessible filter controls", () => {
  test("labels the adult-content switch with its visible text", () => {
    const { getByRole } = rtl.render(
      <AdultContentFilter enabled={false} open onOpenChange={() => {}} onChange={() => {}} />,
    );
    expect(getByRole("switch", { name: "Include mature titles" })).toBeTruthy();
  });

  test("connects the alert dialog to its title and description", () => {
    const { getByRole, container } = rtl.render(
      <AlertDialog open={false} onOpenChange={() => {}}>
        <AlertDialogContent>
          <AlertDialogTitle>Age confirmation</AlertDialogTitle>
          <AlertDialogDescription>Confirm you are 18 or older.</AlertDialogDescription>
        </AlertDialogContent>
      </AlertDialog>,
    );
    const dialog = getByRole("dialog", { hidden: true });
    const titleId = dialog.getAttribute("aria-labelledby");
    const descriptionId = dialog.getAttribute("aria-describedby");
    expect(titleId).toBeTruthy();
    expect(descriptionId).toBeTruthy();
    expect(container.querySelector(`[id="${titleId}"]`)?.textContent).toBe("Age confirmation");
    expect(container.querySelector(`[id="${descriptionId}"]`)?.textContent).toContain(
      "18 or older",
    );
  });

  test("forwards trigger props to a rendered Sheet trigger element", () => {
    const { getByRole } = rtl.render(
      <Sheet open={false} onOpenChange={() => {}}>
        <SheetTrigger render={<Button />} aria-label="Open filters">
          Filters
        </SheetTrigger>
      </Sheet>,
    );
    const trigger = getByRole("button", { name: "Open filters" });
    expect(trigger.textContent).toContain("Filters");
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
