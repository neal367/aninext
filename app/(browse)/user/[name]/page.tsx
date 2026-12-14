import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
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
    <PageTransition>
      <ErrorBoundary title="Profile failed to load">
        <RevealSuspense fallback={<UserProfileSkeleton />}>
          {Promise.all([params, searchParams]).then(([{ name }, sp]) => (
            <UserProfileSection name={name} listParams={parseUserListParams(sp)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
