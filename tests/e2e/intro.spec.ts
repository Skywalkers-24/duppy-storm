import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('intro plays first, tells the story and leads to the start screen', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Enter if you dare' })).toBeVisible()
  await expect(page.locator('.intro-story p')).toHaveCount(1)
  await page.waitForTimeout(3500)
  await expect(page.locator('.intro-story p')).toHaveCount(2)
  await page.screenshot({ path: 'e2e-artifacts/0-intro.png' })
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
  await page.getByRole('button', { name: 'Enter if you dare' }).click()
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible({ timeout: 5000 })
  // Seen once this session: a reload goes straight to the start screen.
  await page.reload()
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible()
})

test('intro in calm mode shows the whole story and never flashes', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('checkbox', { name: /Calm mode/ }).check()
  await expect(page.locator('.intro-story p')).toHaveCount(4)
  const flashes: number[] = []
  for (let i = 0; i < 16; i++) {
    flashes.push(await page.locator('.fx-flash').evaluate((el) => Number(getComputedStyle(el).opacity)))
    await page.waitForTimeout(250)
  }
  expect(Math.max(...flashes)).toBe(0)
  await page.getByRole('button', { name: 'Enter quietly' }).click()
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible()
})

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 })
  test('intro fits the window', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(800)
    const d = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    expect(d).toBeLessThanOrEqual(1)
    const btn = await page.getByRole('button', { name: 'Enter if you dare' }).boundingBox()
    expect(btn!.y + btn!.height).toBeLessThanOrEqual(720)
    await page.waitForTimeout(10000)
    await page.screenshot({ path: 'e2e-artifacts/desktop-0-intro.png' })
  })
})
