import { test, expect } from '@playwright/test'
import { lastCopied, recordClipboard } from './clipboard'

test('all destinations load only local WOFF2 faces and two heading preloads', async ({ page }) => {
  for (const path of ['./', 'examples/', 'docs/']) {
    const requests: string[] = []
    const record = (request: import('@playwright/test').Request) => requests.push(request.url())
    page.on('request', record)
    await page.goto(path)
    await page.evaluate(() => document.fonts.ready)
    // Unique URLs: WebKit requests a preloaded face again when it uses it, and
    // Firefox only loads the code face once a page renders code with it.
    const fonts = [...new Set(requests.filter(url => /\.(woff2|ttf)$/.test(url)))]
    expect(fonts.length).toBeGreaterThanOrEqual(2)
    expect(fonts.length).toBeLessThanOrEqual(3)
    expect(
      fonts.every(
        url => url.endsWith('.woff2') && new URL(url).origin === new URL(page.url()).origin
      )
    ).toBe(true)
    expect(requests.filter(url => /fonts\.(bunny|googleapis|gstatic)/.test(url))).toEqual([])
    await expect(page.locator('link[rel=preload][as=font]')).toHaveCount(2)
    const preloaded = await page
      .locator('link[rel=preload][as=font]')
      .evaluateAll(links => links.map(link => (link as HTMLLinkElement).href))
    for (const href of preloaded) expect(fonts).toContain(href)
    const icon = await page.locator('package-site-theme svg:visible').boundingBox()
    const expected = await page.evaluate(
      () => parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.125
    )
    expect(Math.abs(icon!.width - expected)).toBeLessThan(0.5)
    expect(Math.abs(icon!.height - expected)).toBeLessThan(0.5)
    page.off('request', record)
  }
})

test('icon-only header controls keep square icons on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  for (const path of ['./', 'docs/', 'docs/getting-started/']) {
    await page.goto(path)
    const header = page.locator('package-site-header, package-site-docs-header')
    const icons = header.locator('button:visible svg:visible')
    expect(await icons.count()).toBeGreaterThan(1)
    for (const icon of await icons.all()) {
      const box = await icon.boundingBox()
      // Primitive ghost padding must not squeeze an icon inside a fixed 2.5rem control.
      expect(box!.width, path).toBeGreaterThan(14)
      expect(Math.abs(box!.width - box!.height), path).toBeLessThan(0.5)
    }
  }
})

test('delayed scripts reserve command and tab geometry without hiding source', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  let release!: () => void
  const ready = new Promise<void>(resolve => (release = resolve))
  await page.route('**/_astro/*.js', async route => {
    await ready
    await route.continue()
  })
  try {
    await page.goto('./', { waitUntil: 'commit' })
    await page.locator('footer').waitFor({ state: 'attached' })
    // Metric fallback faces use only local() sources (Arial, Times New Roman) that
    // Linux CI does not install; loading them rejects with NetworkError.
    await page.evaluate(() =>
      Promise.all(
        Array.from(document.fonts)
          .filter(font => !font.family.replace(/["']/g, '').endsWith(' Fallback'))
          .map(font => font.load())
      )
    )
    const command = page.locator('.install-shortcut')
    const tabs = page.locator('#how [data-tabs^="install-"]').first()
    for (const control of [command.locator('button'), tabs]) {
      await expect(control).toHaveAttribute('inert', '')
      await expect(control).toBeHidden()
      // Hidden controls can have a null Playwright box while reserving layout space.
      const height = () => control.evaluate(el => el.getBoundingClientRect().height)
      await expect.poll(height).toBeGreaterThan(0)
    }
    const before = await command.boundingBox()
    const header = page.locator('#how [data-group^="install-"] > div:first-child')
    // The live preview above the installer can grow independently.
    // Compare the tab strip with its own installation card.
    const geometry = () =>
      header.evaluate(el => {
        const rect = el.getBoundingClientRect()
        const parent = el.closest('article')!.getBoundingClientRect()
        return [rect.x - parent.x, rect.y - parent.y, rect.width, rect.height]
      })
    // Let the browser finish font layout before recording the baseline.
    await page.evaluate(
      () =>
        new Promise<void>(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    )
    const headerBefore = await geometry()
    release()
    // Deferred modules run before DOMContentLoaded. Network idle can occur
    // while a routed module is still paused.
    await page.waitForLoadState('domcontentloaded')
    await expect(command.locator('button')).toBeVisible()
    await expect(tabs).toBeVisible()
    expect(await command.boundingBox()).toEqual(before)
    // Relative positions can differ by a fraction of a layout unit.
    await expect.poll(geometry).toEqual(headerBefore.map(value => expect.closeTo(value, 2)))
    await expect(
      page.locator('#how [data-group^="install-"] > .panels > [data-panel]:visible')
    ).toHaveCount(1)
  } finally {
    release()
  }
})

test('initial tab selection has no color transition, with normal keyboard interaction intact', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const transitions: string[] = []
    Object.assign(window, { initialTabTransitions: transitions })
    document.addEventListener('transitionrun', event => {
      if (event.target instanceof HTMLElement && event.target.matches('.tab'))
        transitions.push(event.propertyName)
    })
  })
  await page.goto('./')
  const tabs = page.locator('#how [data-tabs^="install-"]').first()
  await expect(tabs).toBeVisible()
  await page.waitForTimeout(250)
  expect(await page.evaluate(() => Reflect.get(window, 'initialTabTransitions'))).toEqual([])
  await tabs.getByRole('tab').nth(0).focus()
  await page.keyboard.press('ArrowRight')
  await expect(tabs.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, 'initialTabTransitions')))
    .toContain('background-color')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(
    await tabs
      .getByRole('tab')
      .nth(1)
      .evaluate(el => getComputedStyle(el).transitionDuration)
  ).toBe('0s')
})

