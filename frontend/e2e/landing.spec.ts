import { expect, test } from '@playwright/test'

test('homepage explains the product and its links work', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'SlotEase' })).toBeVisible()
  await expect(page.getByRole('img', { name: /departure board showing/ })).toBeVisible()

  // The live slot: book once, then a second press is refused.
  const slot = page.locator('button.lp-slot')
  await slot.click()
  await expect(page.getByRole('heading', { name: 'This slot is taken.' })).toBeVisible()
  await slot.click()
  await expect(slot).toContainText('This slot was just booked')

  await expect(page.getByText('₹499', { exact: false }).first()).toBeVisible()
  await page.getByRole('link', { name: 'Try the demo' }).first().click()
  await expect(page).toHaveURL(/\/dashboard$/) // demo link logs straight in
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
})

test('start buttons lead to sign-up', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Start: create your booking page/ }).click()
  await expect(page).toHaveURL(/\/register$/)
})
