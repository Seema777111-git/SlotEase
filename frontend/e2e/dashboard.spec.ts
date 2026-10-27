import { expect, test, type Page } from '@playwright/test'

async function loginAsDemo(page: Page) {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Open the demo dashboard' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
}

test('dashboard is behind login', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/)
})

test('wrong password shows a clear error', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill('demo@slotease.app')
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Email or password is incorrect')
})

test('owner sees today and the session survives a reload', async ({ page }) => {
  await loginAsDemo(page)
  await expect(page.getByText('Bookings today')).toBeVisible()
  await expect(page.getByRole('figure', { name: "Today's timeline" })).toBeVisible()
  await page.screenshot({ path: `test-results/today-${test.info().project.name}.png`, fullPage: true })

  await page.reload() // access token is only in memory: the refresh cookie must restore it
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
})

test('owner marks a past booking done and can undo it', async ({ page }) => {
  await loginAsDemo(page)
  await page.getByRole('button', { name: 'Previous day' }).click() // yesterday: every booking is in the past
  await page.getByRole('button', { name: 'Next day' }).click()
  // Today: find a booked row whose time has started (Done enabled)
  const done = page.getByRole('button', { name: 'Done' }).and(page.locator(':enabled')).first()
  test.skip((await done.count()) === 0, 'no started booking left today to mark')
  const row = page.locator('li').filter({ has: done })
  await done.click()
  await expect(row.getByText('Completed')).toBeVisible()
  await row.getByRole('button', { name: 'Undo' }).click()
  await expect(row.getByText('Booked')).toBeVisible()
})

test('day switcher moves between days', async ({ page }) => {
  await loginAsDemo(page)
  await page.getByRole('button', { name: 'Next day' }).click()
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Today')
  await page.getByRole('button', { name: 'Today', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
})

test('log out ends the session', async ({ page }) => {
  await loginAsDemo(page)
  if (test.info().project.name === 'phone') await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('button', { name: /Log out/ }).last().click()
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login/)
})
