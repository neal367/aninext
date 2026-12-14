import Image from "next/image";

import { cn } from "@/lib/utils";

export function MediaImage({
  src,
  alt,
  fill,
  sizes,
  className,
  priority,
  loading,
  unoptimized,
}: {
  src: string;
  alt: string;
  fill?: boolean | undefined;
  sizes?: string | undefined;
  className?: string | undefined;
  priority?: boolean | undefined;
  loading?: "lazy" | "eager" | undefined;
  unoptimized?: boolean | undefined;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      {...(fill !== undefined ? { fill } : {})}
      {...(sizes !== undefined ? { sizes } : {})}
      {...(priority !== undefined ? { priority } : {})}
      {...(loading !== undefined ? { loading } : {})}
      {...(unoptimized !== undefined ? { unoptimized } : {})}
      className={cn(className)}
    />
  );
}
