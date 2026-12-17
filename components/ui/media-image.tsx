import Image from "next/image";

import { cn } from "@/lib/utils";

import type { CSSProperties } from "react";

export function MediaImage({
  src,
  alt,
  fill,
  sizes,
  className,
  priority,
  preload,
  loading,
  fetchPriority,
  unoptimized,
  style,
}: {
  src: string;
  alt: string;
  fill?: boolean | undefined;
  sizes?: string | undefined;
  className?: string | undefined;
  /** Above-the-fold flag: eager + high priority + preload hint. */
  priority?: boolean | undefined;
  preload?: boolean | undefined;
  loading?: "lazy" | "eager" | undefined;
  fetchPriority?: "high" | "low" | "auto" | undefined;
  unoptimized?: boolean | undefined;
  style?: CSSProperties | undefined;
}) {
  // Next 16 deprecates Next Image's `priority` in favour of `preload` and
  // explicit fetch priority. Keep the ergonomic boolean on this wrapper while
  // forwarding the current props so the browser actually prioritises it.
  const shouldPreload = preload ?? priority ?? false;
  return (
    <Image
      src={src}
      alt={alt}
      {...(fill !== undefined ? { fill } : {})}
      {...(sizes !== undefined ? { sizes } : {})}
      {...(shouldPreload ? { preload: true, loading: loading ?? "eager" } : {})}
      {...(fetchPriority !== undefined
        ? { fetchPriority }
        : shouldPreload
          ? { fetchPriority: "high" as const }
          : {})}
      {...(loading !== undefined ? { loading } : {})}
      {...(unoptimized !== undefined ? { unoptimized } : {})}
      {...(style !== undefined ? { style } : {})}
      className={cn(className)}
    />
  );
}
