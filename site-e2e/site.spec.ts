import { test, expect } from '@playwright/test'
import { lastCopied, recordClipboard } from './clipboard'
import { readFile, readdir } from 'node:fs/promises'
import { codeColors } from '../shared/testing/code-colors'
import { project } from '../shared/lib/project.mjs'
import examples from '../site/examples'
import { build } from 'esbuild'
import { readBuild, routeExample } from './demo-routing'
const articles = (
  await readdir(new URL('../docs/src/content/docs/', import.meta.url), { recursive: true })
)
  .filter(path => /\.mdx?$/.test(path))
  .map(
    path =>
      'docs/' +
      path
        .replace(/\.mdx?$/, '')
        .replace(/(^|\/)index$/, '$1')
        .replace(/\/$/, '') +
      '/'
  )
const paths = [
  ...new Set([
    '',
    'examples/',
    'docs/',
    'docs/changelog/',
    ...articles.map(path => path.replace('docs//', 'docs/')),
  ]),
]
test('all routes share readable metadata and fit both themes and enlarged mobile text', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of paths) {
    await page.goto(path || './')
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('meta[charset]')).toHaveCount(1)
    await expect(page.locator('meta[name=viewport]')).toHaveCount(1)
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      new URL(path, project.url).href
    )
    // Parametrized from project.config.json: starter mode is noindex, an adapted site indexes.
    await expect(page.locator('meta[name=robots]')).toHaveAttribute(
      'content',
      project.template ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'
    )
    for (const width of [320, 768, 1440, 320]) {
      await page.setViewportSize({ width, height: 900 })
      for (const theme of ['light', 'dark']) {
        await page.evaluate(theme => {
          document.documentElement.dataset.theme = theme
        }, theme)
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${path} ${width} ${theme}`
        ).toBe(true)
      }
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `${path} enlarged: ${JSON.stringify(
        await page.evaluate(() =>
          [...document.querySelectorAll('body *')]
            .filter(el => {
              let p = el.parentElement
              while (p && p !== document.body) {
                if (['hidden', 'clip', 'auto', 'scroll'].includes(getComputedStyle(p).overflowX))
                  return false
                p = p.parentElement
              }
              const r = el.getBoundingClientRect()
              return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1)
            })
            .slice(0, 12)
            .map(el => ({
              tag: el.tagName,
              class: el.className,
              text: el.textContent?.slice(0, 55),
              right: el.getBoundingClientRect().right,
            }))
        )
      )}`
    ).toBe(true)
  }
})
test('Home, Examples and Docs share the title font pairing and actual preview', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  for (const path of ['', 'examples/', 'docs/getting-started/']) {
    await page.goto(path || './')
    if (!path) await expect(page.locator(`#demo ${project.skill}-demo`)).toBeVisible()
    const styles = await page.locator('h1').evaluate(el => ({
      primary: getComputedStyle(el).fontFamily,
      weight: getComputedStyle(el).fontWeight,
      accent: getComputedStyle(el.querySelector('.serif')!).fontFamily,
      style: getComputedStyle(el.querySelector('.serif')!).fontStyle,
    }))
    expect(styles.primary).toContain('Inter')
    expect(styles.weight).toBe('500')
    expect(styles.accent).toContain('Instrument Serif')
    expect(styles.style).toBe('italic')
  }
  expect(examples.length).toBeGreaterThan(0)
  for (const path of ['examples/', 'docs/guides/examples/']) {
    await page.goto(path)
    const previews = page.locator('[data-package-example]')
    await expect(previews).toHaveCount(examples.length)
    // Exercise the visitor's control, then verify each preview's own reset
    // without scrolling through an entire gallery of animated demos.
    await previews.first().locator('[data-preview-reset]').click()
    const states = await previews.evaluateAll(items =>
      items.map(item => {
        const id = item.getAttribute('data-package-example')!.slice('site/'.length)
        const content = () => item.querySelector('[data-preview-stage] > :not(style,script)')
        const before = content()
        const reset = item.querySelector<HTMLButtonElement>('[data-preview-reset]')
        const visible = !!before?.getClientRects().length
        reset?.click()
        const ready =
          !!reset?.getClientRects().length &&
          !before?.isConnected &&
          !!content()?.getClientRects().length
        return { id, visible, ready }
      })
    )
    expect(states, path).toEqual(examples.map(({ id }) => ({ id, visible: true, ready: true })))
    expect(errors, path).toEqual([])
  }
})
test('file tabs copy exact highlighted source and feedback resets independently', async ({
  page,
}) => {
  await recordClipboard(page)
  await page.goto('examples/')
  const section = page.locator('[data-package-example]').first()
  await section.getByText('Explore the code', { exact: true }).click()
  const viewer = section.locator('[data-code-files]:visible').first()
  for (const label of ['HTML', 'CSS', 'JavaScript', 'Complete file']) {
    await viewer.getByRole('tab', { name: label, exact: true }).click()
    const panel = viewer.getByRole('tabpanel', { name: label, exact: true })
    const text = await panel.locator('code').textContent()
    expect(await panel.locator('code span[style]').count()).toBeGreaterThan(2)
    const copy = panel.getByRole('button')
    await copy.click()
    expect(await lastCopied(page)).toBe(text)
    await expect(copy).toContainText('Copied!')
    await expect(copy).toContainText('Copy', { timeout: 4000 })
  }
})
test('every package example runs as split files and a complete document in both loading modes', async ({
  page,
  context,
}) => {
  test.setTimeout(120000)
  const errors: string[] = []
  const builds = {
    cdnScript: project.delivery.cdnScript,
    npmName: project.npmName,
    iife: await readBuild(`dist/browser/${project.skill}.global.js`, 'iife'),
    esm: null,
  }
  await page.goto('examples/')
  const example = await context.newPage()
  example.on('pageerror', error => errors.push(error.message))
  example.on('requestfailed', request => errors.push(request.url()))
  for (const { id } of examples) {
    for (const mode of ['cdn', 'esm']) {
      const panel = page.locator(
        `[data-package-example="site/${id}"] [data-package-code] [data-panel="${mode}"]`
      )
      const files = await panel.evaluate(root => {
        const source = (file: string) =>
          root.querySelector(`[data-panel="${file}"] code`)?.textContent ?? ''
        return {
          html: source('html'),
          javascript: source('javascript'),
          css: source('css'),
          complete: source('complete'),
        }
      })
      expect(files.html).toContain('./main.js')
      expect(files.javascript.trim()).not.toBe('')
      expect(files.complete).toContain('<!doctype html>')
      if (mode === 'esm') {
        // Resolve the published entry points from this package's own exports.
        const bundle = async (contents: string) => {
          const { outputFiles } = await build({
            stdin: { contents, resolveDir: process.cwd(), sourcefile: 'main.js' },
            bundle: true,
            write: false,
            format: 'esm',
            outfile: 'main.js',
          })
          const css = outputFiles.find(file => file.path.endsWith('.css'))?.text
          const script = outputFiles.find(file => file.path.endsWith('.js'))!.text
          return { css, script }
        }
        const module = /<script type="module">([\s\S]*?)<\/script>/
        const inline = files.complete.match(module)
        expect(inline, id).not.toBeNull()
        const split = await bundle(files.javascript)
        const complete = await bundle(inline![1]!)
        files.javascript = split.script
        files.complete = files.complete.replace(
          module,
          () => `<script type="module">${complete.script}</script>`
        )
        if (split.css)
          files.html = files.html.replace('</head>', () => `<style>${split.css}</style></head>`)
        if (complete.css)
          files.complete = files.complete.replace(
            '</head>',
            () => `<style>${complete.css}</style></head>`
          )
      }
      await example.unrouteAll()
      await routeExample(example, files, builds)
      for (const path of ['index.html', 'complete/index.html']) {
        await example.goto(`https://example.test/${path}`)
        await expect(example.locator('main')).toBeVisible()
        expect(errors, `${id} ${mode} ${path}`).toEqual([])
      }
    }
  }
  await example.close()
})
test('every native select uses the shared Select styling', async ({ page }) => {
  let total = 0
  for (const path of paths) {
    await page.goto(path || './')
    const styles = await page.locator('select').evaluateAll(els =>
      els.map(el => ({
        cursor: getComputedStyle(el).cursor,
        appearance: getComputedStyle(el).appearance,
      }))
    )
    total += styles.length
    for (const style of styles)
      expect(style, path).toEqual({ cursor: 'pointer', appearance: 'none' })
  }
  expect(total).toBeGreaterThan(0)
})
test('the package skill downloads unchanged from the footer and Examples', async ({
  page,
  request,
}) => {
  const source = await readFile(
    new URL(`../skills/${project.skill}/SKILL.md`, import.meta.url),
    'utf8'
  )
  for (const [path, scope] of [
    ['./', 'footer'],
    ['examples/', '.resources'],
  ]) {
    await page.goto(path)
    const link = page.locator(`${scope} a[download="SKILL.md"]`)
    await expect(link).toHaveAttribute('href', `${project.base}skills/${project.skill}/SKILL.md`)
    const response = await request.get(new URL(await link.getAttribute('href')!, page.url()).href)
    expect(response.ok()).toBe(true)
    expect(await response.text()).toBe(source)
  }
})
test('production Pagefind search returns meaningful links in a compact top drawer', async ({
  page,
}) => {
  await page.goto('docs/')
  await page.getByRole('button', { name: 'Search documentation', exact: true }).click()
  const input = page.getByRole('searchbox')
  // Every package site documents installation, whatever its article titles are.
  await input.fill('install')
  await expect(page.locator('a[href*="getting-started"]').last()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(input).not.toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Search documentation', exact: true })
  ).toBeFocused()
})
test('mobile menu closes without moving the background and keeps docs last', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./#how')
  const before = await page.evaluate(() => scrollY)
  const trigger = page.getByRole('button', { name: 'Open navigation menu' })
  await trigger.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  const links = page.getByRole('navigation', { name: 'Mobile navigation' }).locator('.menu-link')
  await expect(links.last()).toHaveText(/Docs/)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThanOrEqual(1)
})
test('no JavaScript preserves content, code, alternative installs and mobile navigation', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 900 },
  })
  const page = await context.newPage()
  await page.goto(new URL(project.base, test.info().project.use.baseURL as string).href)
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('code').filter({ hasText: 'pnpm add' })).toBeVisible()
  await page.locator('.menu-fallback summary').click()
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible()
  await context.close()
})
test('all pages pass automated accessibility checks in both themes', async ({ page }) => {
  test.setTimeout(120000)
  const axe = await readFile(
    new URL('../node_modules/axe-core/axe.min.js', import.meta.url),
    'utf8'
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of paths) {
    await page.goto(path || './')
    await page.addScriptTag({ content: axe })
    for (const theme of ['dark', 'light']) {
      await page.evaluate(async theme => {
        document.documentElement.dataset.theme = theme
        await document.fonts.ready
        await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})))
      }, theme)
      const violations = await page.evaluate(async () => {
        const result = await (window as any).axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] },
        })
        return result.violations.map((item: any) => ({
          id: item.id,
          nodes: item.nodes.map((n: any) => n.target),
        }))
      })
      expect(violations, `${path} ${theme}`).toEqual([])
    }
  }
})

