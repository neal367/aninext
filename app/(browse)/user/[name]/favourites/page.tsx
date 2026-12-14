import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  UserFavouritesSection,
  UserFavouritesSkeleton,
} from "@/features/anime/components/user/user-favourites";
import { parsePageParam } from "@/lib/page-params";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/user/[name]/favourites">, "params">): Promise<Metadata> {
  const { name } = await params;
  return {
    title: `${name} favourites`,
    description: `Favourite anime, manga, characters, staff, and studios of ${name}.`,
    alternates: { canonical: `/user/${encodeURIComponent(name)}/favourites` },
  };
}

export default function UserFavouritesPage({
  params,
  searchParams,
}: PageProps<"/user/[name]/favourites">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Favourites failed to load">
        <RevealSuspense fallback={<UserFavouritesSkeleton />}>
          {Promise.all([params, searchParams]).then(([{ name }, sp]) => (
            <UserFavouritesSection name={name} page={parsePageParam(sp["page"], 500)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
