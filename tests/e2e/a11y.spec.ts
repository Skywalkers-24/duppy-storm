import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** Fails on any serious or critical WCAG 2.x A/AA violation (axe-core). */
async function audit(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  const summary = bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} [${(n.any[0]?.message ?? "").slice(0, 160)}]`).join(" | ")}`)
  expect(summary, `axe violations on ${label}`).toEqual([])
}

async function fillQuestions(page: Page) {
  await page.getByRole('button', { name: 'Begin' }).click()
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Make my plan' }).click()
}

for (const calm of [false, true]) {
  test(`axe: every screen has no serious violations (calm=${calm})`, async ({ page }) => {
    await page.goto('/?replaySeconds=6')
    if (calm) await page.getByRole('checkbox', { name: /Calm mode/ }).check()
    await expect(page.getByRole('heading', { name: 'Duppy Storm' })).toBeVisible()
    await page.waitForTimeout(1500)
    await audit(page, 'start')

    await page.getByRole('button', { name: 'Begin' }).click()
    await expect(page.getByText('Question 1 of 9')).toBeVisible()
    await page.waitForTimeout(500)
    await audit(page, 'questions')
    for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('button', { name: 'Make my plan' }).click()

    await expect(page.getByRole('heading', { name: /The storm approaches/ })).toBeVisible()
    await page.waitForTimeout(800)
    await audit(page, 'replay (calm stage)')
    await page.getByRole('button', { name: 'Play' }).click()
    await expect(page.locator('.dread-stage')).toHaveText('Landfall', { timeout: 30_000 })
    // Pause so the palette is not caught mid-fade (the stage keeps changing as the storm moves on).
    await page.getByRole("button", { name: "Pause" }).click()
    await page.waitForTimeout(1500)
    await audit(page, 'replay (landfall)')

    await page.getByRole('button', { name: 'See what happens' }).click()
    await expect(page.getByRole('heading', { name: 'The storm found the gaps' })).toBeVisible()
    await page.waitForTimeout(1600)
    await audit(page, 'survived')

    await page.getByRole('button', { name: 'See my full plan' }).click()
    await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible()
    await page.waitForTimeout(1600)
    await audit(page, 'plan')
  })
}

test('axe: Spanish, French and Dutch screens pass too', async ({ page }) => {
  for (const [code, begin] of [['es', 'Empezar'], ['fr', 'Commencer'], ['nl', 'Beginnen']] as const) {
    await page.goto('/')
    await page.getByRole('combobox', { name: /./ }).first().selectOption(code)
    await page.waitForTimeout(1500)
    await audit(page, `start (${code})`)
    await page.getByRole('button', { name: begin }).click()
    await page.waitForTimeout(500)
    await audit(page, `questions (${code})`)
  }
})

test('large text keeps the layout usable', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('checkbox', { name: 'Large text' }).check()
  await expect(page.locator('html')).toHaveAttribute('data-large', 'true')
  await fillQuestions(page)
  await expect(page.getByRole('heading', { name: /The storm approaches/ })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})
