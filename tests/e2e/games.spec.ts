import { expect, test } from '@playwright/test'

test("The Long Night: a choice card appears under the map; the storm keeps moving while you choose", async ({ page }) => {
  await page.goto("/?replaySeconds=20&intro=0")
  await page.getByRole("button", { name: "Begin" }).click()
  await expect(page.getByRole("heading", { name: "Choose your nightmare" })).toBeVisible()
  await page.getByRole("button", { name: "Play: The Long Night" }).click()
  await page.getByRole("button", { name: "Skip: typical family" }).click()
  await expect(page.getByRole("heading", { name: "How to play" })).toBeVisible()
  await expect(page.locator(".ytile")).toHaveCount(40)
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

test("Duppy Defense: plant the right kit item in a ghost's row and it stops the ghost; the wrong one gets knocked over", async ({ page }) => {
  await page.goto("/?replaySeconds=40&intro=0&cards=0")
  // Gentle mode writes the answer under each ghost, so the test can read it.
  await page.getByRole("checkbox", { name: /Gentle mode/ }).check()
  await page.getByRole("button", { name: "Begin" }).click()
  await page.getByRole("button", { name: "Play: The Long Night" }).click()
  await page.getByRole("button", { name: "Skip: typical family" }).click()
  await expect(page.locator(".ytile")).toHaveCount(40)
  await expect(page.locator(".packet").first()).toBeVisible()
  await page.getByRole("button", { name: "Play", exact: true }).click()
  const ghost = page.locator(".dg").first()
  await expect(ghost).toBeVisible({ timeout: 15_000 })
  await page.getByRole("button", { name: "Pause" }).click()
  const answer = (await ghost.locator(".dg-hint").innerText()).trim()
  // Find the ghost's row from where it is drawn.
  const gy = (await ghost.boundingBox())!.y + (await ghost.boundingBox())!.height / 2
  let row = 0
  for (let r = 0; r < 5; r++) {
    const b = (await page.locator(".ytile").nth(r * 8).boundingBox())!
    if (gy >= b.y && gy <= b.y + b.height) row = r
  }
  // A useless item further out gets knocked over; the right one nearer the house stops the ghost.
  await page.locator(".packet").filter({ hasNotText: answer }).first().click()
  await page.locator(".ytile").nth(row * 8 + 5).click()
  await page.locator(".packet", { hasText: answer }).click()
  await page.locator(".ytile").nth(row * 8 + 1).click()
  await expect(page.locator(".ytile .ward")).toHaveCount(2)
  await page.screenshot({ path: "e2e-artifacts/defense.png" })
  for (const theme of ["beach", "rainforest", "harbour", "hills", "village"]) {
    await page.getByRole("combobox", { name: "Yard" }).selectOption(theme)
    await page.screenshot({ path: `e2e-artifacts/yard-${theme}.png` })
  }
  await page.getByRole("button", { name: "Play", exact: true }).click()
  await expect(page.locator(".def-score")).toContainText("Stopped 1", { timeout: 20_000 })
  await expect(page.locator(".household")).toContainText("Must-haves 1 of")
})


test.describe('desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 })
  test('Duppy Defense: drag a packet onto a green tile in front of its ghost and it is planted there', async ({ page }) => {
    await page.goto('/?replaySeconds=60&intro=0&cards=0')
    await page.getByRole('button', { name: 'Begin' }).click()
    await page.getByRole('button', { name: 'Play: The Long Night' }).click()
    await page.getByRole('button', { name: 'Skip: typical family' }).click()
    await expect(page.locator('.ytile')).toHaveCount(40)
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    const ghost = page.locator('.dg').first()
    await expect(ghost).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: 'Pause' }).click()
    const answer = (await ghost.locator('.dg-hint').innerText()).trim()
    const from = (await page.locator('.packet.needed', { hasText: answer }).boundingBox())!
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(from.x + from.width / 2 + 24, from.y + from.height / 2 + 24, { steps: 4 })
    // While dragging, the tiles in front of the ghost turn green.
    const target = page.locator('.ytile.match').first()
    await expect(target).toBeVisible()
    const to = (await target.boundingBox())!
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 })
    await expect(target).toHaveClass(/\bdrop\b/)
    await page.screenshot({ path: 'e2e-artifacts/defense-drag.png' })
    await page.mouse.up()
    await expect(page.locator('.ytile .ward')).toHaveCount(1)
    await expect(page.locator('.yard-note')).toContainText(`${answer} planted`)
  })
})

test("Grab & Go: tap things as they float past; the bag fills and the score shows what was left behind", async ({ page }) => {
  await page.goto('/?intro=0')
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: 'Play: Grab & Go' }).click()
  await page.getByRole('button', { name: 'Skip: typical family' }).click()
  await page.getByRole('button', { name: 'Start grabbing' }).click()
  const floater = page.locator('.floater').first()
  await expect(floater).toBeVisible({ timeout: 5_000 })
  // Floaters drift, so they are never "stable" for Playwright: click where it is now.
  await floater.click({ force: true })
  await expect(page.locator('.game-hud')).toContainText('Bag 1 of')
  await page.screenshot({ path: 'e2e-artifacts/games-grab.png' })
  await page.getByRole('button', { name: 'See what happens' }).click()
  await expect(page.getByRole('heading', { name: /Storm score \d+ of 100/ })).toBeVisible()
  await expect(page.getByText(/You grabbed \d+ of \d+ must-haves/)).toBeVisible()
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
