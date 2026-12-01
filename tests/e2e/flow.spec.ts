import { expect, test } from '@playwright/test'

const shot = (name: string) => `e2e-artifacts/${name}.png`

test('full flow: start, questions, haunted replay, survived, plan, offline', async ({ page, context }) => {
  await page.goto('/?replaySeconds=8&intro=0&cards=0&unlock=1')
  await expect(page.getByRole('heading', { name: 'Duppy Storm' })).toBeVisible()
  await page.waitForTimeout(800) // let the entry animation finish
  await page.screenshot({ path: shot('1-start') })

  await page.getByRole("radio", { name: /Irma/ }).check({ force: true })
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: 'Play: The Long Night' }).click()
  // One screen: add a child, tick "has a vehicle" off and on, then start.
  await expect(page.getByRole('heading', { name: 'Your household' })).toBeVisible()
  await page.getByRole('button', { name: 'Children +' }).click()
  await page.getByRole('button', { name: 'Children −' }).click()
  await page.screenshot({ path: shot('2-questions') })
  await page.getByRole('button', { name: 'Make my plan' }).click()

  await expect(page.getByRole('heading', { name: /The storm approaches/ })).toBeVisible()
  await page.screenshot({ path: shot('3-replay-calm') })
  await page.getByRole('button', { name: 'Play' }).click()

  // Send the child to find the radio (a must-have) while the storm approaches.
  await page.getByRole('button', { name: /^Find and test the radio/ }).click()

  const stages: string[] = []
  for (let i = 0; i < 40; i++) {
    const s = (await page.locator('.dread-stage').innerText()).trim()
    if (stages.at(-1) !== s) {
      stages.push(s)
      await page.screenshot({ path: shot(`4-replay-${stages.length}-${s.toLowerCase()}`) })
    }
    if (s === 'Landfall') break
    await page.waitForTimeout(500)
  }
  expect(stages).toContain('Landfall')
  expect(stages[0]).toBe('Calm')

  await page.getByRole('button', { name: 'See what happens' }).click()
  await expect(page.getByRole('heading', { name: 'The storm found the gaps' })).toBeVisible()
  await expect(page.getByText('Still missing')).toBeVisible()
  await page.waitForTimeout(1500) // let the 1.2s theme transition finish
  await page.screenshot({ path: shot('5-survived') })

  await page.getByRole('button', { name: 'See my full plan' }).click()
  await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible()
  await expect(page.getByText('7-day plan for 3 people')).toBeVisible()
  await expect(page.getByText('It is not an official warning', { exact: false })).toBeVisible()
  await expect(page.getByText(/\d+% ready/)).toBeVisible()
  await page.getByLabel("Meeting place if we get separated").fill("The big mango tree")
  await page.getByRole('checkbox', { name: /Drinking water/ }).check()
  await page.screenshot({ path: shot('6-plan'), fullPage: true })

  // Works offline after the first load.
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  // A reload, even offline, returns to the same screen with the saved plan, ticks and card.
  await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Drinking water/ })).toBeChecked()
  await expect(page.getByLabel("Meeting place if we get separated")).toHaveValue("The big mango tree")
  await context.setOffline(false)
})

test('calm mode removes flashes and the blackout', async ({ page }) => {
  await page.goto('/?replaySeconds=10&intro=0&cards=0&unlock=1')
  await page.getByRole('radio', { name: /Maria/ }).check({ force: true })
  await page.getByRole('checkbox', { name: /Gentle mode/ }).check()
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: 'Play: The Long Night' }).click()
  await page.getByRole('button', { name: 'Make my plan' }).click()
  await page.getByRole('button', { name: 'Play' }).click()
  await expect(page.locator('.dread-stage')).toHaveText('Landfall', { timeout: 30_000 })
  await expect(page.locator('html')).toHaveAttribute('data-calm', 'true')
  const dark = await page.locator('.fx-dark').evaluate((el) => Number(getComputedStyle(el).opacity))
  expect(dark).toBeLessThanOrEqual(0.5)
  await page.screenshot({ path: shot('7-calm-landfall') })
})
