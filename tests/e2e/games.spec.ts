import { expect, test } from '@playwright/test'

test("The Long Night: a choice card appears under the map; the storm keeps moving while you choose", async ({ page }) => {
  await page.goto("/?replaySeconds=20&intro=0")
  await page.getByRole("button", { name: "Begin" }).click()
  await expect(page.getByRole("heading", { name: "Choose your nightmare" })).toBeVisible()
  await page.getByRole("button", { name: "Play: The Long Night" }).click()
  await page.getByRole("button", { name: "Skip: typical family" }).click()
  await expect(page.getByRole("heading", { name: "How to play" })).toBeVisible()
  // Typical family: 2 adults and 1 child are the team; 14 jobs, the car, and 3 traps on Normal.
  await expect(page.locator(".crew-member")).toHaveCount(3)
  await expect(page.locator(".task")).toHaveCount(18)
  await page.getByRole("button", { name: "Play", exact: true }).click()
  await expect(page.getByRole("heading", { name: "How to play" })).toHaveCount(0)
  const card = page.locator(".choice-card")
  await expect(card).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  const hud = await page.locator(".hud .muted").innerText()
  await card.locator(".choice").first().click()
  await expect(card.locator(".choice.right, .choice.trap")).toHaveCount(1)
  await page.waitForTimeout(700)
  expect(await page.locator(".hud .muted").innerText(), "storm keeps moving").not.toBe(hud)
  await page.screenshot({ path: "e2e-artifacts/games-card.png" })
})

test("Hold the House: a job takes a person and hours, then gives its supplies; full hands say so", async ({ page }) => {
  await page.goto("/?replaySeconds=40&intro=0&cards=0")
  await page.getByRole("button", { name: "Begin" }).click()
  await page.getByRole("button", { name: "Play: The Long Night" }).click()
  await page.getByRole("button", { name: "Skip: typical family" }).click()
  // Jobs can be planned before Play: the fastest free adult takes the food run.
  await page.getByRole("button", { name: /^Buy food that keeps/ }).click()
  await expect(page.getByRole("button", { name: /^Buy food that keeps/ })).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator(".house-status")).toContainText("Adult 1 started: Buy food that keeps")
  await page.getByRole("button", { name: /^Hardware store/ }).click()
  // Both adults are out; the child cannot go to a shop.
  await page.getByRole("button", { name: /^Pharmacy/ }).click()
  await expect(page.locator(".house-status")).toHaveText("Everyone who can do this is busy.")
  // The child can do light jobs.
  await page.getByRole("button", { name: /^Find and test the radio/ }).click()
  await expect(page.locator(".crew-member.busy")).toHaveCount(3)
  await page.getByRole("button", { name: "Play", exact: true }).click()
  await expect(page.getByRole("button", { name: /^Find and test the radio/ })).toHaveClass(/done/, { timeout: 15_000 })
  await expect(page.locator(".household")).toContainText("Must-haves 1 of")
  await page.screenshot({ path: "e2e-artifacts/house-board.png" })
})


test("Duppy's Bag: place, rotate, remove and zip to a score", async ({ page }) => {
  await page.goto('/?intro=0')
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: "Play: Duppy's Bag" }).click()
  await page.getByRole('button', { name: 'Skip: typical family' }).click()
  await page.getByRole('button', { name: 'Start packing' }).click()
  await expect(page.getByText('0 of 16 spaces used')).toBeVisible()
  // Water is 2 x 2: it fits at the top left.
  await page.getByRole('button', { name: /^Drinking water/ }).click()
  await page.getByRole('button', { name: 'Space 1, 1', exact: true }).click()
  await expect(page.getByText('4 of 16 spaces used')).toBeVisible()
  // Flashlights are 1 x 2; rotated they are 2 x 1 and fit beside the water.
  await page.getByRole('button', { name: /^Flashlights/ }).click()
  await page.getByRole('button', { name: 'Rotate' }).click()
  await page.getByRole('button', { name: 'Space 3, 1', exact: true }).click()
  await expect(page.getByText('6 of 16 spaces used')).toBeVisible()
  // Blankets are 2 x 2: at the right edge they stick out of the bag.
  await page.getByRole("button", { name: /^Blankets/ }).click()
  await page.getByRole("button", { name: "Space 4, 3", exact: true }).click()
  await expect(page.getByText('It does not fit there', { exact: false })).toBeVisible()
  await page.screenshot({ path: 'e2e-artifacts/games-bag.png' })
  // Take the water out again.
  await page.getByRole('button', { name: 'Take out: Drinking water' }).click()
  await expect(page.getByText('2 of 16 spaces used')).toBeVisible()
  await page.getByRole('button', { name: 'Zip the bag' }).click()
  await expect(page.getByRole('heading', { name: /Storm score \d+ of 100/ })).toBeVisible()
  await expect(page.getByText('Left behind')).toBeVisible()
})

test('Flood Run: move with the keys; the water ends the run if you stand still', async ({ page }) => {
  await page.goto('/?intro=0')
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('radio', { name: /Duppy/ }).check({ force: true })
  await page.getByRole('button', { name: 'Play: Flood Run' }).click()
  await page.getByRole('button', { name: 'Leave the house' }).click()
  await expect(page.locator('.flood-stats output')).toHaveText('0')
  // Screen readers get the four squares around the player in words, and the distance to the shelter.
  await expect(page.locator('.flood-layout [aria-live]')).toContainText(/North: .+\. East: .+\. South: .+\. West: .+\./)
  await expect(page.locator('.flood-layout [aria-live]')).toContainText(/The shelter is \d+ squares away/)
  for (const k of ['ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowUp']) await page.keyboard.press(k)
  const steps = Number((await page.locator('.flood-stats output').innerText()).replace(/\D/g, ''))
  expect(steps).toBeGreaterThan(0)
  await page.screenshot({ path: 'e2e-artifacts/games-flood.png' })
  await expect(page.getByRole('heading', { name: /Storm score \d+ of 100/ })).toBeVisible({ timeout: 80_000 })
})
