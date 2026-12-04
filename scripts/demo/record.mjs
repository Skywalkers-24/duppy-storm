// Records the raw demo clips (Full HD, with the app's own sound) into demo-video/raw/.
// Each clip gets a .json file with timestamped markers that the edit step uses to cut.
// Usage (inside the demo image): node scripts/demo/record.mjs [clip names...]
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const OUT = '/app/demo-video/raw'
const BASE = 'http://127.0.0.1:4173'
const COLS = 8
const only = process.argv.slice(2)
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Myth answers on the choice cards, read from the English strings, so the player can pick real steps.
const en = readFileSync('/app/src/i18n/en.ts', 'utf8')
const MYTHS = [...en.matchAll(/^ {2}'myth\.([a-z_]+)': '((?:[^'\\]|\\.)*)',$/gm)].map((m) => m[2].replace(/\\'/g, "'"))

// ---------- screen and sound capture ----------
function startClip(name) {
  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-thread_queue_size', '2048', '-f', 'x11grab', '-draw_mouse', '0', '-video_size', '1920x1080', '-framerate', '30', '-i', ':99.0+0,0',
    '-thread_queue_size', '2048', '-f', 'pulse', '-ac', '2', '-ar', '48000', '-i', 'rec.monitor',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '14', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', `${OUT}/${name}.mkv`,
  ], { stdio: ['pipe', 'inherit', 'inherit'] })
  const t0 = Date.now()
  const marks = []
  const clip = {
    name,
    mark(label) {
      const t = (Date.now() - t0) / 1000
      marks.push({ t, label })
      console.log(`[${name}] ${t.toFixed(1)}s ${label}`)
    },
    async stop() {
      const wall = (Date.now() - t0) / 1000
      ff.stdin.write('q')
      await new Promise((r) => ff.on('exit', r))
      writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ file: `${name}.mkv`, wall, marks }, null, 1))
    },
  }
  return clip
}

// ---------- a visible pointer (CDP input moves no real cursor) ----------
const CURSOR = `(() => {
  const add = () => {
    if (document.getElementById('demo-cursor')) return
    const st = document.createElement('style')
    st.textContent = '@keyframes demo-ring{from{transform:scale(.35);opacity:1}to{transform:scale(1.7);opacity:0}}' +
      '#demo-cursor{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:30px;height:30px;margin:-3px 0 0 -5px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}' +
      'html.demo-touch #demo-cursor{display:none}' +
      '.demo-ring{position:fixed;z-index:2147483646;pointer-events:none;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:4px solid #ffd36b;box-shadow:0 0 12px #ffd36b;animation:demo-ring .55s ease-out forwards}'
    document.documentElement.appendChild(st)
    const c = document.createElement('div')
    c.id = 'demo-cursor'
    c.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 2.5l15.5 9.2-6.8 1.4 3.9 7.3-2.9 1.5-3.9-7.3-5 4.6z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>'
    c.style.transform = 'translate(-100px,-100px)'
    document.documentElement.appendChild(c)
    addEventListener('pointermove', (e) => { c.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)' }, true)
    addEventListener('pointerdown', (e) => {
      c.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'
      const r = document.createElement('div'); r.className = 'demo-ring'
      r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'
      document.documentElement.appendChild(r); setTimeout(() => r.remove(), 650)
    }, true)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add()
})()`

