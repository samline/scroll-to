---
name: samline-package
description: Conventions for creating, changing, testing and releasing any @samline/* package (drawer, notify, ticker, forms, formatter, autocomplete, counter, reveal, scroll-spy, scroll-to, horizontal-scroll, is-visible, debounce, string, theme, internal). Use before editing a package's source, manifest, tests, README, site or changelog, before adding a new package, and before a release.
---

# @samline package conventions

Apply these rules in every @samline repository. The repository's own `AGENTS.md` adds package-specific memory; when the two disagree, ask the maintainer.

Generic skills from `@samline/skills` (`samline-workflow`, `samline-library`, `samline-qa`, `samline-debugging`) may be installed next to this one. This skill and the `AGENTS.md` family block win over them; a generic skill may only add rules, never relax these.

## Before changing code

0. Always use the `codebase-memory` skill (`.agents/skills/codebase-memory`) for structural exploration. If `codebase-memory-mcp` is not installed, install it following that skill (official CLI), index the project and use it; read source only for gaps or when the install is blocked.
1. Read the package README, `AGENTS.md`, tests and `CHANGELOG.md`.
2. Check whether a sibling package already solves the problem (registry: `repos.json` in the hub, or the list in this skill's description).
3. Reuse primitives instead of re-implementing them: `@samline/internal` (auto-init, `data-*` readers, `resolveElements`, `isBrowser`, reduced motion), `@samline/is-visible` (IntersectionObserver pool), `@samline/debounce` (timing). Install the published versions from npm (`pnpm add -D @samline/<primitive>`); never link, alias or import a local checkout of a sibling repository. To use an unreleased change, the primitive is released first. `tsup.config.ts` bundles them with `noExternal: [/^@samline\//]` and `dts: { resolve: noExternal }`.

## Package manager

- Install with pnpm: `pnpm install`, `pnpm add -D <pkg>`, `pnpm install --frozen-lockfile` in CI, `pnpm exec <bin>`. Only `pnpm-lock.yaml` is committed; `packageManager` pins pnpm.
- Run with Bun: `bun run <script>` for build, tests, checks and release. Never `bun install`, `bun add`, `npm install` or `yarn`.
- `pnpm-workspace.yaml` keeps `minimumReleaseAgeExclude: ['@samline/*']` and the `allowBuilds` allowlist (esbuild). Never add a `preinstall` script to a published package.

## Shape

- `src/index.ts` is side-effect free. `src/core/` has no DOM. `src/vanilla/` owns DOM controllers. `src/browser/global.ts` builds `dist/browser/<name>.global.js`, exposes named members on `window.<PascalName>` (when that name is a JavaScript or DOM built-in such as `String`, use a plain non-colliding word such as `Strings`; never a `Samline` prefix in any public name) and auto-inits unless the script tag has `data-manual`.
- Declarative API: `data-<name>` plus `data-<name>-<option>`; attributes win over options; state in `data-<name>-state`.
- Controllers return a cleanup or `{ refresh, destroy }`; `destroy` is idempotent and restores the original markup.
- Arrow functions and closures; no classes, no `this`. Only TypeScript overload sets and `function (this: …)` wrappers that forward the caller's `this` keep `function`. `node family/scripts/audit.mjs` flags the rest, and DOM access in `src/core`. TypeScript strict with `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
- No DOM at import; no-ops without a DOM. Respect `prefers-reduced-motion`. Content visible without JS.

## Tests and checks

- Unit tests in `test/` (Vitest + jsdom), thresholds 90/95/95/95.
- Browser tests in `tests/e2e/` against `dist/` in Chromium, Firefox and WebKit; copyable site examples run in `tests/e2e/examples.spec.ts`.
- `@playwright/test` is pinned to the family's exact version in every `package.json`, nested apps included; never a range or another version. Install browsers with the repository's own Playwright (`pnpm exec playwright install <browsers>`) so they match it. The version changes only in the template, then sync.
- `bun run check` must pass before you say a change is done. Report failures with their output.

## Docs

- Public text in English. README follows the canonical structure (Installation, Quick start, Capabilities, API at a glance, Documentation, Changelog, AI agent skill, License).
- A public API change updates source, tests, README, site docs and examples, and `skills/<name>/SKILL.md` in the same change.
- CDN URLs pin an exact version on jsDelivr.

## Website

- Live examples with state the visitor can change offer Reset: previews start through `preview('<id>', root => cleanup)` from `shared/lib/preview.ts` (`forget(key)` clears stored state). Examples with nothing to undo skip it.
- The Try it bar (`shared/components/TryBar.astro`) is under every live example, on Home, Examples and guides. Add one to four buttons when the visitor must type, choose, scroll or know something before the example shows its point: `preview('<id>', setup, { 'No results': root => fill(root, 'input', 'zzz') })`. Each starts from a fresh example and names the case, not the gesture. A button that only drives the demonstration carries `data-try` and moves to the bar. Copied files never include the bar. Ticker uses playback controls instead.
- Buttons in examples look like the shared `Button`; Reset is always `variant="secondary"` with no `context`. A drawer or dialog keeps its close button in its own row, outside the part that scrolls. An example changes something on the page that the visitor can see.
- `TryBar`, `PackagePreview`, `DemoStudio`, `DemoPanel`, `DemoFooter` and `shared/lib/preview.ts` are identical in every package: change them in the template (package-landing-docs) and copy them.
- Preview layout: examples fill the stage width (no `max-width` on an example root); an example root and its forms are grids with a gap so buttons never touch fields; inline rows give the field `flex: 1; min-width: 0` and the button `flex: none; white-space: nowrap`; icon + label buttons are `inline-flex` with a gap (the site resets `svg` to block). Check desktop widths, not only mobile.
- Example content (names, titles, sample text) is in English like the rest of the site. Use another language only when the example needs it: accents for folding or sorting, a language's plural rules, transliteration of another script, an accented name for initials or slugs.
- Copy buttons follow `shared/components/CopyButton.astro`: on success the label is replaced by "Copied" for two seconds and then restored, and a polite live region announces it; the two labels never show side by side and the button keeps its width. A package attribute that only sets a state (such as `data-<name>-copy-state`) swaps the label with CSS: the label in a `<span>`, "Copied" in `::after`, both in one grid cell, toggled with `visibility`.
- Icons and arrows are SVG (`shared/components/Icon.astro`, `shared/lib/close-icon.ts`, inline SVG in copyable code), never Unicode glyphs such as `↗ ↓ × ✓`.

## Repository hygiene

- The repository is public: no dated reports, audit write-ups, handoff notes, transcripts, client names or private paths. Private notes go in the ignored `.local/`.
- `AGENTS.md` keeps durable rules and their reasons, not validation logs or release diaries.
- Work skills in `.agents/skills/` come from `npx autoskills -y -a universal` and are tracked with `skills-lock.json`; delete the `bun` skill after a refresh (it contradicts pnpm installs) and never edit upstream skill files. `modern-web-guidance` (GoogleChrome) is tracked too: search it before HTML, CSS or client-side JavaScript changes.

## Motion and UI craft skills

- `.agents/skills/` also carries a pinned subset of emilkowalski/skills (MIT): emil-design-eng, animate, review-animations, animation-performance, choreograph, find-animation-opportunities, remove-animations, break-ui and fix-layout-shift, plus gestures and apple-design in gesture packages and mobile-native where listed. Never edit them; these rules win over their contents.
- Take their principles (curves, durations, properties, interruption), not their React, Motion or Tailwind APIs: vanilla JS and CSS, zero runtime dependencies, no animation library.
- `remove-animations` audits sites and examples, not whether a package's API should exist. Its rule against hidden start states applies everywhere: content stays visible without JavaScript.
- `fix-layout-shift` runs with the repository's own Playwright (installed with pnpm). Never `npm i -D playwright-core` or `npx playwright-core install`; without ffmpeg, skip the video and install nothing.
- `modern-web-guidance` covers the platform, these skills cover motion and craft. On conflict, compatibility and accessibility (`prefers-reduced-motion`) win.

## Releases

- Add a Keep a Changelog entry under `## Unreleased` for every user-facing change, with the right semver impact.
- Release: bump version everywhere it is pinned (package.json, project.config.json, SKILL.md `package-version`, CDN URLs), `bun run check`, commit `chore(release): x.y.z`, tag `vx.y.z`. The maintainer publishes with `bun run release`. CI never publishes; never add `--provenance`.
- Never add AI attribution to commits, tags or pull requests. Ask before pushing, creating repositories or publishing.
