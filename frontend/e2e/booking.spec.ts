import { expect, test, type Page } from '@playwright/test'

async function chooseFirstSlot(page: Page, service: string) {
  await page.goto('/glow-salon')
  await page.getByRole('radio', { name: new RegExp(`^${service.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }).click()
  const firstSlot = page.locator('fieldset button').first()
  await expect(firstSlot).toBeVisible()
  const label = (await firstSlot.textContent())?.trim()
  await firstSlot.click()
  return label
}

async function fillDetails(page: Page, name: string, phone: string) {
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Phone').fill(phone)
}

test('a customer books a slot and gets a booking ID', async ({ page }) => {
  // Each device books its own service so parallel projects never race each other.
  await chooseFirstSlot(page, test.info().project.name === 'phone' ? 'Threading' : 'Beard Trim')
  await fillDetails(page, 'E2E Customer', '98765 01234')
  const confirm = page.getByRole('button', { name: 'Confirm booking' })
  await expect(confirm).toBeEnabled()
  await confirm.click()

  await expect(page.getByRole('heading', { name: "You're booked" })).toBeVisible()
  await expect(page.getByText(/^APT-\d{8}-\d{4}$/)).toBeVisible()
  const wa = page.getByRole('link', { name: /WhatsApp/ })
  await expect(wa).toHaveAttribute('href', /^https:\/\/wa\.me\/919876543210\?text=/)
  await page.screenshot({ path: `test-results/booked-${test.info().project.name}.png`, fullPage: true })
})

test('confirm stays disabled until the form is complete', async ({ page }) => {
  await page.goto('/glow-salon')
  await expect(page.getByRole('button', { name: 'Confirm booking' })).toBeDisabled()
  await expect(page.getByText('Choose a service first.')).toBeVisible()
})

test('when someone takes the slot first, the customer is told and can pick again', async ({ browser }) => {
  const a = await browser.newPage()
  const b = await browser.newPage()
  const labelA = await chooseFirstSlot(a, 'Facial')
  const labelB = await chooseFirstSlot(b, 'Facial')
  expect(labelA).toBe(labelB) // both looking at the same free time
  await fillDetails(a, 'First Phone', '9000011111')
  await fillDetails(b, 'Second Phone', '9000022222')

  await a.getByRole('button', { name: 'Confirm booking' }).click()
  await expect(a.getByRole('heading', { name: "You're booked" })).toBeVisible()

  await b.getByRole('button', { name: 'Confirm booking' }).click()
  await expect(b.getByRole('alert')).toContainText('Someone just booked that time')
  await expect(b.getByRole('button', { name: 'Confirm booking' })).toBeDisabled() // slot cleared
  await expect(b.locator('fieldset button').first()).not.toHaveText(labelA!) // list refreshed
})

test('an unknown booking link shows a friendly page', async ({ page }) => {
  await page.goto('/no-such-salon')
  await expect(page.getByRole('heading', { name: "We couldn't find this booking page" })).toBeVisible()
})