// ---------- human-looking input ----------
let mx = 960
let my = 620
async function glide(page, x, y, ms = 450) {
  const n = Math.max(6, Math.round(ms / 20))
  const x0 = mx
  const y0 = my
  for (let i = 1; i <= n; i++) {
    const k = i / n
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
    await page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e)
    await sleep(ms / n)
  }
  mx = x
  my = y
}
async function center(loc) {
  await loc.waitFor({ state: 'visible', timeout: 20_000 })
  const b = await loc.boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
/** Move to the element and click it, but only once nothing (a toast) covers it. */
async function tap(page, loc, { ms = 450, after = 400 } = {}) {
  for (let i = 0; i < 20; i++) {
    const p = await center(loc)
    await glide(page, p.x, p.y, ms)
    const free = await loc.evaluate((el, q) => { const hit = document.elementFromPoint(q.x, q.y); return !!hit && (el === hit || el.contains(hit) || hit.contains(el)) }, p).catch(() => false)
    if (free) {
      await sleep(110)
      await page.mouse.down()
      await sleep(70)
      await page.mouse.up()
      await sleep(after)
      return true
    }
    await sleep(300)
    ms = 150
  }
  return false
}
async function drag(page, from, to) {
  await glide(page, from.x, from.y, 260)
  await sleep(60)
  await page.mouse.down()
  await glide(page, from.x + 10, from.y + 12, 60)
  await glide(page, to.x, to.y, 520)
  await sleep(110)
  await page.mouse.up()
  await sleep(120)
}

// ---------- The Long Night player ----------
const readYard = () => {
  const cols = 8
  const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }
  const ghosts = [...document.querySelectorAll('.yard-layer .dg')].map((el) => ({
    x: (parseFloat(el.style.left) * cols) / 100 + 1,
    row: Math.round(parseFloat(el.style.top) / 20),
    need: el.querySelector('.dg-hint')?.textContent?.trim() ?? '',
  }))
  const tiles = {}
  const wards = []
  const lamps = []
  for (const el of document.querySelectorAll('.ytile')) {
    const [r, c] = el.dataset.tile.split(',').map(Number)
    tiles[`${r},${c}`] = rect(el)
    const m = /Row (\d+), tile (\d+): (.+), (\d+) left/.exec(el.getAttribute('aria-label') ?? '')
    if (m) wards.push({ row: r, col: c, item: m[3] })
    if (el.querySelector('.lantern')) lamps.push({ row: r, col: c })
  }
  const packets = [...document.querySelectorAll('.packet')].map((el) => ({ name: el.querySelector('.packet-name')?.textContent?.trim() ?? '', ok: !el.matches('.poor, .wait'), at: rect(el) }))
  const card = document.querySelector('.choice-card:not(.shelter-card)')
  const answered = !!card?.querySelector('.choice.right, .choice.trap')
  return {
    ghosts, tiles, wards, lamps, packets,
    shelter: !!document.querySelector('.shelter-card'),
    card: !!card && !answered && card.querySelectorAll('.choice').length > 1,
    stage: document.querySelector('.dread-stage')?.textContent?.trim() ?? '',
    playing: [...document.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Pause'),
  }
}

/** Pick the tile to defend: in the ghost's row, about two tiles in front of it, behind any ghost already closer to the house. */
function defendTile(s, g) {
  if (s.wards.some((w) => w.row === g.row && w.item === g.need && w.col < g.x - 0.6)) return null
  const ahead = s.ghosts.filter((o) => o !== g && o.row === g.row && o.x < g.x).map((o) => o.x)
  const low = ahead.length ? Math.ceil(Math.max(...ahead) + 0.05) : 0
  const high = Math.ceil(g.x - 0.75) - 1
  for (const c of [Math.min(high, Math.floor(g.x) - 2), high]) {
    if (c >= low && c >= 0 && c <= COLS - 1 && !s.wards.some((w) => w.row === g.row && w.col === c)) return c
  }
  return null
}

async function playNight(page, clip, { cards = true, mythOnCard = 2, flashlight = true, stopAt = null } = {}) {
  let cardNo = 0
  let stage = ''
  let waved = false
  let drags = 0
  const started = Date.now()
  while (Date.now() - started < 200_000) {
    const s = await page.evaluate(readYard)
    if (s.stage !== stage) {
      stage = s.stage
      clip.mark(`stage:${stage}`)
      if (stopAt && stage === stopAt) return
    }
    if (!s.playing && Date.now() - started > 3000) break
    if (cards && s.shelter) {
      clip.mark('shelter')
      await tap(page, page.locator('.shelter-card .choice', { hasText: 'Evacuate' }), { after: 700 })
      continue
    }
    // Ghosts nearest the house first.
    const todo = s.ghosts.filter((g) => g.need && g.x > 0.9).sort((a, b) => a.x - b.x)
    let acted = false
    for (const g of todo) {
      const col = defendTile(s, g)
      const p = s.packets.find((q) => q.name === g.need)
      if (col === null || !p || !p.ok) continue
      await drag(page, p.at, s.tiles[`${g.row},${col}`])
      drags++
      clip.mark(`drag:${g.need}`)
      acted = true
      break
    }
    if (acted) continue
    if (cards && s.card) {
      cardNo++
      const card = page.locator('.choice-card:not(.shelter-card)')
      const options = card.locator('.choice')
      const texts = await options.allInnerTexts()
      const myth = texts.findIndex((x) => MYTHS.some((m) => x.includes(m)))
      const right = texts.findIndex((x) => !MYTHS.some((m) => x.includes(m)))
      const pick = cardNo === mythOnCard && myth >= 0 ? myth : right >= 0 ? right : 0
      clip.mark(cardNo === mythOnCard && myth >= 0 ? 'card:myth' : 'card:right')
      await tap(page, options.nth(pick), { after: 500 })
      continue
    }
    if (s.lamps.length && Math.random() < 0.7) {
      const l = s.lamps[0]
      const t = s.tiles[`${l.row},${l.col}`]
      await glide(page, t.x, t.y, 300)
      await page.mouse.down(); await sleep(60); await page.mouse.up()
      clip.mark('lantern')
      await sleep(150)
      continue
    }
    if (flashlight && !waved && stage === 'Landfall') {
      // The blackout: the flashlight follows the pointer.
      waved = true
      clip.mark('flashlight')
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2.2
        await glide(page, 760 + 420 * Math.cos(a), 520 + 230 * Math.sin(a * 1.3), 60)
      }
      continue
    }
    await sleep(120)
  }
  clip.mark(`done (drags ${drags})`)
}

