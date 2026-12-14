<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Validation

- Validate untrusted input (AniList responses, Server Action arguments, env) with ArkType. Docs: https://arktype.io/llms.txt
- Derive TypeScript types from validators with `typeof T.infer`; don't hand-write a parallel interface.
- ArkType definitions are precompiled by `@ark/aot` during `next build`. Fix precompile errors at the definition; don't use `allowUnsafe` or `runtime: "arktype"` to bypass them.
- `bun run check:ark` checks precompilability without a full build.
- The ArkType agent skill is installed at `.agents/skills/arktype` (via `bunx arktype skill install`, version-matched to the installed package; `ark.json` at repo root points the plugin at `features/anime/lib/arktype.config.ts`). Authoritative guidance: https://arktype.io/docs/agents.md — fix each precompile error as its last line says; never bypass with `allowUnsafe` or `runtime: "arktype"`.

## Research first

- Before implementing, use web search (`websearch`/`webfetch`) for current best practices and correctness — official docs first (Next.js in `node_modules/next/dist/docs/`, AniList at https://docs.anilist.co/). Training data goes stale; this stack moves fast.
- AniList docs lag the live schema (e.g. `Height`/`HeightValue` undocumented; the 8-alias-per-field selection limit is undocumented). Treat live introspection + a real probe query as ground truth when docs and schema disagree, and note the discrepancy in the PR/commit description.
- Hold senior-dev standards: correctness over cleverness, measure before optimizing, smallest complete change, verify live behaviour (build + smoke) not just types.
