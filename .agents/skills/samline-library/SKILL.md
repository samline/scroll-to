---
name: samline-library
description: Design and release rules for any JavaScript or TypeScript library with a DOM or browser surface. Closures and a DOM-free core, SSR-safe imports, idempotent destroy, attributes over options, named IIFE exports, tests against built artifacts in three browsers, ARIA as API, bfcache, rollback, size budgets, changelog, pack manifest and a CI that never publishes. Use when creating, changing, testing or releasing a library. In @samline/* repositories samline-package and the repo AGENTS.md (with its synced family block) are authoritative and this skill never overrides them. Project AGENTS.md wins.
license: MIT
---

# JavaScript library rules

Precedence: the user's current instructions, then the project's `AGENTS.md`,
`DESIGN.md` and `.agents/memory`, then the stack skill (and `samline-package`
in @samline/* repositories), then this skill. When this skill disagrees with
them, follow them and mention the conflict once.

In a @samline/* repository, `samline-package` and the repo's `AGENTS.md` (with
its synced family block) are authoritative. This skill is the generic baseline
and never overrides them. On a conflict, follow `samline-package`, then ask the
maintainer. Never use this skill as the checklist for a @samline package.

Generic rules for any library. Event and DOM traps live in
[dom-traps.md](references/dom-traps.md).

## Design

- Use arrow functions and closures; no classes, no `this`. Reason: closures
  keep state private and survive being passed around as callbacks. Only
  TypeScript overload sets and wrappers that forward the caller's `this` keep
  `function`.
- Keep the core DOM-free (`src/core`): types, defaults and pure helpers. DOM
  controllers live in their own folder. Reason: the core is testable without a
  DOM and safe on the server.
- Be SSR-safe: no DOM access at import time, no global registration in the root
  entry, and without a DOM every call is a no-op. Mark only the browser bundle
  in `sideEffects`.
- A controller returns a cleanup or `{ refresh, destroy }`. `destroy` is
  idempotent, restores the original markup, removes every attribute it wrote
  and ignores late async work (timers, promises, observers) that fires after it.
  Calling the factory again on an element that already has a controller returns
  the same controller (new options go through `update()`); never wrap twice.
  A content factory that re-runs disposes the previous render's listeners.
- Define behavior for empty, zero-size or unmeasurable input: report not ready,
  create no clones, and recover on `refresh()`, instead of throwing or looping.
- Declarative API: `data-<name>` on the element and `data-<name>-<option>` per
  option. Attributes win over options. Expose state as `data-<name>-state`.
  Reason: it works without JavaScript glue and is inspectable in the DOM.
- `update()` is partial: only the options passed change; the rest keep their
  values.
- Content stays usable without JavaScript. Respect `prefers-reduced-motion`.
- Accessibility is API. Follow the WAI-ARIA pattern for the widget (a combobox
  keeps its roles, states and keyboard model), and test it.
- Never use `innerHTML`, `outerHTML` or `insertAdjacentHTML` with external or
  user content. Use `textContent` or DOM nodes, or consumer-owned render
  callbacks. A library never ships its own sanitizer; any HTML a consumer
  passes is the consumer's responsibility and is documented as such.
- Keep numeric and string IDs distinct. Never expose live nodes in snapshots
  handed to consumers. Keep lifecycle callbacks in shared state so every path
  reads the same ones.
- Timers store a deadline and subtract elapsed time on pause and resume; they
  never restart the full duration.
- bfcache: a `pagehide` event with `persisted` set must keep controllers alive
  (do not destroy them), and the page may resume with stale state.
- Re-check that your instance is still current after every consumer callback:
  the callback may have destroyed or replaced it.
- Roll back partial DOM and listeners when a factory throws midway, so a failed
  call leaves the page as it was.
- Dependencies: zero runtime dependencies unless the job demands one. Bundle
  build-time helpers instead of publishing them as dependencies.

## Browser global (IIFE)

- Export named members only. A default export leaks `window.<Name>.default`.
- Never prefix a vendor brand (Samline or any other) in a global, event,
  attribute, cookie, storage key or CSS identifier; the npm scope is the only
  place the brand appears. If the natural name collides with a built-in global
  (`String`, `Text`, `Map`, `Image`), use the plural or another plain word;
  check `'<Name>' in window` in a browser.
- Auto-init on load, skipping elements already handled and picking up elements
  added later. Provide an opt-out (for example `data-manual` on the script tag).

## Tests

- Unit tests (Vitest and jsdom or equivalent) cover every public function,
  option and attribute, the no-DOM path, and `destroy` restoring markup.
  Thresholds: 90 branches, 95 functions, 95 lines, 95 statements (the browser
  entry and CSS are excluded from coverage; the project's check, such as
  `bun run check`, must pass).
- Browser tests (Playwright in Chromium, Firefox and WebKit) cover anything that
  depends on real layout, scrolling, frames or focus. Run them against the
  built artifacts, not the source.
- Test the built output: ESM and CJS parity, the IIFE loaded as a classic
  script, and the contents of the packed archive. Source tests pass while a
  build config drops an export.
- Every example a reader can copy (README, docs, site) runs against the built
  bundle, so documented code never drifts from what ships.
- A hybrid CSS and JS library tests both paths with the mode forced.
- A regression test fails first (see `samline-qa`).

## Size and manifest

- Every public entry has a gzip size budget in `package.json`, checked in CI.
- `type: module`, ESM and CJS with `.d.ts` for each entry, `exports` with
  `types` first, `./package.json` exported, `sideEffects` set.
- `files` is an allowlist: built output, changelog and license only. Tests,
  sites and agent files never ship. Test the pack manifest (`npm pack --dry-run`) so a missing or extra file fails CI.
- `engines` states the consumer runtime, not the maintainer's tooling: for
  example `node >=20`; Bun never appears in `engines`.

## Release

- Keep a Changelog: every user-facing change adds an entry under `Unreleased`
  (Breaking, Added, Changed, Fixed, Removed) and the semver bump follows the
  entries; breaking or behavior changes are explicit.
- A public API change updates source, tests, README, docs, examples and any
  integration skill in the same change.
- Validate the lockfile with an empty cache: a fresh
  `pnpm install --frozen-lockfile` (use the project's install tool; in
  @samline repos pnpm installs and `bun run` runs scripts), so the release does
  not depend on a warm local store.
- Pin every CDN URL in the README, docs and examples to a version already
  published on npm; a version in Git does not prove it is published. In
  @samline repos follow the family `conventions/release.md` (version bump in
  every pinned location, `chore(release): x.y.z` commit, `vx.y.z` tag).
- Run the full check (format, typecheck, coverage, build, size, browser tests)
  before tagging. Tags are annotated, and a published tag is immutable.
- CI never publishes and never adds provenance; the maintainer publishes
  locally. Check the registry before treating a version as published.
- Commit and tag, push, and publish are three separate approvals (see
  `samline-workflow` when installed).
- Retire a library with `npm deprecate`, never `npm unpublish`: projects that
  already depend on it must keep installing.

## Packages and dependencies

- A library that uses another installs the published version, pinned by semver
  and lockfile. Never link, alias or import a sibling checkout (`link:`,
  `file:`, workspace paths, relative imports into another repository).
  Publish the dependency first, then upgrade the consumer.
