// Mobile browsers can restore the viewport with the edited field behind the
// sticky header. Only correct a keyboard-sized contraction and recovery.
export function watchKeyboard(header: HTMLElement) {
  const viewport = window.visualViewport
  if (!viewport) return
  const controller = new AbortController()
  const { signal } = controller
  let field: HTMLInputElement | HTMLTextAreaElement | undefined
  let height = 0
  let width = 0
  let contracted = false
  let timer = 0
  let frame = 0

  // WebKit can keep the previous scroll position when the next input is
  // inside the viewport but obscured by the sticky header. Let native Tab
  // navigation finish first and leave pointer and scripted focus alone.
  document.addEventListener(
    'keydown',
    event => {
      if (event.key !== 'Tab') return
      const previous = document.activeElement
      cancelAnimationFrame(frame)
      // WebKit can finish its own focus scroll a frame after focusin.
      // Recheck the same control once, including a completely hidden field.
      const expose = (next: Element) => {
        if (next !== document.activeElement || !next.isConnected) return
        const rect = next.getBoundingClientRect()
        const edge = header.getBoundingClientRect().bottom
        if (rect.height > 0 && rect.top < edge && rect.height + edge + 12 < viewport.height)
          window.scrollBy({ top: rect.top - edge - 12, behavior: 'instant' })
      }
      frame = requestAnimationFrame(() => {
        const next = document.activeElement
        if (event.defaultPrevented || next === previous || !next?.closest('main')) return
        if (next.closest('dialog,[role="dialog"]')) return
        expose(next)
        frame = requestAnimationFrame(() => expose(next))
      })
    },
    { signal }
  )

  function clear() {
    window.clearTimeout(timer)
    field = undefined
  }

  document.addEventListener(
    'focusin',
    event => {
      clear()
      const target = event.target
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return
      if (header.contains(target) || target.closest('dialog,[role="dialog"]')) return
      field = target
      // Next can focus another field without closing the keyboard.
      if (
        contracted &&
        viewport.scale === 1 &&
        Math.abs(viewport.width - width) <= 3 &&
        viewport.height < height - 60
      )
        return
      height = viewport.height
      width = viewport.width
      contracted = false
    },
    { signal }
  )

  const restore = () => {
    if (!field?.isConnected || !contracted || viewport.height < height - 60) return
    if (document.activeElement !== field && document.activeElement !== document.body) return clear()
    const edge = header.getBoundingClientRect().bottom
    const rect = field.getBoundingClientRect()
    if (
      rect.top < edge &&
      rect.bottom > 0 &&
      edge > 0 &&
      edge + rect.height + 12 < viewport.height
    ) {
      window.scrollBy({ top: rect.top - edge - 12, behavior: 'instant' })
    }
    clear()
  }
  const schedule = () => {
    if (!field) return
    if (viewport.scale !== 1 || Math.abs(viewport.width - width) > 3) return clear()
    if (viewport.height < height - 100) contracted = true
    window.clearTimeout(timer)
    timer = window.setTimeout(restore, 230)
  }
  viewport.addEventListener('resize', schedule, { signal })
  document.addEventListener('focusout', schedule, { signal })
  for (const type of ['pointerdown', 'touchmove', 'wheel']) {
    document.addEventListener(type, clear, { capture: true, passive: true, signal })
  }
  return () => {
    clear()
    cancelAnimationFrame(frame)
    controller.abort()
  }
}