test('copy reads live highlighted source and falls back to selecting it when denied', async ({
  page,
}) => {
  await recordClipboard(page)
  await page.goto('./')
  const frame = page
    // :visible skips frames in inactive tabs, such as the Installer's HTML / CDN panel.
    .locator('#how [data-copy-source]:visible')
    .filter({ has: page.locator('pre[data-language=html]') })
    .first()
  expect(await frame.locator('[data-copy-text]').count()).toBe(0)
  await frame.locator('code').evaluate(el => {
    el.textContent = '<p>Live & literal</p>\n'
  })
  await frame.getByRole('button').click()
  expect(await lastCopied(page)).toBe('<p>Live & literal</p>\n')
  await page.evaluate(() =>
    Object.defineProperty(navigator.clipboard, 'writeText', {
      configurable: true,
      value: () => Promise.reject(new Error('denied')),
    })
  )
  await frame.getByRole('button').click()
  await expect
    .poll(() => page.evaluate(() => getSelection()?.getRangeAt(0).cloneContents().textContent))
    .toBe('<p>Live & literal</p>\n')
  await expect(frame.locator('[role=status]')).not.toBeEmpty()
})

test('scopes reconnect once and an open drawer releases its lock on same-batch reinsertion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto('./')
  const installer = page.locator('#how [data-group^="install-"]').first()
  const tabs = installer.getByRole('tab')
  await tabs.nth(1).click()
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
  await installer.evaluate(root => {
    const parent = root.parentNode!
    const next = root.nextSibling
    root.remove()
    parent.insertBefore(root, next)
  })
  await tabs.first().click()
  await tabs.first().press('ArrowRight')
  await expect(tabs.nth(1)).toBeFocused()
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(installer.getByRole('tabpanel')).toHaveCount(1)
  const trigger = page.locator('[data-menu-trigger]')
  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-scroll-lock-state', 'locked')
  await page.evaluate(() => {
    const root = document.querySelector('package-site-mobile-menu')!
    const parent = root.parentNode!
    const next = root.nextSibling
    root.remove()
    parent.insertBefore(root, next)
  })
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  expect(await page.evaluate(() => getComputedStyle(document.body).position)).not.toBe('fixed')
  await expect(page.locator('html')).not.toHaveAttribute('data-scroll-lock-state')
  expect(
    await page.locator('main').evaluate(el => !!el.closest('[inert], [aria-hidden="true"]'))
  ).toBe(false)
  await trigger.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

test('closing title stays centered in both themes', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('./')
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => {
        document.documentElement.dataset.theme = theme
      }, theme)
      const error = await page.locator('.closing-section h2').evaluate(el => {
        const heading = el.getBoundingClientRect(),
          card = el.closest('.cta-card')!.getBoundingClientRect()
        return Math.abs(heading.x + heading.width / 2 - card.x - card.width / 2)
      })
      expect(error).toBeLessThan(1)
    }
  }
})

for (const control of ['menu', 'search']) {
  test(`docs ${control} releases modal state and resets ARIA when remounted`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 })
    await page.goto('docs/')
    const selector = `package-site-docs-${control}`
    const trigger = page.locator(`${selector} > button`)
    await trigger.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('html')).toHaveAttribute('data-scroll-lock-state', 'locked')
    await page.evaluate(selector => {
      const root = document.querySelector(selector)!
      const parent = root.parentNode!,
        next = root.nextSibling
      root.remove()
      parent.insertBefore(root, next)
    }, selector)
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('html')).not.toHaveAttribute('data-scroll-lock-state')
    expect(
      await page.locator('main').evaluate(el => !!el.closest('[inert], [aria-hidden="true"]'))
    ).toBe(false)
    await trigger.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
  })
}

test('Docs installation preserves the first code frame position while tabs initialize', async ({
  page,
}) => {
  let release!: () => void
  const ready = new Promise<void>(resolve => {
    release = resolve
  })
  await page.route('**/_astro/Tabs*.js', async route => {
    await ready
    await route.continue()
  })
  try {
    await page.goto('docs/getting-started/', { waitUntil: 'commit' })
    const tabs = page.locator('package-site-tabs').first()
    const frame = tabs.locator('[data-panel]').first().locator('.code-frame')
    await frame.waitFor({ state: 'visible' })
    await frame.evaluate(async element => {
      const style = getComputedStyle(element.querySelector('code') || element)
      const fonts = await document.fonts.load(style.fontSize + ' ' + style.fontFamily)
      if (!fonts.length) throw new Error('Missing code font')
      await Promise.all(
        Array.from(document.fonts)
          .filter(face => face.status === 'loading')
          .map(face => face.loaded)
      )
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    await expect(tabs.locator('[data-tabs]')).toHaveAttribute('inert', '')
    const before = await frame.boundingBox()
    release()
    await expect(tabs.locator('[data-tabs]')).not.toHaveAttribute('inert')
    await page.evaluate(() => document.fonts.ready)

    expect(await frame.boundingBox()).toEqual(before)
  } finally {
    release()
  }
})
