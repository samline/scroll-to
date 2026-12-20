import type { Page } from '@playwright/test'

// Only Chromium lets a test grant clipboard-read, so every browser records what
// the site writes instead of reading the system clipboard back.
export const recordClipboard = (page: Page) =>
  page.addInitScript(() => {
    const written: string[] = []
    Object.defineProperty(window, '__copied', { value: written })
    Object.defineProperty(navigator.clipboard, 'writeText', {
      configurable: true,
      value: async (text: string) => {
        written.push(text)
      },
    })
  })

export const lastCopied = (page: Page) =>
  page.evaluate(() => (window as unknown as { __copied: string[] }).__copied.at(-1))
