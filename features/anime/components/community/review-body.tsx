import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { MediaImage } from "@/components/ui/media-image";
import { isSafeExternalUrl } from "@/features/anime/lib/media-helpers";

/**
 * Full review body.
 *
 * AniList returns Markdown. `react-markdown` escapes raw HTML by default, so a
 * review cannot inject markup; links and images are additionally restricted to
 * http(s) URLs.
 */
export function ReviewBody({ body }: { body: string }) {
  return (
    <div className="mt-6">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => (
            <p className="mt-4 text-[0.95rem] leading-7 text-pretty text-muted-foreground first:mt-0">
              {children}
            </p>
          ),
          // Geist Serif has no italic or bold cut; keep the semantic elements
          // without triggering browser synthesis, marking them by tone.
          strong: ({ children }) => (
            <strong className="font-normal text-foreground">{children}</strong>
          ),
          em: ({ children }) => <em className="not-italic text-foreground">{children}</em>,
          a: ({ href, children }) =>
            isSafeExternalUrl(href) ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-signal underline underline-offset-2 transition-colors hover:text-signal/80"
              >
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          h1: ({ children }) => (
            <h2 className="mt-8 font-serif text-2xl leading-tight text-foreground">{children}</h2>
          ),
          h2: ({ children }) => (
            <h2 className="mt-8 font-serif text-xl leading-tight text-foreground">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-6 font-serif text-lg leading-tight text-foreground">{children}</h3>
          ),
          ul: ({ children }) => (
            <ul className="mt-4 list-disc space-y-1 pl-5 text-[0.95rem] leading-7 text-pretty text-muted-foreground">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mt-4 list-decimal space-y-1 pl-5 text-[0.95rem] leading-7 text-pretty text-muted-foreground">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="pl-1">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="mt-4 border-l-2 border-signal/50 pl-4 text-muted-foreground">
              {children}
            </blockquote>
          ),
          code: ({ children }) => (
            <code className="rounded-[2px] bg-surface-1 px-1 py-0.5 font-mono text-[0.8125rem] text-foreground">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="mt-4 overflow-x-auto rounded-[2px] border border-border-soft bg-surface-1 p-3 text-[0.8125rem] leading-6 [&>code]:bg-transparent [&>code]:p-0">
              {children}
            </pre>
          ),
          hr: () => <hr className="my-8 border-border-soft" />,
          table: ({ children }) => (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-[0.875rem]">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border-soft pb-2 pr-4 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted-foreground">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-border-soft py-2 pr-4 text-muted-foreground">
              {children}
            </td>
          ),
          img: ({ src, alt }) =>
            typeof src === "string" && isSafeExternalUrl(src) ? (
              <span className="relative mt-4 block aspect-video w-full overflow-hidden rounded-[2px] bg-surface-2">
                <MediaImage
                  src={src}
                  alt={alt ?? ""}
                  fill
                  unoptimized
                  sizes="(min-width: 768px) 720px, 100vw"
                  className="object-contain"
                />
              </span>
            ) : null,
        }}
      >
        {body}
      </Markdown>
    </div>
  );
}
