# Web traps found in production

Each item is a rule and the reason behind it. Project-specific traps stay in the
project's own lessons file.

Component traps (prop order, spacing, class names): `samline-components`.
Framework-specific traps (Astro components, dev server environment, image
service): the stack skill (`samline-astro`). Dev server restarts and stale
state: the "Dev servers and processes" section of `samline-workflow`.

## Scroll and dictionaries

- Keep translation dictionaries statically inspectable: store typed keys that
  consumers resolve, not imported runtime values.
- `behavior: 'instant'` is needed to override global smooth scrolling during
  scroll restoration.

## Images

- A successful static build does not validate images rendered on demand; check
  the deployed output.
- Supplied asset filenames can contradict their content: open the files.

## Widgets and forms

- In a state `subscribe` callback, write derived text only when it changes:
  unconditional writes created a mutation feedback loop.
- Render initial choices as SSR `checked` values; a late prefill overwrote quick
  user edits.
- Content cloned from `<template>` (drawers, dialogs) needs its own
  initialization and cleanup.
- Third-party embeds in cross-origin frames are styled in the provider, not with
  project CSS.

## Motion and carousels

- Test the last-to-first seam of looping tracks; share the gap variable between
  source and generated track.
- Entrance rules for visible blocks: `samline-motion`.
- Keep presentation frames (counters, flips) separate from the logical value,
  accessible label and storage.

## View Transitions

Use the stack's view-transitions skill when installed; it owns the traps.

## Verifying in the browser

The desktop app's browser pane throttles frames. Verify animation timing in a
headless browser by scrubbing `getAnimations()` to fixed times.

## Embeds and third-party SDKs

Owned by `samline-frontend` ("Security at the boundary") when installed:
ready callbacks before the SDK, the vendor's exact field names, no gating on a
read-back, and re-initializing body observers after client navigation.
