import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getUserMetadata } from "@/features/anime/anime-metadata";
import {
  UserProfileSection,
  UserProfileSkeleton,
} from "@/features/anime/components/user/user-profile";
import { parseUserListParams } from "@/features/anime/lib/user-profile";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/user/[name]">, "params">): Promise<Metadata> {
  const { name } = await params;
  return getUserMetadata(name);
}

export default function UserPage({ params, searchParams }: PageProps<"/user/[name]">) {
  return (
    <ErrorBoundary title="Profile failed to load">
      <Suspense fallback={<UserProfileSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ name }, sp]) => (
          <PageTransition>
            <UserProfileSection name={name} listParams={parseUserListParams(sp)} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
