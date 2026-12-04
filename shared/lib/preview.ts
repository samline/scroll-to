// Live example previews (site/examples/<id>.astro) start through `preview()` so
// the gallery can offer Reset: it runs the cleanup, restores the authored
// markup and runs the setup again. A preview that never calls it keeps no
// Reset button, which suits examples with nothing to undo.

type Cleanup = (() => void) | { readonly destroy: () => void } | void
export type PreviewSetup = (root: HTMLElement) => Cleanup | readonly Cleanup[]

const run = (cleanup: Cleanup | readonly Cleanup[]) => {
  for (const item of Array.isArray(cleanup) ? cleanup : [cleanup]) {
    if (typeof item === 'function') item()
    else item?.destroy()
  }
}

/** Things to try: what the button says and what it does in a fresh example. */
export type Tries = Readonly<Record<string, (root: HTMLElement) => void>>

/**
 * Start the preview of example `id` and make it resettable. `tries` adds
 * buttons to the Try it bar; each starts from the authored example. A button
 * marked `data-try` in the preview's own markup moves to the bar.
 */
export const preview = (id: string, setup: PreviewSetup, tries: Tries = {}) => {
  const host = document.querySelector<HTMLElement>(`[data-package-example$="/${id}"]`)
  const root = host?.querySelector<HTMLElement>('[data-preview-stage]')
  if (!host || !root) return
  const markup = root.innerHTML
  const button = host.querySelector<HTMLButtonElement>('[data-preview-reset]')
  const actions = host.querySelector<HTMLElement>('[data-preview-actions]')
  let cleanup: ReturnType<PreviewSetup>
  let moved: HTMLButtonElement[] = []

  const start = () => {
    cleanup = setup(root)
    if (!button) return
    moved = [...root.querySelectorAll<HTMLButtonElement>('button[data-try]')]
    for (const item of moved) {
      item.removeAttribute('style')
      for (const { name, value } of button.attributes)
        if (name === 'class' || name.startsWith('data-astro-')) item.setAttribute(name, value)
      button.before(item)
    }
  }
  const restart = () => {
    run(cleanup)
    for (const item of moved) item.remove()
    root.innerHTML = markup
    start()
  }

  start()
  if (!button || !actions) return
  for (const [label, action] of Object.entries(tries)) {
    const item = button.cloneNode() as HTMLButtonElement
    item.removeAttribute('data-preview-reset')
    item.textContent = label
    item.addEventListener('click', () => {
      restart()
      action(root)
    })
    button.before(item)
  }
  // An open list closes when the pointer goes down outside it, or on blur. That
  // would move the bar away before the click lands, so the press stays here.
  actions.addEventListener('pointerdown', event => event.stopPropagation())
  actions.addEventListener('mousedown', event => event.preventDefault())
  actions.hidden = false
  button.addEventListener('click', restart)
}

/** Type into a field the way a visitor does, for a try. */
export const fill = (root: HTMLElement, selector: string, value: string) => {
  const field = root.querySelector<HTMLInputElement>(selector)
  if (!field) return
  field.focus()
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.dispatchEvent(new Event('change', { bubbles: true }))
}

/** Remove a preview's stored state (for example a theme choice) on Reset. */
export const forget = (key: string) => {
  try {
    localStorage.removeItem(key)
  } catch {
    // Storage can be blocked; there is nothing to forget then.
  }
}
