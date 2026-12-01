import { expect, test, type Page } from '@playwright/test'

/** Every <img> on the page has loaded a real picture (no broken-image boxes). */
async function noBrokenImages(page: Page, label: string) {
  const broken = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img')]
    // Lazy images off screen never load on their own: load them now, and never wait more than 5 s.
    for (const i of imgs) i.loading = 'eager'
    const settle = (i: HTMLImageElement) => (i.complete ? Promise.resolve() : new Promise<void>((r) => { i.addEventListener('load', () => r(), { once: true }); i.addEventListener('error', () => r(), { once: true }) }))
    await Promise.race([Promise.all(imgs.map(settle)), new Promise((r) => setTimeout(r, 5000))])
    return imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src'))
  })
  expect(broken, `broken images on ${label}`).toEqual([])
}

test('no broken images on any screen, for a household that needs every kit item', async ({ page }) => {
  await page.goto('/?intro=0&replaySeconds=6')
  await noBrokenImages(page, 'start')
  await page.getByRole('button', { name: 'Begin' }).click()
  await noBrokenImages(page, 'games')
  await page.getByRole('button', { name: 'Play: The Long Night' }).click()
  for (const who of ['Babies under 2', 'Older adults (65+)', 'Pets']) await page.getByRole('button', { name: `${who} +` }).click()
  for (const need of ['Needs regular medicine', 'Needs help moving']) await page.getByText(need).click()
  await page.getByRole('button', { name: 'Make my plan' }).click()
  await expect(page.locator('svg.map')).toBeVisible()
  await noBrokenImages(page, 'replay')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  // Catch the surprise pop-ups while the storm runs.
  for (let i = 0; i < 12; i++) {
    if (await page.locator('.surprise img').count()) await noBrokenImages(page, 'surprise')
    await page.waitForTimeout(500)
  }
  await page.getByRole('button', { name: 'See what happens' }).click()
  await noBrokenImages(page, 'survived')
  await page.getByRole('button', { name: 'See my full plan' }).click()
  await noBrokenImages(page, 'plan')
  await page.locator('.brand').click()
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: 'Play: Grab & Go' }).click()
  const make = page.getByRole('button', { name: 'Make my plan' })
  const startPacking = page.getByRole('button', { name: 'Start grabbing' })
  await expect(make.or(startPacking).first()).toBeVisible()
  if (await make.isVisible()) await make.click()
  await startPacking.click()
  await noBrokenImages(page, 'grab')
})
