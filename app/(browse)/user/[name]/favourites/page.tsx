import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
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
    <ErrorBoundary title="Favourites failed to load">
      <Suspense fallback={<UserFavouritesSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ name }, sp]) => (
          <PageTransition>
            <UserFavouritesSection name={name} page={parsePageParam(sp["page"], 500)} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
