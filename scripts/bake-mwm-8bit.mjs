// Bakes the Makey 8-bit kit for /makewithmakey: every drawing is read down to ONE pixel per cell, so the page can
// draw it at any whole multiple with smoothing off.
//   node scripts/bake-mwm-8bit.mjs <path to Makey-8bit-Universe>
// Writes app/assets/img/mwm8/: atlas.png + atlas.json (world pieces, wordmarks), motion/<Name>-<Dir>.png (eight
// 87 × 64 frames to a row) and logo-free art only. The challenge titles in the kit are NEVER baked: an unopened
// week's name must not reach this public repository.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const KIT = process.argv[2]
if (!KIT || !fs.existsSync(path.join(KIT, '3-World'))) {
  console.error('usage: node scripts/bake-mwm-8bit.mjs <Makey-8bit-Universe folder>')
  process.exit(2)
}
const OUT = path.resolve('app/assets/img/mwm8')
fs.mkdirSync(path.join(OUT, 'motion'), { recursive: true })
const PNG = { palette: true, compressionLevel: 9, effort: 10, dither: 0 }

async function mini(file, cell) {
  const { width, height } = await sharp(file).metadata()
  const w = Math.round(width / cell), h = Math.round(height / cell)
  const src = await sharp(file).ensureAlpha().raw().toBuffer()
  const out = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y * cell + (cell >> 1)) * width + x * cell + (cell >> 1)) * 4, o = (y * w + x) * 4
    if (src[i + 3] < 128) continue
    out[o] = src[i]; out[o + 1] = src[i + 1]; out[o + 2] = src[i + 2]; out[o + 3] = 255
  }
  return { w, h, out }
}

// ---- the atlas ----
const FOLDERS = ['1-Backgrounds', '2-Objects', '3-Blank-versions', '4-Sky-and-effects', '7-Tools', '8-Electronics', '9-Desk-items',
  '10-Screen-and-sky', '11-More-backgrounds', '12-Surfaces', '13-Workshop', '14-Fair-and-outdoors', '15-Doomsday', '16-Outer-space', '21-Riverside', '22-Challenge-pieces']
const jobs = FOLDERS.flatMap(f => fs.readdirSync(path.join(KIT, '3-World/PNG', f)).filter(n => n.endsWith('.png'))
  .map(n => ({ id: n.slice(0, -4), file: path.join(KIT, '3-World/PNG', f, n), cell: 8 })))
for (const n of ['Poster-title-yellow', 'Title-red', 'Make-with-white', 'Make-with-black', 'Makey-red', 'Poster-Makey-yellow'])
  jobs.push({ id: n, file: path.join(KIT, '4-Text/1-Make-with-Makey', n + '.png'), cell: 4 })
for (const n of ['Wordmark-one-line', 'Wordmark-one-line-on-white'])
  jobs.push({ id: n, file: path.join(KIT, '4-Text/1-Make-with-Makey', n + '.png'), cell: 8 })
const seen = new Set()
const parts = (await Promise.all(jobs.filter(j => !seen.has(j.id) && seen.add(j.id)).map(async j => ({ ...j, ...await mini(j.file, j.cell) }))))
  .sort((a, b) => b.h - a.h || b.w - a.w)
