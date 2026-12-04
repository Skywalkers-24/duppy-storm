import { expect, test } from '@playwright/test'

test('every storm is open, listed from weakest to strongest', async ({ page }) => {
  await page.goto('/?intro=0')
  const cards = page.locator('.storm-card')
  await expect(cards).toHaveCount(5)
  await expect(cards.first()).toContainText('Beryl')
  await expect(page.locator('.storm-card.locked')).toHaveCount(0)
  await page.getByRole('radio', { name: /Dorian/ }).check({ force: true })
  await expect(page.locator('.storm-card.selected')).toContainText('Dorian')
})

test("The Long Night: live meters, and the shelter-or-evacuate call", async ({ page }) => {
  await page.goto("/?replaySeconds=24&intro=0")
  await page.getByRole("button", { name: "Begin" }).click()
  await page.getByRole("button", { name: "Play: The Long Night" }).click()
  await page.getByRole("button", { name: "Skip: typical family" }).click()
  await expect(page.locator(".meters meter")).toHaveCount(4)
  await page.getByRole("button", { name: "Play", exact: true }).click()
  await expect(page.getByRole("heading", { name: /Radio bulletin/ })).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: "e2e-artifacts/features-shelter.png" })
  await page.getByRole("button", { name: /Evacuate/ }).click()
  await expect(page.getByText("You evacuated to a public shelter.")).toBeVisible()
  await expect(page.locator(".household")).toContainText(/Bag \d+ of 5/)
  await page.getByRole("button", { name: "See what happens" }).click()
  await expect(page.locator(".final-meters")).toContainText("Shelter")
})

test('every ghost names the kit item that stops it, and that packet glows', async ({ page }) => {
  await page.goto('/?intro=0&cards=0&replaySeconds=30')
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: 'Play: The Long Night' }).click()
  await page.getByRole('button', { name: 'Skip: typical family' }).click()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  const hint = page.locator('.dg .dg-hint').first()
  await expect(hint).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Pause' }).click()
  const answer = (await hint.innerText()).trim()
  await expect(page.locator('.packet.needed', { hasText: answer })).toBeVisible()
})

test('Random household makes a new plan and opens the game', async ({ page }) => {
  await page.goto('/?intro=0&cards=0')
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: 'Play: The Long Night' }).click()
  await page.getByRole('button', { name: 'Random household' }).click()
  await expect(page.locator('.household')).toContainText(/\d+ people/)
  await expect(page.locator('svg.map')).toBeVisible()
})

test("The Flood Run map is drawn as a village", async ({ page }) => {
  await page.goto('/?intro=0')
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: 'Play: Flood Run' }).click()
  await page.getByRole('button', { name: 'Leave the house' }).click()
  await expect(page.locator('.flood-map .tile-svg').first()).toBeVisible()
  await expect(page.locator('.flood-map .you')).toHaveCount(1)
  await expect(page.locator('.flood-map .can-go').first()).toBeVisible()
  // Tap the shelter: the family walks there on its own, one step at a time.
  await page.locator('.flood-map .t-shelter').click()
  // Either the family arrives (the score shows) or it is still walking with several steps taken.
  await expect
    .poll(async () => (await page.locator('#fr-h').count()) > 0 || Number(((await page.locator('.flood-stats output').textContent()) ?? '').replace(/\D/g, '')) > 2, { timeout: 10_000 })
    .toBe(true)
  await page.screenshot({ path: 'e2e-artifacts/features-flood.png' })
})

test("The Long Night: a ghost nobody stops gets in, and says what went wrong", async ({ page }) => {
  await page.goto("/?replaySeconds=8&intro=0&cards=0")
  await page.getByRole("button", { name: "Begin" }).click()
  await page.getByRole("button", { name: "Play: The Long Night" }).click()
  await page.getByRole("button", { name: "Skip: typical family" }).click()
  await page.getByRole("button", { name: "Play", exact: true }).click()
  await expect(page.locator(".def-score")).toContainText(/Got in [1-9]/, { timeout: 15_000 })
  await expect(page.locator(".surprise.bad")).toBeVisible()
})