// ---------- the clips ----------
const CLIPS = {
  async '01-intro-start'(page, clip) {
    clip.mark('intro')
    await sleep(9000)
    await tap(page, page.getByRole('button', { name: 'Enter if you dare' }), { ms: 700, after: 2500 })
    clip.mark('start')
    await sleep(1500)
    await tap(page, page.locator('.storm-card', { hasText: 'Maria' }), { ms: 600, after: 1800 })
    clip.mark('storm:Maria')
    await tap(page, page.getByRole('button', { name: 'Begin' }), { after: 1800 })
    clip.mark('games')
    await sleep(2500)
    await tap(page, page.getByRole('button', { name: 'Play: The Long Night' }), { after: 1500 })
    clip.mark('household')
    await tap(page, page.getByRole('button', { name: 'Older adults (65+) +' }))
    await tap(page, page.getByRole('button', { name: 'Pets +' }))
    await tap(page, page.getByText('Needs regular medicine', { exact: true }))
    await tap(page, page.getByText('Wooden house', { exact: true }), { after: 900 })
    clip.mark('make-plan')
    await tap(page, page.getByRole('button', { name: 'Make my plan' }), { after: 3500 })
    clip.mark('howto')
    await sleep(3000)
  },
  async '02-long-night'(page, clip) {
    await page.getByRole('heading', { name: 'How to play' }).waitFor({ timeout: 10_000 }).catch(() => {})
    await sleep(800)
    clip.mark('play')
    await tap(page, page.getByRole('button', { name: 'Play', exact: true }), { after: 300 })
    await playNight(page, clip)
    await sleep(1500)
    clip.mark('finish')
    await tap(page, page.getByRole('button', { name: 'See what happens' }), { after: 500 })
    clip.mark('survived')
    await sleep(3500)
  },
  async '03-results-plan'(page, clip) {
    clip.mark('results')
    const curve = page.locator('svg.curve')
    if (await curve.count()) {
      const p = await center(curve)
      await glide(page, p.x - 200, p.y, 900)
      await glide(page, p.x + 220, p.y - 20, 1600)
    }
    await sleep(1500)
    clip.mark('plan-open')
    await tap(page, page.getByRole('button', { name: 'See my full plan' }), { after: 2200 })
    clip.mark('plan')
    for (const item of ['Drinking water', 'Non-perishable food', 'First aid kit']) {
      const box = page.locator('label', { hasText: item }).first()
      if (await box.count()) await tap(page, box, { after: 700 })
    }
    clip.mark('ticked')
    const meeting = page.getByLabel('Meeting place if we get separated')
    if (await meeting.count()) {
      await tap(page, meeting, { after: 200 })
      await page.keyboard.type('Church hall on Hope Road', { delay: 55 })
      clip.mark('typed')
    }
    await sleep(800)
    // Scroll each plan column a little so the timeline and documents show.
    for (const sel of ['.plan-col-2', '.plan-col-3']) {
      const col = page.locator(sel)
      if (!(await col.count())) continue
      const p = await center(col)
      await glide(page, p.x, p.y, 500)
      for (let i = 0; i < 12; i++) {
        await page.mouse.wheel(0, 60)
        await sleep(90)
      }
      await sleep(900)
    }
    clip.mark('plan-end')
    await sleep(1200)
  },
  async '04-grab'(page, clip) {
    await tap(page, page.locator('.brand'), { after: 1200 })
    await tap(page, page.getByRole('button', { name: 'Begin' }), { after: 1500 })
    clip.mark('games')
    await tap(page, page.getByRole('button', { name: 'Play: Grab & Go' }), { after: 1500 })
    clip.mark('grab-howto')
    const skip = page.getByRole('button', { name: 'Skip: typical family' })
    if (await skip.isVisible().catch(() => false)) await tap(page, skip, { after: 1500 })
    await sleep(1500)
    clip.mark('grab-start')
    await tap(page, page.getByRole('button', { name: 'Start grabbing' }), { after: 600 })
    const t0 = Date.now()
    let grabbed = 0
    while (Date.now() - t0 < 45_000) {
      if (await page.getByRole('heading', { name: /Storm score/ }).count()) break
      const f = page.locator('.floater:not(.decoy)').first()
      if (await f.count()) {
        const b = await f.boundingBox().catch(() => null)
        if (b) {
          await glide(page, b.x + b.width / 2, b.y + b.height / 2, 260)
          await page.mouse.down(); await sleep(50); await page.mouse.up()
          grabbed++
          if (grabbed === 1) clip.mark('grab-first')
          await sleep(250)
          continue
        }
      }
      await sleep(150)
    }
    clip.mark('grab-end')
    const see = page.getByRole('button', { name: 'See what happens' })
    if (await see.isVisible().catch(() => false)) await tap(page, see, { after: 500 })
    clip.mark('grab-results')
    await sleep(4500)
  },
  async '05-flood'(page, clip) {
    await tap(page, page.locator('.brand'), { after: 1200 })
    await tap(page, page.getByRole('button', { name: 'Begin' }), { after: 1500 })
    await tap(page, page.getByRole('button', { name: 'Play: Flood Run' }), { after: 1500 })
    clip.mark('flood-howto')
    await sleep(1500)
    await tap(page, page.getByRole('button', { name: 'Leave the house' }), { after: 1200 })
    clip.mark('flood-start')
    const n = page.locator('.flood-map .t-neighbour')
    if (await n.count()) {
      await tap(page, n.first(), { after: 300 })
      clip.mark('walk-neighbour')
      await sleep(5000)
    }
    const t0 = Date.now()
    while (Date.now() - t0 < 60_000) {
      if (await page.locator('#fr-h').count()) break
      await tap(page, page.locator('.flood-map .t-shelter').first(), { after: 300 })
      clip.mark('walk-shelter')
      await sleep(4000)
    }
    clip.mark('flood-results')
    await sleep(5000)
  },
  async '06-gentle-languages'(page, clip) {
    await page.goto(`${BASE}/?intro=0&replaySeconds=26`)
    await sleep(1500)
    clip.mark('start')
    const lang = page.getByRole('combobox', { name: 'Language' })
    const p = await center(lang)
    await glide(page, p.x, p.y, 600)
    await lang.selectOption('es')
    clip.mark('lang:es')
    await sleep(3500)
    await lang.selectOption('fr')
    clip.mark('lang:fr')
    await sleep(2000)
    await lang.selectOption('en')
    clip.mark('lang:en')
    await sleep(1500)
    await tap(page, page.getByRole('button', { name: 'Begin' }), { after: 1200 })
    await tap(page, page.getByRole('button', { name: 'Play: The Long Night' }), { after: 1200 })
    await tap(page, page.getByRole('button', { name: 'Make my plan' }), { after: 2500 })
    await tap(page, page.getByRole('button', { name: 'Play', exact: true }), { after: 300 })
    clip.mark('night')
    await playNight(page, clip, { cards: true, mythOnCard: 0, flashlight: false, stopAt: 'Terror' })
    clip.mark('terror')
    await sleep(3500)
    await tap(page, page.getByRole('checkbox', { name: /Gentle mode/ }), { after: 300 })
    clip.mark('gentle-on')
    await sleep(4500)
    await tap(page, page.getByRole('button', { name: 'Sound' }), { after: 300 })
    clip.mark('sound-off')
    await sleep(2500)
    await tap(page, page.getByRole('button', { name: 'Pause' }), { after: 300 })
    clip.mark('end')
    await sleep(800)
  },
  async '07-phone'(page, clip, cdp) {
    await page.goto(`${BASE}/?intro=0&replaySeconds=45&cards=0`)
    await sleep(1500)
    clip.mark('phone-start')
    await tap(page, page.getByRole('button', { name: 'Begin' }), { after: 1200 })
    await tap(page, page.getByRole('button', { name: 'Play: The Long Night' }), { after: 1200 })
    await tap(page, page.getByRole('button', { name: 'Make my plan' }), { after: 2000 })
    await tap(page, page.getByRole('button', { name: 'Play', exact: true }), { after: 2500 })
    clip.mark('phone-play')
    await page.evaluate(() => window.scrollTo({ top: document.querySelector('.defense')?.getBoundingClientRect().top + window.scrollY - 10, behavior: 'smooth' }))
    await sleep(2000)
    clip.mark('phone-yard')
    const t0 = Date.now()
    let taps = 0
    while (Date.now() - t0 < 16_000 && taps < 4) {
      const g = page.locator('.yard-layer .dg').first()
      if (await g.count()) {
        const need = (await g.locator('.dg-hint').innerText().catch(() => '')).trim()
        const packet = page.locator('.packet', { hasText: need }).first()
        if (need && (await packet.count())) {
          await tap(page, packet, { ms: 300, after: 250 })
          const tile = page.locator('.ytile.match').first()
          if (await tile.count()) {
            await tap(page, tile, { ms: 300, after: 300 })
            taps++
            clip.mark('phone-tap')
          }
        }
      }
      await sleep(600)
    }
    clip.mark('end')
    await sleep(1500)
    await cdp.send('Emulation.clearDeviceMetricsOverride')
  },
}

