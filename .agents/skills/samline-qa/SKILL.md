---
name: samline-qa
description: Proof before saying "done" for web work. Rendered evidence matrix (320px, breakpoints, 200% text, both themes, every state, long copy), real-browser QA, SSR-before-hydration and real-input checks, regression tests that fail first, Lighthouse protocol, and test policy for client sites versus libraries. Use before reporting UI, form, layout or performance work as finished, when asked to QA, test or audit a page, or when choosing what tests a project needs. Project AGENTS.md wins.
license: MIT
---

# QA: proof before "done"

Extends the evidence bar in `samline-workflow` (see its `evidence-and-qa.md`); it
never replaces it.

Precedence: the user's current instructions, then the project's `AGENTS.md`,
`DESIGN.md` and `.agents/memory`, then the stack skill (and `samline-package` in
@samline/* repositories), then this skill. When this skill disagrees with them,
follow them and mention the conflict once. In a @samline/* repository,
`samline-package` and the repository's `AGENTS.md` are authoritative and this
skill never relaxes them.

## Rules

- A build, typecheck or green test is not proof of what the user sees. Look at
  the rendered result in a real browser; say which checks you did not run.
- Run the QA yourself and close with evidence. Never hand the user a checklist
  to run: that moves the work, not the risk.
- Prefer the user's own browser through the browser extension when it is
  available; a simulated or headless one hides real rendering, fonts and
  autofill. A local browser cannot prove another OS's rendering (for example a
  native select on Windows): say so instead of guessing.
- Confirm a viewport change by reading the DOM or taking a screenshot. A resize
  API call that returned success does not prove the width changed.
- Review the whole composition, not only the changed part: green checks do not
  prove visual quality.

## Evidence matrix (UI and layout)

Check each row on the rendered page, not in the code:

| Axis       | What to cover                                                                                                                                                                                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Width      | 320, 390, 768 and 1440px, every breakpoint the project configures (both sides), the user's real width. Never invent breakpoints                                                                                                                                   |
| Text size  | 200% browser text: nothing clips, overlaps or hides behind a fixed element                                                                                                                                                                                        |
| Theme      | Light and dark, including focus rings, borders and disabled states                                                                                                                                                                                                |
| State      | Hover, focus, pressed, current, disabled, empty, loading, error, success. Open every transient UI (toast, drawer, popover, dialog) in each variant and both themes: check contrast and usable width inside it, and scroll position and focus return after closing |
| Copy       | The longest real label and a long translation, not placeholder text                                                                                                                                                                                               |
| Text width | Usable line length. No horizontal overflow is not enough: a column squeezed to a few characters still fails                                                                                                                                                       |
| No JS      | Content and navigation still work when scripts do not run                                                                                                                                                                                                         |

Reason for the width rule: bugs live at boundaries, and the project's own
breakpoints are the only ones its CSS reacts to.

## Captures, journeys and verdicts

- Journeys: visit states in sequence, not only one by one: switch mode and come
  back, repeat an action, close and reopen, correct an input. Then confirm
  controls, results and links still agree.
- Label every capture (viewport, scroll position, mode, state), open the file
  before sending it, and clear focus (the skip link) before a composition
  capture. A capture artifact is not automatically a design defect.
- A verdict states its scope: fidelity to a reference, working behavior and
  editorial quality are separate judgments. Without a quality reference, say the
  verdict covers fidelity and behavior only.
- An automated accessibility pass is scoped evidence, not WCAG certification.
- Triage findings in order: broken tasks and inaccessible paths, missing
  states, hierarchy and responsive drift, visual details, cleanup.

## Behavior checks

- SSR before hydration: read the initial HTML (view source or disable JS). A
  control that JavaScript disables later (`:disabled` from a framework) is
  active until hydration, so protect it in the markup.
- Real input: test paste, browser autofill and the real keyboard in a real
  browser. A synthetic `beforeinput` or `input` event misses paste and autofill.
- Keyboard: tab order, visible focus, Escape and Enter, focus return after an
  overlay closes.
- Scroll: reload while scrolled and test anchors with fixed headers.
- A mock is not a live provider; localhost is not the deployed site. Name the
  environment each result comes from.

## Regression tests

- Write the test, run it against the previous artifact (or with the fix
  reverted) and see it fail. A test that never failed proves nothing.
- Then fix and see it pass. Report both runs.
- A test filter (Playwright `--grep`) also matches project and file names: check
  that the intended tests actually ran, not zero or too many.

## Lighthouse and performance

- Measure a production build, never the dev server.
- Run three cold mobile runs and report the median; a single run is noise.
- Label lab data as lab and field data as field; never mix them.
- A failed or crashed run is "unverified", not a pass.
- Keep performance work inside the agreed boundary: do not trade visual or
  content decisions for a score.
- Stop only the measurement servers you started; the project's managed dev
  server stays under its manager (see `samline-workflow`, Dev servers and
  processes).

## Test policy by project type

- Client site: one check command (lint, format, typecheck), browser evidence
  from the matrix above, and Playwright e2e only for critical flows (forms,
  checkout, login). No coverage target; add unit tests where logic warrants them.
- Library: unit tests with coverage thresholds of 90 branches, 95 functions, 95
  lines and 95 statements (browser entry and CSS excluded from coverage; the
  project's check script must pass); browser tests against the built artifacts
  in Chromium, Firefox and WebKit; every copyable README example runs as a test.
  See `samline-library` when installed.
- Pin one Playwright version per repository and install its browsers with the
  repository's own Playwright (`pnpm exec playwright install <browsers>`), so
  every run uses the same builds. In @samline/* repos the version is the
  template's exact pin, changed only in the template and then synced; never
  change it locally.
- Test naming: see `samline-workflow` `references/evidence-and-qa.md`.

## Report

State what was verified and how, what was not and why, and what remains open.
Never write "should work".
