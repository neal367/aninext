"use server";

import { getBrowseVocabulary } from "@/features/anime/anime-queries";
import { allowReadAction } from "@/features/anime/lib/allow-read-action";
import { safeRead } from "@/features/anime/lib/safe-read";

import type { ExternalLinkSourceOption, TagOption } from "@/features/anime/types/anime";

const EMPTY_VOCABULARY = {
  tags: [] as TagOption[],
  providers: [] as ExternalLinkSourceOption[],
};

/**
 * Lazily load the browse filter panel's tag and streaming-provider options.
 *
 * The closed filter panel does not need the vocabulary, so shipping it with
 * the initial collection route paid for hundreds of tag entries on every
 * browse view. The read stays cached server-side via `getBrowseVocabulary`.
 */
export async function loadBrowseVocabularyAction(): Promise<typeof EMPTY_VOCABULARY> {
  if (!(await allowReadAction())) return EMPTY_VOCABULARY;
  try {
    const result = await safeRead(() => getBrowseVocabulary());
    return "data" in result ? result.data : EMPTY_VOCABULARY;
  } catch {
    return EMPTY_VOCABULARY;
  }
}
