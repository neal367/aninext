"use client";

import { ChevronDownIcon, UserIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, ViewTransition } from "react";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { staffHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";

import type { StaffEdge } from "@/features/anime/types/anime";

const INITIAL_ROWS = 8;
const NO_RESERVED_IDS: readonly number[] = [];

export function AnimeStaff({
  edges,
  reservedMorphIds = NO_RESERVED_IDS,
}: {
  edges: StaffEdge[];
  /** Staff ids already claiming `staff-image-${id}` in the characters section. */
  reservedMorphIds?: readonly number[] | undefined;
}) {
  "use memo";
  const [expanded, setExpanded] = useState(false);
  const visible = useMemo(
    () => (expanded ? edges : edges.slice(0, INITIAL_ROWS)),
    [edges, expanded],
  );
  const rows = useMemo(() => {
    const seenStaff = new Set<number>();
    const reservedMorphs = new Set(reservedMorphIds);
    return visible.map((edge, index) => {
      const morphStaffId =
        seenStaff.has(edge.node.id) || reservedMorphs.has(edge.node.id) ? null : edge.node.id;
      if (morphStaffId !== null) seenStaff.add(morphStaffId);
      return { edge, morphStaffId, index };
    });
  }, [reservedMorphIds, visible]);

  if (edges.length === 0) return <EmptyState compact icon={UserIcon} title="No staff" />;

  return (
    <div>
      <div className="space-y-0.5">
        {rows.map(({ edge, morphStaffId, index }) => (
          <StaffRow key={`${edge.node.id}-${index}`} edge={edge} morphStaffId={morphStaffId} />
        ))}
      </div>

      {!expanded && edges.length > INITIAL_ROWS && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-3 inline-flex min-h-9 items-center gap-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-signal focus-ring"
        >
          <ChevronDownIcon className="size-3" />
          Show all {edges.length} staff
        </button>
      )}
    </div>
  );
}

function StaffRow({ edge, morphStaffId }: { edge: StaffEdge; morphStaffId: number | null }) {
  "use memo";
  const image = edge.node.image.medium ?? edge.node.image.large;
  const avatar = (
    <div className="relative size-10 shrink-0 overflow-hidden rounded-full bg-surface-2">
      {image ? (
        <MediaImage src={image} alt="" fill sizes="40px" className="object-cover" />
      ) : (
        <span className="flex size-full items-center justify-center font-mono text-[0.8125rem] text-muted-foreground">
          {edge.node.name.full.charAt(0)}
        </span>
      )}
    </div>
  );
  return (
    <div className="flex items-center gap-3 rounded-[2px] px-1 py-2.5 transition-colors hover:bg-surface-1/40">
      {morphStaffId !== null ? (
        <ViewTransition
          key={morphStaffId}
          name={`staff-image-${morphStaffId}`}
          share="morph"
          default="none"
        >
          {avatar}
        </ViewTransition>
      ) : (
        avatar
      )}
      <div className="min-w-0">
        <Link
          href={staffHref(edge.node.id, edge.node.name.full)}
          className="row-name block transition-colors hover:text-signal focus-ring"
        >
          {edge.node.name.full}
        </Link>
        <p className="row-sub">{edge.role}</p>
      </div>
    </div>
  );
}

export function AnimeStaffSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-2.5 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
