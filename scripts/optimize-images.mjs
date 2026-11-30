// Optimise the original art pack (assets-src/, 25 MB of PNGs) into small web files.
// Run in Docker: `make images`. sharp is installed in a throwaway folder, not added to the app.
import { createRequire } from 'node:module'
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const sharp = createRequire('/tmp/sharp/')('sharp')
const SRC = 'assets-src'
const find = (name) => {
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
  // Newer packs (pack3, pack2) win over the original pack when a file name repeats.
  const rank = (p) => (p.includes('/pack3/') ? 0 : p.includes('/pack2/') ? 1 : 2)
  const hit = walk(SRC).filter((p) => p.endsWith(`/${name}.png`)).sort((a, b) => rank(a) - rank(b))[0]
  if (!hit) throw new Error(`missing ${name}.png`)
  return hit
}
for (const d of ['public/img', 'public/icons', 'docs/media']) mkdirSync(d, { recursive: true })

const jobs = []
const webp = (name, width, out = `public/img/${name}-${width}.webp`, q = 72) =>
  jobs.push(sharp(find(name)).resize({ width, withoutEnlargement: true }).webp({ quality: q, effort: 5 }).toFile(out).then((i) => [out, i.size]))

for (const h of ['hero-calm', 'hero-haunted', 'hero-sunrise']) {
  webp(h, 960)
  webp(h, 1600)
}
for (const m of ['duppy-calm', 'duppy-warning', 'duppy-scary']) webp(m, 320, `public/img/${m}.webp`, 80)
for (const s of ['survived', 'found-the-gaps']) webp(s, 960, `public/img/${s}.webp`, 74)
webp('logo-mark', 320, 'public/img/logo-mark.webp', 82)
const kit = ['hygiene', 'spare-glasses', 'mess-kit', 'fire-extinguisher', 'paper-pencil', 'water', 'food', 'can-opener', 'first-aid', 'sanitation', 'dust-masks', 'flashlights', 'batteries', 'radio', 'power-bank', 'whistle', 'plastic-tape', 'wrench', 'matches', 'cash', 'maps', 'blankets', 'clothes', 'medicine', 'cold-chain', 'baby-supplies', 'pet-food', 'pet-water', 'pet-carrier', 'mobility', 'documents']
for (const k of kit) webp(`kit-${k}`, 128, `public/img/kit-${k}.webp`, 80)

const icon = (size, out, flatten) => {
  let p = sharp(find('app-icon-512')).resize(size, size)
  if (flatten) p = p.flatten({ background: '#0f161a' })
  jobs.push(p.png({ compressionLevel: 9 }).toFile(out).then((i) => [out, i.size]))
}
icon(192, 'public/icons/icon-192.png')
icon(512, 'public/icons/icon-512.png')
icon(180, 'public/icons/apple-touch-icon.png', true)
jobs.push(sharp(find('favicon-64')).png({ compressionLevel: 9 }).toFile('public/icons/favicon-64.png').then((i) => ['public/icons/favicon-64.png', i.size]))
jobs.push(sharp(find('og-image-horror')).jpeg({ quality: 82, mozjpeg: true }).toFile('public/og-image.jpg').then((i) => ['public/og-image.jpg', i.size]))
jobs.push(sharp(find('share-card-bg')).jpeg({ quality: 78, mozjpeg: true }).toFile('public/img/share-card-bg.jpg').then((i) => ['public/img/share-card-bg.jpg', i.size]))
jobs.push(sharp(find('devpost-thumbnail-horror')).jpeg({ quality: 85, mozjpeg: true }).toFile('docs/media/devpost-thumbnail.jpg').then((i) => ['docs/media/devpost-thumbnail.jpg', i.size]))

// Pack 2: decoys, surprise events, difficulty icons, badges
for (const d of ["tv", "game-console", "perfume", "glass-vase", "garden-hose", "hair-dryer"]) webp(`decoy-${d}`, 128, `public/img/decoy-${d}.webp`, 80)
for (const e of ["power-out", "water-off", "cut-hand", "phone-dying", "need-news", "shop-cash-only"]) webp(`event-${e}`, 640, `public/img/event-${e}.webp`, 74)
for (const d of ["easy", "normal", "hard"]) webp(`diff-${d}`, 160, `public/img/diff-${d}.webp`, 80)
for (const b of ["first-night", "ready", "duppy-hard", "myth-buster", "lights-on", "travel-light", "five-storms"]) webp(`badge-${b}`, 160, `public/img/badge-${b}.webp`, 80)
// Pack 3: intro scenes, parallax layers, horror mascots
for (const s of ["intro-1-warning", "intro-2-arrival", "intro-3-knock", "intro-4-blackout"]) { webp(s, 960); webp(s, 1600) }
for (const l of ["layer-clouds", "layer-palms", "layer-rain"]) webp(l, 1600, `public/img/${l}.webp`, 70)
for (const m of ["duppy-looming", "duppy-at-window"]) webp(m, 384, `public/img/${m}.webp`, 80)

const done = await Promise.all(jobs)
let total = 0
for (const [f, s] of done.sort()) {
  total += s
  console.log(`${String(Math.round(s / 1024)).padStart(5)} KB  ${f}`)
}
console.log(`${Math.round(total / 1024)} KB total, ${done.length} files`)