// ---- the page's own art, read down to the kit's grid and colours ----
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const SWAG = ['#141413', '#f31d23', '#ac0422', '#fee107', '#d99a14', '#26306b', '#ffffff'].map(hex)
for (const [id, file, w, pal] of [['Swag-button', 'rewards/art/6.webp', 33, SWAG], ['Swag-tshirt', 'rewards/art/8.webp', 37, SWAG]]) {
  const trimmed = await sharp(path.resolve('app/assets/img/mwm', file)).trim({ threshold: 1 }).toBuffer()
  const { data, info } = await sharp(trimmed).resize({ width: w, kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 130) { data.fill(0, i, i + 4); continue }
    const [r, g, b] = data.subarray(i, i + 3)
    const near = c => (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2
    const best = pal.reduce((a, c) => near(c) < near(a) ? c : a)
    data[i] = best[0]; data[i + 1] = best[1]; data[i + 2] = best[2]; data[i + 3] = 255
  }
  if (id === 'Swag-tshirt') { // the M is redrawn: at this size the original's is mush
    const M = ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X'], cx = 18, cy = 17
    const put = (x, y, c) => { const o = (y * w + x) * 4; data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255 }
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y <= 29) put(cx + x, cy + y, x * x + y * y > 20 ? hex('#141413') : hex('#fee107'))
    M.forEach((r, y) => [...r].forEach((c, x) => c === 'X' && put(cx - 2 + x, cy - 2 + y, hex('#26306b'))))
  }
  parts.push({ id, w: info.width, h: info.height, out: data })
}
{ // the PCB badge, drawn on the grid: a board on a lanyard slot, a chip with pins, gold pads and traces
  const w = 31, h = 39, d = Buffer.alloc(w * h * 4)
  const box = (x, y, a, b, c) => { const [r, g, bl] = hex(c); for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) d.set([r, g, bl, 255], (j * w + i) * 4) }
  const gone = (x, y, a, b) => { for (let j = y; j < y + b; j++) d.fill(0, (j * w + x) * 4, (j * w + x + a) * 4) }
  const INK = '#0c1443', G = '#1f8a5a', LIT = '#2fb56b', AU = '#fdb731', W = '#ffffff'
  box(1, 0, 29, 39, INK); box(0, 1, 31, 37, INK); box(1, 1, 29, 37, G); box(1, 1, 29, 1, LIT); box(1, 1, 1, 37, LIT)
  box(10, 3, 11, 5, INK); gone(11, 4, 9, 3) // the slot
  for (const [x, y] of [[3, 3], [25, 3], [3, 33], [25, 33]]) { box(x, y, 3, 3, AU); box(x + 1, y + 1, 1, 1, INK) }
  box(4, 13, 6, 1, AU); box(4, 13, 1, 5, AU); box(21, 13, 6, 1, AU); box(26, 13, 1, 9, AU); box(4, 25, 1, 5, AU); box(4, 25, 6, 1, AU); box(21, 25, 4, 1, AU); box(24, 25, 1, 5, AU)
  for (const [x, y] of [[3, 18], [25, 22], [3, 29], [23, 29]]) box(x, y, 3, 2, AU)
  for (let i = 0; i < 4; i++) { box(7, 13 + i * 4, 2, 2, W); box(22, 13 + i * 4, 2, 2, W) } // pins
  box(9, 11, 13, 18, INK); box(10, 12, 11, 1, '#26306b')
  ;['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X'].forEach((r, y) => [...r].forEach((c, x) => c === 'X' && box(13 + x, 17 + y, 1, 1, W)))
  box(12, 32, 3, 3, '#f31d23'); box(16, 32, 3, 3, '#fee107')
  parts.push({ id: 'Swag-pcb', w, h, out: d })
}
// ---- the two TinkerSpaces, traced by hand from the page's drawings: flat planes, navy edges, whole cells ----
const venue = (id, w, h, k, draw) => {
  const d = Buffer.alloc(w * h * 4), INK = '#0c1443'
  const dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) d.set([...hex(c), 255], (y * w + x) * 4) }
  const line = (x0, y0, x1, y1, c = INK) => { // in cells
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1
    for (let e = dx + dy; ;) { dot(x0, y0, c); if (x0 === x1 && y0 === y1) return; const f = 2 * e; if (f >= dy) { e += dy; x0 += sx } if (f <= dx) { e += dx; y0 += sy } }
  }
  const at = pts => pts.map(([x, y]) => [Math.round(x * k) + 1, Math.round(y * k) + 1])
  const poly = (c, pts, edge = INK) => {
    const p = at(pts)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let inside = false
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside
      if (inside) dot(x, y, c)
    }
    if (edge) p.forEach((q, i) => line(...q, ...p[(i + 1) % p.length], edge))
  }
  const stroke = (c, ...pts) => at(pts).forEach((q, i, all) => i && line(...all[i - 1], ...q, c))
  const bush = (x, y, r = 4) => { // cells: three round heads on a flat foot, lit from the left, navy edge
    const heads = [[-r, -r + 2, r - 1], [0, -r, r], [r, -r + 2, r - 1]], on = (i, j) => j <= 0 && heads.some(([a, b, c]) => (i - a) ** 2 + (j - b) ** 2 < c * c)
    for (let j = -2 * r - 1; j <= 1; j++) for (let i = -2 * r - 1; i <= 2 * r + 1; i++) {
      if (on(i, j)) dot(x + i, y + j, !on(i - 1, j - 2) ? '#7bdc8f' : !on(i + 2, j) || j > -1 ? '#1f8a5a' : '#2fb56b')
      else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) dot(x + i, y + j, INK)
    }
  }
  draw({ poly, stroke, bush, INK })
  parts.push({ id, w, h, out: d })
}
const [PALE, MID, DIM, DEEP] = ['#ffffff', '#cdd0f2', '#7176af', '#26306b']
venue('TinkerSpace-Kochi', 98, 50, 96 / 900, ({ poly, stroke, bush, INK }) => {
  poly(DEEP, [[0, 285], [140, 322], [140, 440], [900, 370], [900, 325], [560, 300], [280, 320]])
  poly(MID, [[230, 85], [340, 10], [470, 30], [600, 8], [740, 78], [740, 330], [230, 330]]) // the shed
  stroke(DIM, [270, 90], [270, 130]); stroke(DIM, [310, 70], [310, 130])
  poly(PALE, [[334, 160], [620, 95], [740, 140], [740, 322], [334, 345]]) // the front
  poly('#1c9a94', [[385, 170], [492, 150], [492, 316], [385, 316]]); poly(MID, [[402, 235], [470, 235], [470, 262], [402, 262]], null); poly(INK, [[432, 268], [492, 268], [492, 316], [432, 316]], null)
  poly('#9fd5f4', [[645, 150], [725, 158], [725, 272], [645, 280]]); stroke(INK, [672, 160], [672, 276]); stroke(INK, [698, 160], [698, 276]); stroke(INK, [645, 215], [725, 212])
  poly(DEEP, [[640, 122], [730, 140], [730, 172], [640, 165]])
  stroke(INK, [615, 130], [615, 320])
  poly(PALE, [[345, 78], [525, 0], [842, 122], [842, 146], [345, 146]]) // the canopy
  poly(DIM, [[375, 134], [375, 96], [535, 34], [775, 124], [775, 134]], null)
  poly(DIM, [[120, 165], [292, 165], [292, 335], [140, 335]]) // the shutter
  poly(DEEP, [[165, 220], [280, 220], [280, 328], [165, 328]]); for (const y of [245, 270, 295]) stroke(DIM, [175, y], [270, y])
  poly(DEEP, [[125, 85], [608, 165], [608, 178], [500, 182], [125, 178], [30, 205]]) // the pergola
  for (const x of [170, 250, 330, 410, 490]) stroke(DIM, [x, 100 + (x - 125) * 0.166], [x - 40, 172])
  for (const x of [32, 62, 92]) stroke(INK, [x, 200], [x, 300])
  poly(INK, [[122, 90], [134, 90], [134, 322], [122, 322]])
  poly(PALE, [[345, 316], [500, 312], [520, 340], [355, 348]]); stroke(DIM, [355, 332], [505, 326])
  poly(MID, [[0, 285], [140, 322], [140, 440], [104, 440]])
  bush(39, 35, 3); bush(61, 35, 3); bush(75, 35, 3);
})
venue('TinkerSpace-Calicut', 98, 45, 96 / 900, ({ poly, stroke, bush, INK }) => {
  poly(DIM, [[0, 260], [0, 290], [110, 295], [110, 260]])
  poly(PALE, [[10, 165], [540, 135], [650, 140], [750, 150], [750, 285], [560, 300], [100, 250], [10, 240]]) // the wall
  poly(MID, [[650, 140], [750, 150], [750, 285], [650, 290]]) // its shaded side
  poly('#1f8a5a', [[398, 165], [452, 165], [452, 262], [398, 258]]); stroke(INK, [425, 168], [425, 258])
  poly(DIM, [[548, 182], [592, 180], [592, 255], [548, 252]])
  poly(DEEP, [[540, 285], [640, 280], [700, 295], [580, 345], [540, 330]]) // the deck
  poly('#b0703c', [[100, 218], [535, 245], [535, 340], [100, 290]]); for (let x = 140; x < 530; x += 40) stroke('#7a4526', [x, 230 + (x - 100) * 0.062], [x, 286 + (x - 100) * 0.115])
  stroke(INK, [0, 215], [100, 218]); stroke(INK, [0, 235], [100, 238]); for (const x of [20, 45, 70]) stroke(INK, [x, 215], [x, 262])
  for (const x of [35, 85, 170, 290]) stroke(INK, [x, 165], [x, 222])
  poly(MID, [[450, 140], [468, 140], [468, 300], [450, 300]]); poly(MID, [[604, 140], [620, 140], [620, 300], [604, 300]])
  poly(DIM, [[0, 175], [528, 0], [895, 162], [895, 172], [750, 158], [548, 135], [0, 185]]) // the tiled roof
  poly(DEEP, [[528, 0], [895, 162], [895, 172], [750, 158], [548, 135]])
  for (const f of [0.3, 0.52, 0.74]) { stroke(MID, [528 - 520 * f, 6 + 172 * f], [530 + 18 * f, 4 + 130 * f]); stroke(DIM, [532 + 18 * f, 4 + 130 * f], [528 + 330 * f, 4 + 152 * f]) }
  stroke(MID, [528, 4], [548, 132])
  bush(20, 34, 3); bush(36, 36, 3); bush(54, 38, 4); bush(77, 32, 3)
})
parts.sort((a, b) => b.h - a.h || b.w - a.w)

