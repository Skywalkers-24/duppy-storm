import { expect, test } from '@playwright/test'

// Desktop browser, not the phone profile used elsewhere.
test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 })

const shot = (name: string) => `e2e-artifacts/desktop-${name}.png`

test('desktop layout uses the width on every screen', async ({ page }) => {
  await page.goto('/?replaySeconds=8')
  await page.waitForTimeout(800)
  const formBox = await page.locator('.start > .card.stack').boundingBox()
  const heroBox = await page.locator('.start > .hero').boundingBox()
  expect(formBox!.x, 'choices sit to the right of the story').toBeGreaterThan(heroBox!.x + heroBox!.width - 1)
  await page.screenshot({ path: shot('1-start') })

  await page.getByRole('button', { name: 'Begin' }).click()
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Make my plan' }).click()
  await expect(page.locator('svg.map')).toBeVisible()
  const map = await page.locator('svg.map').boundingBox()
  const pack = await page.locator('.replay > .card').boundingBox()
  expect(map!.width, 'map is large').toBeGreaterThan(600)
  expect(pack!.x, 'packing sits beside the map').toBeGreaterThan(map!.x + map!.width - 1)
  expect(pack!.y, 'packing is visible without scrolling').toBeLessThan(900)
  await page.getByRole('button', { name: 'Play' }).click()
  await page.getByRole('button', { name: /Drinking water/ }).click()
  await expect(page.locator('.dread-stage')).toHaveText('Terror', { timeout: 20_000 })
  await page.screenshot({ path: shot('2-replay-terror') })

  await page.getByRole('button', { name: 'See what happens' }).click()
  await page.waitForTimeout(1600)
  await page.screenshot({ path: shot('3-survived') })
  await page.getByRole('button', { name: 'See my full plan' }).click()
  await page.waitForTimeout(800)
  const groups = page.locator('.plan .group')
  const first = await groups.nth(0).boundingBox()
  const second = await groups.nth(1).boundingBox()
  expect(second!.y, 'kit groups share a row').toBeLessThan(first!.y + 5)
  await page.screenshot({ path: shot('4-plan'), fullPage: true })

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})
