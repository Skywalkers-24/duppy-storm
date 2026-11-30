import { expect, test } from '@playwright/test'

for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
  test(`Flood Run fits a ${vp.width}x${vp.height} window with the map and side panel side by side`, async ({ page }) => {
    await page.setViewportSize(vp)
    await page.goto('/?intro=0')
    await page.getByRole('button', { name: 'Begin' }).click()
    await page.getByRole('button', { name: 'Play: Flood Run' }).click()
    await page.getByRole('button', { name: 'Leave the house' }).click()
    await expect(page.locator('.flood-status')).toBeVisible()
    const over = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    expect(over, 'no page scroll').toBeLessThanOrEqual(1)
    const map = await page.locator('.flood-map').boundingBox()
    const side = await page.locator('.flood-side').boundingBox()
    expect(side!.x).toBeGreaterThan(map!.x + map!.width - 1)
    await page.screenshot({ path: `e2e-artifacts/desktop-${vp.width}-flood.png` })
  })
}