// ---------- run ----------
const browser = await chromium.launch({
  headless: false,
  ignoreDefaultArgs: ['--enable-automation', '--mute-audio'],
  args: ['--kiosk', '--window-position=0,0', '--window-size=1921,1081', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--disable-features=Translate', '--no-first-run', '--disable-infobars'],
})
const context = await browser.newContext({ viewport: null, colorScheme: 'light' })
await context.addInitScript(CURSOR)
const page = await context.newPage()
const cdp = await context.newCDPSession(page)
// Fullscreen hides the tab strip and address bar: the page fills the 1920x1080 capture.
const { windowId } = await cdp.send("Browser.getWindowForTarget")
await cdp.send("Browser.setWindowBounds", { windowId, bounds: { windowState: "fullscreen" } })
await sleep(1200)
for (let i = 0; i < 60; i++) {
  try { if ((await fetch(BASE)).ok) break } catch { /* not up yet */ }
  await sleep(250)
}
await page.goto(`${BASE}/`)
await sleep(1200)
console.log('window', JSON.stringify(await page.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio }))))

for (const [name, run] of Object.entries(CLIPS)) {
  if (only.length && !only.includes(name)) continue
  if (name === '07-phone') {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1, mobile: true })
    await page.evaluate(() => document.documentElement.classList.add('demo-touch'))
  }
  if (only.length && name !== '01-intro-start' && !name.startsWith('06') && !name.startsWith('07')) {
    // Recording a single later clip: get the app to the right screen first.
    await page.goto(`${BASE}/?intro=0`)
    await sleep(800)
  }
  const clip = startClip(name)
  await sleep(700)
  try {
    await run(page, clip, cdp)
  } catch (e) {
    clip.mark(`ERROR ${String(e).slice(0, 160)}`)
    await page.screenshot({ path: `${OUT}/${name}-error.png` }).catch(() => {})
  }
  await clip.stop()
}
await browser.close()
