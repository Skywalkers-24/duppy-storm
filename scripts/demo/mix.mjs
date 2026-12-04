// Lays the voiceover over the edited demo. Finds the 8 sections by the 7 longest pauses, places each at
// its slot (never overlapping the one before), ducks the game sound under the voice, keeps it otherwise.
// Reads demo-video/duppy-storm-demo.mp4 and the voice file; writes demo-video/duppy-storm-demo-voiceover.mp4.
import { execFileSync } from 'node:child_process'
const VIDEO = '/app/demo-video/duppy-storm-demo.mp4'
const VOICE = process.argv[2]
const OUT = '/app/demo-video/duppy-storm-demo-voiceover.mp4'
const SLOTS = [0.6, 16.8, 33.0, 76.3, 83.0, 109.5, 139.6, 160.2]
const run = (args) => execFileSync('ffmpeg', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const probe = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }))
const vdur = probe(VIDEO)
const adur = probe(VOICE)
let log = ''
try { run(['-hide_banner', '-i', VOICE, '-af', 'silencedetect=noise=-38dB:d=0.3', '-f', 'null', '-']) } catch (e) { log = String(e.stderr) }
if (!log) log = execFileSync('sh', ['-c', `ffmpeg -hide_banner -i "${VOICE}" -af silencedetect=noise=-38dB:d=0.3 -f null - 2>&1`], { encoding: 'utf8' })
const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]))
const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]))
const gaps = ends.map((e, i) => ({ s: starts[i], e, d: e - starts[i] })).filter((g) => g.s > 0.3 && g.e < adur - 0.3)
// Section breaks fall near where the script's word counts put them; take the longest pause close to each.
const WORDS = [36, 25, 63, 12, 36, 21, 18, 17]
const sum = WORDS.reduce((x, y) => x + y, 0)
let acc = 0
const cuts = []
for (let k = 0; k < WORDS.length - 1; k++) {
  acc += WORDS[k]
  const want = (acc / sum) * adur
  const after = cuts.length ? cuts.at(-1).e : 0
  const near = gaps.filter((g) => g.s > after && Math.abs(g.s - want) < 6)
  const pick = near.sort((a, b) => b.d - 0.12 * Math.abs(b.s - want) - (a.d - 0.12 * Math.abs(a.s - want)))[0]
  if (pick) cuts.push(pick)
}
// Breaks picked by hand from the pause list (end of each pause), matched to the script word counts.
if (process.env.CUTS) {
  cuts.length = 0
  for (const e of process.env.CUTS.split(",").map(Number)) { const g = gaps.find((x) => Math.abs(x.e - e) < 0.05); if (g) cuts.push(g) }
}
const secs = []
let from = starts[0] === 0 || (starts[0] < 0.05 && ends[0]) ? ends[0] : 0
for (const c of cuts) { secs.push([from, c.s]); from = c.e }
secs.push([from, adur])
let prev = 0
const placed = secs.map(([a, b], i) => {
  const at = Math.max(SLOTS[i] ?? prev + 0.4, prev + 0.4)
  prev = at + (b - a)
  return { i: i + 1, a: +a.toFixed(2), b: +b.toFixed(2), at: +at.toFixed(2), end: +prev.toFixed(2) }
})
console.log(`voice ${adur.toFixed(1)} s, video ${vdur.toFixed(1)} s, ${secs.length} sections`)
for (const p of placed) console.log(`  section ${p.i}: voice ${p.a}-${p.b} -> video ${p.at}-${p.end}`)
const total = Math.max(vdur, prev + 1.2)
const pad = total - vdur
const parts = placed.map((p, k) => `[1:a]atrim=${p.a}:${p.b},asetpts=PTS-STARTPTS,adelay=${Math.round(p.at * 1000)}:all=1[v${k}]`)
const filter = [
  `[0:v]tpad=stop_mode=clone:stop_duration=${pad.toFixed(2)}[vid]`,
  `[0:a]apad=pad_dur=${pad.toFixed(2)}[game]`,
  ...parts,
  `${placed.map((_, k) => `[v${k}]`).join('')}amix=inputs=${placed.length}:normalize=0,loudnorm=I=-15:TP=-2,apad,atrim=0:${total.toFixed(2)},asplit[vo][key]`,
  `[game][key]sidechaincompress=threshold=0.02:ratio=8:attack=25:release=450:makeup=1[duck]`,
  `[duck]volume=0.8[g]`,
  `[g][vo]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95[aout]`,
].join(';')
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', VIDEO, '-i', VOICE, '-filter_complex', filter, '-map', '[vid]', '-map', '[aout]',
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-t', total.toFixed(2), OUT], { stdio: 'inherit' })
console.log(`wrote ${OUT}: ${probe(OUT).toFixed(1)} s`)
