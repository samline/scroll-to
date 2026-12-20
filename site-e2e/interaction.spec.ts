import { test, expect, type Page } from '@playwright/test'

// Interaction rules every page shares: focus stays visible, a finger can hit the
// controls, forced colors keep the selected tab and fields have a visible edge.

const visited = ['', 'examples/', 'docs/getting-started/']
const header = 'package-site-header, package-site-docs-header'

test('moving back with the keyboard never hides the focused control under the header', async ({
  page,
}) => {
  for (const path of visited) {
    const response = await page.goto(path)
    if (response?.status() === 404) continue
    await page.evaluate(() => {
      scrollTo(0, document.documentElement.scrollHeight)
      const links = document.querySelectorAll<HTMLElement>('footer a, main a')
      links[links.length - 1]?.focus()
    })
    const hidden: string[] = []
    for (let step = 0; step < 80; step++) {
      await page.keyboard.press('Shift+Tab')
      // Firefox and WebKit scroll to the focused control a frame later than Chromium.
      await page.evaluate(
        () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
      )
      const found = await page.evaluate(selector => {
        const active = document.activeElement
        if (!active?.closest('main')) return active?.closest('footer') ? '' : 'end'
        const edge = document.querySelector(selector)!.getBoundingClientRect().bottom
        return active.getBoundingClientRect().bottom <= edge
          ? `${active.tagName} ${active.textContent?.trim().slice(0, 30)}`
          : ''
      }, header)
      if (found === 'end') break
      if (found) hidden.push(found)
    }
    expect(hidden, path).toEqual([])
  }
})

const hitHeight = (page: Page, selector: string) =>
  page
    .locator(selector)
    .filter({ visible: true })
    .first()
    .evaluate(element => {
      const after = getComputedStyle(element, '::after')
      const extra = after.position === 'absolute' ? -2 * Math.min(0, parseFloat(after.top)) : 0
      return element.getBoundingClientRect().height + extra
    })

test('small controls give a finger at least 42 pixels', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()
  await page.goto('')
  for (const selector of [
    'package-site-theme button',
    'package-site-copy button',
    '[data-tabs] [role=tab]',
  ])
    expect(await hitHeight(page, selector), selector).toBeGreaterThanOrEqual(42)
  await context.close()
})

test('forced colors keep the selected tab apart from the others', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, forcedColors: 'active' })
  const page = await context.newPage()
  await page.goto('')
  const tabs = page.locator('[data-tabs]').first().getByRole('tab')
  const background = (index: number) =>
    tabs.nth(index).evaluate(tab => getComputedStyle(tab).backgroundColor)
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
  const alpha = (color: string) =>
    color
      .replace(/rgba?\((.*)\)/, '$1')
      .split(',')
      .map(Number)
  const [selected, other] = [alpha(await background(0)), alpha(await background(1))]
  expect(selected.slice(0, 3)).not.toEqual(other.slice(0, 3))
  await context.close()
})

test('a denied clipboard says so on the button', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) },
    })
  })
  await page.goto('')
  const copy = page.locator('package-site-copy button').filter({ visible: true }).first()
  await copy.click()
  await expect(copy).toContainText('Selected')
  await expect(copy).toContainText('Copy', { timeout: 4000 })
})

test('a theme chosen in one tab applies in the others', async ({ context }) => {
  const [first, second] = [await context.newPage(), await context.newPage()]
  await first.goto('')
  await second.goto('')
  const before = await second.locator('html').getAttribute('data-theme')
  await first.locator('package-site-theme button').filter({ visible: true }).click()
  const after = before === 'dark' ? 'light' : 'dark'
  await expect(second.locator('html')).toHaveAttribute('data-theme', after)
  await first.locator('package-site-theme button').filter({ visible: true }).click()
  await expect(second.locator('html')).toHaveAttribute('data-theme', before!)
})

test('the border of a field reaches 3:1 in both themes', async ({ page }) => {
  await page.goto('')
  for (const theme of ['dark', 'light']) {
    const ratio = await page.evaluate(theme => {
      document.documentElement.dataset.theme = theme
      const context = document.createElement('canvas').getContext('2d')!
      const luminance = (token: string) => {
        const probe = document.body.appendChild(document.createElement('i'))
        probe.style.backgroundColor = `var(${token})`
        context.fillStyle = getComputedStyle(probe).backgroundColor
        probe.remove()
        context.fillRect(0, 0, 1, 1)
        const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map(value => {
          const channel = value / 255
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const border = luminance('--color-field-border')
      return Math.min(
        ...['--color-bg', '--color-bg-soft', '--palette-specimen-surface'].map(token => {
          const surface = luminance(token)
          return (Math.max(border, surface) + 0.05) / (Math.min(border, surface) + 0.05)
        })
      )
    }, theme)
    expect(ratio, theme).toBeGreaterThanOrEqual(3)
  }
})

test('reverse Tab reveals a field entirely above the viewport', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => {
    const main = document.querySelector('main')!
    const field = document.createElement('input')
    field.id = 'earlier-field'
    main.prepend(field)
    window.scrollBy({ top: field.getBoundingClientRect().bottom + 100, behavior: 'instant' })
    if (field.getBoundingClientRect().bottom > 0) throw new Error('Field must start offscreen')
    // Simulate a browser that changes focus without revealing the field.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }))
    field.focus({ preventScroll: true })
  })
  await expect
    .poll(() =>
      page.evaluate(() => {
        const field = document.querySelector('#earlier-field')!
        return (
          field.getBoundingClientRect().top -
          document.querySelector('package-site-header')!.getBoundingClientRect().bottom
        )
      })
    )
    .toBeGreaterThanOrEqual(0)
})