const W = 1024
let x = 0, y = 0, row = 0
const map = {}
for (const p of parts) {
  if (x + p.w > W) { x = 0; y += row + 1; row = 0 }
  Object.assign(p, { x, y }); map[p.id] = [x, y, p.w, p.h]
  x += p.w + 1; row = Math.max(row, p.h)
}
const H = y + row
await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(parts.map(p => ({ input: p.out, raw: { width: p.w, height: p.h, channels: 4 }, left: p.x, top: p.y })))
  .png(PNG).toFile(path.join(OUT, 'atlas.png'))
fs.writeFileSync(path.join(OUT, 'atlas.json'), JSON.stringify(map) + '\n')

// ---- Makey's motions: three-quarter views of all, profile and back views where the page needs them ----
const DIRS = { 'Front-right': null, 'Front-left': null, Right: ['Run', 'Walk', 'Carry'], Left: ['Run', 'Walk'], 'Back-right': ['Walk', 'Wave', 'Think'] }
const sheets = Object.entries(DIRS).flatMap(([dir, only]) => fs.readdirSync(path.join(KIT, '2-Makey-in-motion', dir, 'Frames'))
  .filter(n => n.endsWith('.png')).map(n => ({ dir, file: path.join(KIT, '2-Makey-in-motion', dir, 'Frames', n), name: n.slice(3, n.indexOf('-' + dir)) }))
  .filter(s => !only || only.includes(s.name)))
await Promise.all(sheets.map(async (s) => {
  const m = await mini(s.file, 4)
  await sharp(m.out, { raw: { width: m.w, height: m.h, channels: 4 } }).png(PNG).toFile(path.join(OUT, 'motion', `${s.name}-${s.dir}.png`))
}))
const kb = f => Math.round(fs.statSync(f).size / 1024)
console.log(`atlas ${W}×${H}, ${parts.length} pieces, ${kb(path.join(OUT, 'atlas.png'))} KB; ${sheets.length} motion sheets, ${sheets.reduce((n, s) => n + kb(path.join(OUT, 'motion', `${s.name}-${s.dir}.png`)), 0)} KB`)
