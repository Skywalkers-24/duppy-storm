import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('the intro opens the site on every load, shows the whole story at once, and leads to the start screen', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Enter if you dare' })).toBeVisible()
  await expect(page.locator('.intro-story p')).toHaveCount(4)
  await page.screenshot({ path: 'e2e-artifacts/0-intro.png' })
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
  await page.getByRole('button', { name: 'Enter if you dare' }).click()
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible({ timeout: 6000 })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Enter if you dare' })).toBeVisible()
})

test('intro in gentle mode never flashes', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('checkbox', { name: /Gentle mode/ }).check()
  const flashes: number[] = []
  for (let i = 0; i < 16; i++) {
    flashes.push(await page.locator('.fx-flash').evaluate((el) => Number(getComputedStyle(el).opacity)))
    await page.waitForTimeout(250)
  }
  expect(Math.max(...flashes)).toBe(0)
  await page.getByRole('button', { name: 'Enter quietly' }).click()
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible()
})

test('with ?intro=0 a refresh keeps you on the screen you were on, and the intro can be watched again', async ({ page }) => {
  await page.goto('/?intro=0')
  await page.getByRole('button', { name: 'Begin' }).click()
  await expect(page.getByRole('heading', { name: 'Choose your nightmare' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Choose your nightmare' })).toBeVisible()
  await page.locator('.brand').click()
  await page.getByRole('button', { name: 'Watch the intro again' }).click()
  await expect(page.getByRole('button', { name: 'Enter if you dare' })).toBeVisible()
})

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 })
  test('intro and start fit the window; Begin sits at the bottom of the choices card', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(600)
    const d = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    expect(d).toBeLessThanOrEqual(1)
    await page.screenshot({ path: 'e2e-artifacts/desktop-0-intro.png' })
    await page.getByRole('button', { name: 'Enter quietly' }).click()
    await page.waitForTimeout(600)
    const card = await page.locator('.start > .card.stack').boundingBox()
    const begin = await page.getByRole('button', { name: 'Begin' }).boundingBox()
    expect(begin!.y + begin!.height).toBeLessThanOrEqual(card!.y + card!.height)
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: 'e2e-artifacts/desktop-start.png' })
  })
})

test("every tap makes a small spooky sound, more quietly in gentle mode, and none with Sound off", async ({ page }) => {
  await page.goto("/?intro=0")
  const count = () => page.evaluate(() => Number(document.documentElement.dataset.uiSounds ?? 0))
  await page.getByRole("button", { name: "Begin" }).click()
  await page.getByRole("radio", { name: /Easy/ }).check({ force: true })
  expect(await count()).toBeGreaterThanOrEqual(2)
  await page.getByRole("checkbox", { name: /Gentle mode/ }).check()
  const before = await count()
  await page.getByRole("radio", { name: /Normal/ }).check({ force: true })
  expect(await count()).toBeGreaterThan(before)
  // The header Sound switch turns every sound off.
  await page.getByRole("button", { name: "Sound", exact: true }).click()
  await expect(page.getByRole("button", { name: "Sound", exact: true })).toHaveAttribute("aria-pressed", "false")
  const muted = await count()
  await page.getByRole("radio", { name: /Easy/ }).check({ force: true })
  expect(await count()).toBe(muted)
})
