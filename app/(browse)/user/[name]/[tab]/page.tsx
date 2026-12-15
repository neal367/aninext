import { notFound } from "next/navigation";
import { Suspense } from "react";

import { UserTabSkeleton, UserTabView } from "@/features/anime/components/user/user-tab-route";
import { parseUserTab, userTabMetadata } from "@/features/anime/lib/user-tabs";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/user/[name]/[tab]">, "params">): Promise<Metadata> {
  const { name, tab } = await params;
  const parsed = parseUserTab(tab);
  return parsed ? userTabMetadata(name, parsed) : {};
}

export default function UserTabPage({ params, searchParams }: PageProps<"/user/[name]/[tab]">) {
  return (
    <Suspense fallback={<UserTabSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ name, tab }, sp]) => {
        const parsed = parseUserTab(tab);
        if (!parsed) notFound();
        return <UserTabView name={name} tab={parsed} searchParams={sp} />;
      })}
    </Suspense>
  );
}