test('highlighting has the same computed palette across all three routes', async ({ page }) => {
  for (const theme of ['dark', 'light']) {
    let reference: unknown
    for (const path of ['', 'examples/', 'docs/getting-started/']) {
      await page.goto(path || './')
      await page.evaluate(theme => {
        document.documentElement.dataset.theme = theme
      }, theme)
      if (path === 'examples/')
        await page
          .locator('[data-package-example]')
          .first()
          .getByText('Explore the code', { exact: true })
          .click()
      const code =
        path === 'examples/'
          ? page.locator('[data-code-files] pre[data-language=html]:visible').first()
          : path
            ? page.locator('main pre[data-language=html]:visible').first()
            : page.locator('#how pre[data-language=html]:visible').first()
      const colors = await code.evaluate(codeColors)
      for (const token of Object.values(colors)) expect(token.actual).toBe(token.expected)
      if (reference) expect(colors).toEqual(reference)
      else reference = colors
    }
  }
})
test('ToC follows the clicked section and anchors retain the 2.5rem header gap', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 500 })
  await page.goto('docs/getting-started/')
  const nav = page.locator('.desktop-toc').getByRole('navigation', { name: 'On this page' })
  // Use the article's second heading so adapted Getting started pages keep this check.
  const target = nav.getByRole('link').nth(1)
  const id = decodeURIComponent((await target.getAttribute('href'))!.split('#')[1])
  await target.click()
  await expect(target).toHaveAttribute('aria-current', 'location')
  const spacing = await page.locator(`[id="${id}"]`).evaluate(el => ({
    gap:
      el.getBoundingClientRect().top -
      document.querySelector('package-site-docs-header')!.getBoundingClientRect().bottom,
    expected: parseFloat(getComputedStyle(document.documentElement).fontSize) * 2.5,
  }))
  expect(Math.abs(spacing.gap - spacing.expected)).toBeLessThan(2)
})
