import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function audit(page: Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  const summary = serious.map((v) => `${v.id} (${v.nodes.length}): ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary, `${name} accessibility`).toEqual([])
}

for (const [name, path] of [['landing', '/'], ['booking', '/glow-salon'], ['login', '/login'], ['register', '/register'], ['not found', '/nope-nope']]) {
  test(`no serious accessibility issues: ${name}`, async ({ page }) => {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await audit(page, name)
  })
}

test('no serious accessibility issues: owner screens', async ({ page }) => {
  await page.goto('/login?demo=1')
  await expect(page).toHaveURL(/\/dashboard$/)
  for (const path of ['', '/week', '/stats', '/services', '/hours', '/settings']) {
    await page.goto(`/dashboard${path}`)
    await page.waitForLoadState('networkidle')
    await audit(page, `dashboard${path || ' today'}`)
  }
})
