# Event and DOM traps for libraries

Each item is a rule and the reason behind it.

## Forms

- `requestSubmit()` dispatches the submit event synchronously. Code after it
  runs after every handler; do not assume an async gap.
- A `reset` event fires before the form restores its default values. Defer
  (a microtask or a frame) before reading values after a reset.
- Listen to `input` only. Listening to both `input` and `change` for the same
  edit runs your logic twice.
- Re-enable a disabled control before waiting on it or moving focus: a
  disabled element cannot take focus, so the focus call silently fails.
- `aria-invalid` follows what the user can see and fix: set it only on a
  visible error, and clear it when the error is corrected.

## Observers and state

- Filter MutationObserver records. A callback that writes to the observed
  subtree triggers itself; ignore records caused by your own attributes and
  nodes.
- In a state `subscribe` callback, write derived text only when it changed.
  Unconditional writes create a mutation feedback loop.
- Content cloned from a `<template>` needs its own initialization and cleanup;
  cloning does not run your setup.
- Render initial choices as server `checked` or `selected` values. A late
  prefill overwrote quick user edits.

## Overlays and focus

- Dismiss on outside press only when both press and release land on the
  overlay; a drag that starts inside and ends outside must not close it.
- Ignore Escape while `isComposing`: it cancels the IME composition, not the
  overlay.
- Restore focus with `focus({ preventScroll: true })` so closing does not jump
  the page.
- Exiting or hidden items are `inert`, so they leave the tab order and the
  accessibility tree while their exit runs.
- The trigger's `aria-expanded` and `aria-haspopup` persist across rebuilds;
  a re-render must not drop them.

## Accessibility

- Never put `aria-label` on a toast or notification item that has visible text:
  the label replaces the description assistive technology reads.
- Do not build a custom widget without its ARIA pattern and keyboard model; they
  are part of the API and are tested.

## Looping tracks and motion

- Test the last-to-first seam of looping tracks; share the gap variable between
  the source and the generated track.
- Entrance motion for visible blocks: see `samline-motion`.
