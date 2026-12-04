import { expect, test, type Page } from '@playwright/test'

/** The page itself never scrolls on desktop: long panels scroll inside themselves. */
async function fitsWindow(page: Page, label: string) {
  const d = await page.evaluate(() => ({
    v: document.documentElement.scrollHeight - window.innerHeight,
    h: document.documentElement.scrollWidth - window.innerWidth,
  }))
  expect(d.v, `${label}: no vertical page scroll`).toBeLessThanOrEqual(1)
  expect(d.h, `${label}: no horizontal page scroll`).toBeLessThanOrEqual(1)
}

for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
  test.describe(`desktop ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp, isMobile: false, hasTouch: false, deviceScaleFactor: 1 })
    const shot = (name: string) => `e2e-artifacts/desktop-${vp.width}-${name}.png`

    test('every screen fits the window and uses the width', async ({ page }) => {
      await page.goto('/?replaySeconds=8&intro=0&cards=0')
      await page.waitForTimeout(800)
      await fitsWindow(page, 'start')
      const begin = await page.getByRole('button', { name: 'Begin' }).boundingBox()
      expect(begin!.y + begin!.height, 'Begin is on screen').toBeLessThanOrEqual(vp.height)
      const form = await page.locator('.start > .card.stack').boundingBox()
      expect(form!.x + form!.width, 'content reaches the right side').toBeGreaterThan(vp.width * 0.85)
      await page.screenshot({ path: shot('1-start') })

      await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: 'Play: The Long Night' }).click()
      await fitsWindow(page, 'questions')
      await page.getByRole('button', { name: 'Make my plan' }).click()
      await expect(page.locator('svg.map')).toBeVisible()
      await page.waitForTimeout(400)
      await fitsWindow(page, 'replay')
      const map = await page.locator('svg.map').boundingBox()
      const pack = await page.locator('.replay > .defense-side').boundingBox()
      expect(map!.width, 'map stays readable').toBeGreaterThan(vp.width * 0.3)
      expect(pack!.x, 'the defense board sits beside the map').toBeGreaterThan(map!.x + map!.width - 1)
      // The game gets about 60-65% of the width, and every kit packet shows without scrolling.
      const share = pack!.width / (pack!.x + pack!.width - map!.x)
      expect(share, 'the game takes 60-65% of the width').toBeGreaterThan(0.57)
      expect(share).toBeLessThan(0.67)
      const bar = await page.locator('.packets').evaluate((el) => {
        const b = el.getBoundingClientRect()
        const hidden = [...el.querySelectorAll('.packet')].filter((p) => {
          const r = p.getBoundingClientRect()
          return r.left < b.left - 1 || r.right > b.right + 1 || r.bottom > b.bottom + 1
        }).length
        return { hidden, scroll: el.scrollWidth - el.clientWidth + el.scrollHeight - el.clientHeight }
      })
      expect(bar.hidden, 'every kit packet is visible').toBe(0)
      expect(bar.scroll, 'the packet bar does not scroll').toBeLessThanOrEqual(1)
      // The board fits the window; it scrolls inside, never the page.
      expect(pack!.y + pack!.height, 'the defense board is on screen').toBeLessThanOrEqual(vp.height + 1)
      await page.getByRole('button', { name: 'Play' }).click()
      await expect(page.locator('.dread-stage')).toHaveText('Terror', { timeout: 20_000 })
      await page.screenshot({ path: shot('2-replay-terror') })

      await page.getByRole('button', { name: 'See what happens' }).click()
      await page.waitForTimeout(1600)
      await fitsWindow(page, 'survived')
      await page.screenshot({ path: shot('3-survived') })

      await page.getByRole('button', { name: 'See my full plan' }).click()
      await page.waitForTimeout(800)
      await fitsWindow(page, 'plan')
      const cols = await Promise.all([1, 2, 3].map((n) => page.locator(`.plan-col-${n}`).boundingBox()))
      expect(cols[1]!.x, 'three columns side by side').toBeGreaterThan(cols[0]!.x + cols[0]!.width - 1)
      expect(cols[2]!.x).toBeGreaterThan(cols[1]!.x + cols[1]!.width - 1)
      await page.screenshot({ path: shot('4-plan') })

      // The brand in the header always leads home.
      await page.locator('.brand').click()
      await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible()
    })
  })
}
