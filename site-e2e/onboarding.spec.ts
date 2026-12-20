import { test, expect } from '@playwright/test'

test('compact Home initialization links to the actual complete starter files', async ({ page }) => {
  await page.goto('./')
  const card = page.locator('#how article').last()
  expect(await card.locator('pre code').first().textContent()).not.toContain('<!doctype')
  await card.getByRole('link', { name: 'Copy complete working files' }).click()
  // One viewer per loading mode when a CDN is configured; only the active one is visible.
  await expect(page).toHaveURL(/#working-starter-files$/)
  const starter = page.locator('#working-starter-files ~ [data-package-example]').first()
  await starter.locator('summary').click()
  const viewer = starter.locator('[data-code-files]:visible').first()
  await expect(viewer).toBeVisible()
  await viewer.getByRole('tab', { name: 'Complete file', exact: true }).click()
  await expect(viewer.getByRole('tabpanel', { name: 'Complete file', exact: true })).toContainText(
    '<!doctype html>'
  )
})
