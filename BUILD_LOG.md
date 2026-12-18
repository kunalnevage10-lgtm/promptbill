## Day 1
2026-12-18
**Hours worked:** 3
**Shipped today:**
- Set up local Node.js environment, initialized Next.js 16 + TypeScript + Tailwind CSS project (`promptbill`), and pushed initial commit (`c3e518d`) to GitHub.
- Built `src/lib/models.ts` with 18 LLM models across 6 providers (OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq) including flagship, mid, and small tiers plus cache and batch pricing metadata.
- Built deterministic cost engine (`src/lib/costEngine.ts`) using a strict waterfall order (downgrade -> routing -> caching -> batch -> 20% Meterline committed capacity discount) to prevent double-counting.
- Added Zod intake validation schema (`src/lib/schema.ts`), 9 unit tests in `src/lib/costEngine.test.ts` (all passing locally), `typecheck`/`test` scripts in `package.json`, and GitHub Actions workflow (`.github/workflows/ci.yml`).
- Assumption logged: Starting on 2026-12-18 with a 2026-12-21 deadline gives 4 calendar days instead of 6. Keeping all commits and logs strictly honest to actual build dates.
**Learned:**
- Next.js 16 ships with ESLint 10 and `@types/node@20`, which triggered peer dependency conflicts with `vitest@5`. Installing `vitest` and `vite` explicitly with `--legacy-peer-deps` resolved the issue both locally and for CI.
- Running `next typegen && tsc --noEmit` catches route type issues on fresh CI runners where `.next/types` does not exist yet.
- Applying caching on top of the post-downgrade, non-routed traffic share avoids wildly inflating savings on expensive baseline models.
**Stuck on:**
- Hit a PowerShell execution policy block when running `npx` and a missing `vite` module error after installing `vitest` with `--legacy-peer-deps`—both fixed after updating `CurrentUser` execution policy and adding `vite` as a devDependency.
- Brief JSON syntax mistake in `package.json` while adding scripts (placed them outside the `"scripts"` object); fixed and verified locally.
**Tomorrow:**
- Verify every official pricing URL and benchmark source for `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
- Build the workload input UI with `localStorage` persistence and the plain-English LLM intake API route (with schema validation, manual fallback, and daily spend cap).
- Reach out to 3 developers/founders who pay for LLM APIs to schedule short 10-minute interviews for `CUSTOMER_CONVERSATIONS.md`.