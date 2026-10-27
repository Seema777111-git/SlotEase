import { expect, test } from '@playwright/test'

test('a new owner sets up services, hours with breaks and branding, and customers see it', async ({ page }) => {
  const id = `${Date.now()}${test.info().project.name}`
  await page.goto('/register')
  await page.getByLabel('Business name').fill(`Test Clinic ${id}`)
  await page.getByLabel('Business phone').fill('9876500000')
  await page.getByLabel('Your email').fill(`owner${id}@test.in`)
  await page.getByLabel('Password').fill('test-pass-1')
  await page.getByRole('button', { name: 'Create booking page' }).click()
  await expect(page).toHaveURL(/\/dashboard\/services$/)
  await expect(page.getByText('No services yet.')).toBeVisible()

  // Services: add two, edit one, hide one
  for (const [name, price] of [['General Consultation', '400'], ['Follow-up Visit', '200']]) {
    await page.getByRole('button', { name: /Add (your first )?service/ }).first().click()
    await page.getByLabel('Service name').fill(name)
    await page.getByLabel('Price (₹)').fill(price)
    await page.getByRole('button', { name: 'Add service', exact: true }).last().click()
    await expect(page.getByText(name, { exact: true })).toBeVisible()
  }
  const followUp = page.locator('li').filter({ hasText: 'Follow-up Visit' })
  await followUp.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Price (₹)').fill('250')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li').filter({ hasText: 'Follow-up Visit' })).toContainText('₹250')
  await page.locator('li').filter({ hasText: 'Follow-up Visit' }).getByRole('button', { name: 'Hide' }).click()
  await expect(page.getByText('hidden from customers')).toBeVisible()

  // Hours: clinic preset = lunch + evening break
  await page.goto('/dashboard/hours')
  await page.getByRole('button', { name: 'Clinic' }).click()
  await page.getByRole('button', { name: 'Save hours' }).click()
  await expect(page.getByRole('status')).toHaveText('Saved')

  // A broken session is caught before saving
  await page.getByLabel('Monday session 2 opens').fill('12:00')
  await expect(page.getByRole('alert')).toContainText('overlap')
  await expect(page.getByRole('button', { name: 'Save hours' })).toBeDisabled()
  await page.reload()

  // Branding
  await page.goto('/dashboard/settings')
  await page.getByLabel('Brand colour').fill('#0e7490')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('status')).toHaveText('Saved')
  await page.screenshot({ path: `test-results/settings-${test.info().project.name}.png`, fullPage: true })

  // The public page shows only the visible service and uses the new colour
  const slug = (await page.getByLabel('Link name').inputValue()).trim()
  await page.goto(`/${slug}`)
  await expect(page.getByRole('radio', { name: /General Consultation/ })).toBeVisible()
  await expect(page.getByRole('radio', { name: /Follow-up Visit/ })).toHaveCount(0)
  const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())
  expect(accent.toUpperCase()).toBe('#0E7490')
})

test('owner screens render for the demo business', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Open the demo dashboard' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  for (const [path, heading] of [['week', 'Week'], ['stats', 'Stats'], ['services', 'Services'], ['hours', 'Working hours'], ['settings', 'Settings']]) {
    await page.goto(`/dashboard/${path}`)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await page.screenshot({ path: `test-results/${path}-${test.info().project.name}.png`, fullPage: true })
  }
  await page.goto('/dashboard/stats')
  await expect(page.getByRole('img', { name: /Bookings per day/ })).toBeVisible()
})
