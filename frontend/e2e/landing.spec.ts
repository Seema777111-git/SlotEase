import { expect, test } from '@playwright/test'

test('homepage explains the product and its links work', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Bookings that never clash.' })).toBeVisible()

  // Hero carousel: picking a business type shows its booking page link.
  await page.getByRole('button', { name: 'Physio' }).click()
  await expect(page.getByRole('button', { name: 'Physio' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('link', { name: 'See a booking page' }).first()).toHaveAttribute('href', '/flexphysio')

  // FAQ opens one answer at a time.
  const q = page.getByRole('button', { name: 'Can customers pay online?' })
  await q.click()
  await expect(q).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('They pay at the visit')).toBeVisible()

  await expect(page.getByText('₹499', { exact: false }).first()).toBeVisible()
  await page.getByRole('link', { name: 'Open the demo dashboard' }).click()
  await expect(page).toHaveURL(/\/dashboard$/) // demo link logs straight in
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
})

test('start buttons lead to sign-up', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register')
  await page.getByRole('link', { name: /Start: create your booking page/ }).click()
  await expect(page).toHaveURL(/\/register$/)
})
