/** What the kit doesn't have, drawn on its grid with its colours: land, stalls, a Kerala house, a Fort Kochi net, signs. */
import { mk, outline, type PieceName, piece, word } from '../../px/kit'
import { Grid, hash } from '../../px/grid'

export const NAVY = '#0c1443', RED = '#f31d23', YEL = '#fee107', WHITE = '#ffffff', SKY = '#9fd5f4'
const WOOD = '#d9935a', WOOD_L = '#f0b985', WOOD_D = '#a8643a', BARK = '#7a4322', LAV = '#cdd0f2', LAV_D = '#a3a8dc', DEEP = '#7176af', INKY = '#26306b'
const TILE = '#d0532f', TILE_L = '#e8794c', TILE_D = '#9c3418'
type Ground = [top: string, light: string, side: string, dark: string]
const GROUND: Record<string, Ground> = {
  grass: ['#2fb56b', '#6fde8f', '#a8643a', '#7a4322'], sand: ['#f0c987', '#fbe9b8', '#d9935a', '#a8643a'],
  plank: ['#d9935a', '#f0b985', '#8a4f2a', '#5f3318'], rock: ['#cdd0f2', '#ffffff', '#7176af', '#4b508a'],
}
const CLIFF = 9, EDGE = [9, 5, 3, 1, 1], PAD = 14
const cache = new Map<string, HTMLCanvasElement>()
const once = (key: string, make: () => HTMLCanvasElement) => cache.get(key) ?? cache.set(key, make()).get(key)!

/** A slab of land, w × h cells with its cliff. `water`: only the shallows round it, drawn before every land. */
export const land = (kind: string, w: number, h: number, water: boolean, shoal = 12) => once(`land ${kind} ${w} ${h} ${water} ${shoal}`, () => {
  const g = Grid.make(w + PAD * 2, h + PAD * 2), [top, light, side, dark] = GROUND[kind]!, depth = Math.max(10, h - CLIFF), seed = w + h
  const e = depth < 16 ? [4, 2, 1, 0, 0] : EDGE, inset = (r: number) => e[r] ?? e[depth - 1 - r] ?? 0
  const shape = (grow: number, dy: number, col: string) => { for (let r = -grow; r < depth + grow; r++) { const i = inset(Math.max(0, Math.min(depth - 1, r))) + (r < 0 ? -r : r >= depth ? r - depth + 1 : 0); g.rect(PAD + i - grow, PAD + r + dy, w - i * 2 + grow * 2, 1, col) } }
  if (water) { shape(shoal, CLIFF, '#1c7fd6'); shape(shoal >> 1, CLIFF, '#4db2ee'); return g.cv }
  shape(1, CLIFF, NAVY); shape(1, 0, NAVY); shape(0, CLIFF, dark)
  for (let r = depth - 6; r < depth; r++) for (let x = inset(r); x < w - inset(r); x++) { const z = Math.floor(x / 5); if (hash(z, seed) > 0.4) g.rect(PAD + x, PAD + r + CLIFF - (hash(z, seed + 3) > 0.5 ? 1 : 0), 1, 1, side) }
  for (let r = 0; r < depth; r++) g.rect(PAD + inset(r), PAD + r, w - inset(r) * 2, 1, r === 0 ? light : top)
  for (let r = depth - 5; r < depth; r++) { const i = inset(r), n = r === depth - 1 ? w - i * 2 : inset(r + 1) - i; g.rect(PAD + i, PAD + r + 1, n, 2, side); g.rect(PAD + w - i - n, PAD + r + 1, n, 2, side) }
  g.rect(PAD + 9, PAD + depth, w - 18, 3, side)
  for (let i = 0; i < w * depth / 260; i++) { const x = PAD + 8 + Math.floor(hash(i, seed + 7) * (w - 20)), y = PAD + 4 + Math.floor(hash(i, seed + 9) * (depth - 9)); g.rect(x, y, 2, 1, i % 2 ? side : light); if (i % 3 === 0) g.rect(x + 1, y - 1, 1, 1, light) }
  return g.cv
})
export const LAND_PAD = PAD

const line = (g: Grid, x0: number, y0: number, x1: number, y1: number, col: string, t = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) g.rect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), t, t, col) }
/** Mangalore tiles from row y, h rows deep, widening from w - 2 * slope. */
function tiles(g: Grid, x: number, y: number, w: number, h: number, slope: number) {
  for (let r = 0; r < h; r++) {
    const i = Math.round(slope * (1 - r / (h - 1)))
    g.rect(x + i - 1, y + r, w - i * 2 + 2, 1, NAVY); if (!r || r === h - 1) continue
    g.rect(x + i, y + r, w - i * 2, 1, r % 5 === 4 ? TILE_D : TILE)
    if (r % 5 !== 4) for (let q = i + ((Math.floor(r / 5) % 2) * 3); q < w - i - 1; q += 6) g.rect(x + q, y + r, 1, 1, r % 5 === 0 ? TILE_L : TILE_D)
  }
}
const post = (g: Grid, x: number, y: number, h: number, a = LAV, b = LAV_D) => { g.rect(x, y, 5, h, NAVY); g.rect(x + 1, y, 3, h, a); g.rect(x + 3, y, 1, h, b) }

/** A laterite house under a tiled roof, with a veranda. 66 × 50. */
const house = () => {
  const g = Grid.make(68, 50), y = 20, h = 30
  g.rect(6, y, 56, h, NAVY); g.rect(7, y, 54, h - 1, '#b8502f')
  for (let r = 0; r < h - 1; r += 5) { g.rect(7, y + r + 4, 54, 1, '#e2a07a'); for (let x = 7 + (r % 10 ? 4 : 0); x < 61; x += 9) g.rect(x, y + r, 1, 4, '#e2a07a') }
  for (let i = 0; i < 26; i++) g.rect(9 + Math.floor(hash(i, 2) * 50), y + Math.floor(hash(i, 5) * 27), 1, 1, '#8e3418')
  g.rect(28, y + 8, 15, 22, NAVY); g.rect(29, y + 9, 13, 21, BARK); g.rect(35, y + 9, 1, 21, NAVY); g.rect(33, y + 19, 1, 2, YEL); g.rect(37, y + 19, 1, 2, YEL)
  for (const x of [13, 48]) { g.rect(x, y + 9, 11, 12, NAVY); g.rect(x + 1, y + 10, 9, 10, YEL); g.rect(x + 5, y + 10, 1, 10, NAVY); g.rect(x + 1, y + 14, 9, 1, NAVY) }
  g.rect(1, y + h - 4, 66, 4, NAVY); g.rect(2, y + h - 4, 64, 3, LAV)
  tiles(g, 2, 1, 64, 22, 18)
  for (const x of [4, 59]) post(g, x, y + 3, h - 7, WHITE, LAV)
  g.rect(30, 0, 8, 1, NAVY); g.rect(33, 0, 2, 2, NAVY)
  return g.cv
}
/** A Fort Kochi fishing net on its teak frame, out over the water. 58 × 46. */
const net = () => {
  const g = Grid.make(58, 47), sag = (x: number) => 20 + Math.round(13 * (1 - ((x - 35) / 19) ** 2))
  for (let x = 16; x <= 54; x++) { const low = sag(x), up = 18 + Math.round(Math.abs(x - 35) < 19 ? 2 * (1 - ((x - 35) / 19) ** 2) : 0); for (let y = up; y <= low; y++) if ((x + y) % 6 === 0 || (x - y + 90) % 6 === 0) g.rect(x, y, 1, 1, y === low ? WHITE : '#bfe6fa'); g.rect(x, low, 1, 1, WHITE); g.rect(x, up, 1, 1, WHITE) }
  const w = Grid.make(58, 47)
  line(w, 6, 45, 16, 12, WOOD_D, 2); line(w, 18, 45, 14, 12, WOOD_D, 2); line(w, 9, 34, 17, 34, WOOD, 2)
  line(w, 12, 40, 35, 3, WOOD, 2); line(w, 14, 12, 35, 3, WOOD_L); line(w, 14, 12, 2, 24, WOOD_L)
  for (const [x, y] of [[16, 18], [27, 15], [44, 15], [54, 18]] as const) { line(w, 35, 3, Math.round((35 + x) / 2), 5, WOOD); line(w, Math.round((35 + x) / 2), 5, x, y, WOOD) }
  for (const [x, y] of [[1, 24], [4, 27]] as const) { w.rect(x, y, 4, 4, DEEP); w.rect(x, y, 3, 1, LAV) }
  g.put(outline(w.cv, NAVY, 1), -1, -1)
  return g.cv
}
export const STALL = { roof: 24, bay: 54, shelf: 15 }
/** A market stall: a striped awning, rows × cols of open shelves, a counter down to the ground. */
const stall = (w: number, h: number, cols: number, rows: number, first: number) => {
  const g = Grid.make(w, h), { roof, bay, shelf } = STALL
  g.rect(3, roof - 5, w - 6, h - roof + 5, NAVY); g.rect(4, roof - 5, w - 8, h - roof + 4, '#e9eafb')
  for (let r = 0; r < rows; r++) {
    const y = roof + r * (bay + shelf); g.rect(4, y - 5, w - 8, 9, LAV)
    g.rect(1, y + bay, w - 2, shelf, NAVY); g.rect(2, y + bay + 1, w - 4, 3, WOOD_L); g.rect(2, y + bay + 4, w - 4, shelf - 5, WOOD)
    for (let c = 1; c < cols; c++) { const x = 4 + Math.round((w - 8) * (first + c - 1) / (first + cols - 1)); g.rect(x - 1, y - 4, 3, bay + 4, NAVY); g.rect(x, y - 4, 1, bay + 4, DEEP) }
  }
  const y = roof + rows * (bay + shelf); if (h > y) { g.rect(3, y, w - 6, h - y, NAVY); g.rect(4, y, w - 8, h - y - 1, '#5b76d0'); g.rect(4, h - 5, w - 8, 4, '#3f56a8') }
  post(g, 2, roof - 5, rows * (bay + shelf) + 5); post(g, w - 7, roof - 5, rows * (bay + shelf) + 5)
  awning(g, w)
  return g.cv
}
function awning(g: Grid, w: number) {
  g.rect(0, 0, w, 19, NAVY)
  const n = Math.round(w / 10) | 1; for (let i = 0; i < n; i++) { const a = 1 + Math.round((w - 2) * i / n), b = 1 + Math.round((w - 2) * (i + 1) / n), q = b - a, red = i % 2 === 0; g.rect(a, 1, q, 14, red ? RED : WHITE); g.rect(a, 15, q, 5, red ? '#ac0422' : LAV); g.rect(a, 20, q, 1, NAVY); g.rect(a + 1, 20, q - 2, 1, red ? '#ac0422' : LAV); g.rect(a + 1, 21, q - 2, 1, NAVY) }
}
/** The workshop: a tiled roof on posts and a peg wall. The bench (its own art) stands in front of it. */
const workshop = (w: number, h: number) => {
  const g = Grid.make(w, h), top = 14
  g.rect(4, top, w - 8, h - top, NAVY); g.rect(5, top, w - 10, h - top - 1, WOOD_L)
  for (let y = top + 8; y < h - 4; y += 6) for (let x = 9; x < w - 8; x += 6) g.rect(x, y, 1, 1, WOOD)
  tiles(g, 2, 0, w - 4, 18, 9); post(g, 4, 17, h - 17, WOOD_D, BARK); post(g, w - 9, 17, h - 17, WOOD_D, BARK)
  return g.cv
}
/** A bench top, and its front down to the ground when it is tall. */
const bench = (w: number, h: number) => {
  const g = Grid.make(w, h)
  if (h > 8) { g.rect(3, 7, w - 6, h - 7, NAVY); g.rect(4, 7, w - 8, h - 8, '#8a4f2a'); for (let y = 16; y < h - 2; y += 9) g.rect(4, y, w - 8, 1, BARK); for (const x of [3, w - 10]) { g.rect(x, 7, 7, h - 7, NAVY); g.rect(x + 1, 7, 5, h - 8, WOOD); g.rect(x + 4, 7, 2, h - 8, WOOD_D) } }
  g.rect(0, 0, w, 8, NAVY); g.rect(1, 1, w - 2, 3, '#ffd9ae'); g.rect(1, 4, w - 2, 3, WOOD)
  return g.cv
}
/** The four steps, each a prop with its number on a tag. */
const GOLD = '#fdb731'
const tag = (g: Grid, n: string, x: number, y: number) => { const t = word(n, NAVY); g.board(x, y, 15, 16, { fill: YEL }); g.put(t, x + Math.ceil((15 - t.width) / 2) + 1, y + 3) }
const STEPS: Record<string, (g: Grid) => void> = {
  'step-passport': (g) => { g.board(9, 2, 37, 48, { fill: INKY }); g.rect(13, 3, 1, 46, '#1b2350'); g.rect(18, 7, 23, 1, GOLD); g.rect(18, 44, 23, 1, GOLD); const m = word('M', GOLD); g.put(m, 30 - m.width + 1, 16, { k: 2 }) },
  'step-brief': (g) => { g.board(8, 5, 39, 45, { fill: WOOD_D }); g.rect(12, 9, 31, 37, WHITE); g.rect(20, 0, 15, 9, NAVY); g.rect(21, 1, 13, 7, LAV_D); g.rect(21, 1, 13, 2, LAV); for (let i = 0; i < 5; i++) { g.rect(16, 16 + i * 6, 3, 3, RED); g.rect(22, 17 + i * 6, i % 2 ? 12 : 17, 1, NAVY) } },
  'step-printer': (g) => {
    g.board(3, 1, 46, 49, { fill: DEEP }); g.rect(9, 7, 34, 32, NAVY); g.rect(10, 8, 32, 30, LAV)
    g.rect(4, 2, 44, 1, LAV_D); g.rect(8, 12, 36, 4, NAVY); g.rect(8, 13, 36, 2, LAV_D)
    g.rect(20, 9, 12, 11, NAVY); g.rect(21, 10, 10, 9, RED); g.rect(23, 12, 3, 3, WHITE); g.rect(23, 20, 6, 2, NAVY); g.rect(25, 22, 2, 2, NAVY)
    for (let r = 0; r < 5; r++) { g.rect(24 - r * 2, 25 + r, 4 + r * 4, 1, NAVY); g.rect(25 - r * 2, 25 + r, 2 + r * 4, 1, YEL) } g.rect(18, 30, 16, 6, NAVY); g.rect(19, 30, 14, 5, YEL); g.rect(24, 31, 4, 4, NAVY)
    g.rect(11, 36, 30, 2, NAVY); g.rect(3, 40, 46, 1, NAVY); g.rect(8, 43, 13, 4, NAVY); g.rect(9, 44, 11, 2, SKY); g.rect(40, 43, 4, 4, RED)
  },
  'step-folder': (g) => {
    g.board(4, 14, 20, 12, { fill: '#e0a400' }); g.board(4, 19, 46, 31, { fill: '#e0a400' }); g.board(4, 24, 46, 26, { fill: YEL })
    const row = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']; row.forEach((r, y) => [...r].forEach((c, x) => c === 'X' && g.rect(20 + x * 2, 31 + y * 2, 2, 2, RED)))
  },
}
const prop = (name: string, n: string) => { const g = Grid.make(52, 50); STEPS[name]!(g); tag(g, n, 0, name === 'step-folder' ? 26 : 8); return g.cv }
/** A plot waiting for a workshop: a patch of bare earth, four pegs and a string, and a signpost with nothing on it yet. */
const plot = () => {
  const g = Grid.make(98, 50)
  for (let r = 0; r < 22; r++) { const i = Math.round(12 - r * 0.4) + (r < 2 || r > 19 ? 4 - Math.min(r, 21 - r) * 2 : 0) + Math.floor(hash(r >> 1, 6) * 3), q = Math.floor(hash(r >> 1, 9) * 3); g.rect(i, 26 + r, 98 - i * 2 - q, 1, r > 18 ? '#6b3a1c' : '#9a5a32') }
  for (let i = 0; i < 44; i++) g.rect(14 + Math.floor(hash(i, 3) * 68), 28 + Math.floor(hash(i, 8) * 16), i % 4 ? 1 : 3, 1, i % 3 ? '#6b3a1c' : WOOD)
  for (const [x, y] of [[5, 46], [30, 25], [58, 48], [90, 30]] as const) for (const k of [0, 2, 4]) g.rect(x + k, y - (k === 2 ? 3 : 2), 1, k === 2 ? 3 : 2, '#1c8a4c')
  const string = (x0: number, y0: number, x1: number, y1: number) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) g.rect(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n + 2 * Math.sin(Math.PI * k / n)), 1, 1, WHITE) }
  string(14, 21, 85, 21); string(14, 21, 5, 39); string(85, 21, 92, 39); string(5, 39, 92, 39)
  for (const [x, y] of [[12, 19], [84, 19], [3, 37], [91, 37]] as const) { g.rect(x, y, 4, 9, NAVY); g.rect(x + 1, y + 1, 2, 7, WOOD_L); g.rect(x + 1, y + 1, 2, 2, RED) }
  g.rect(72, 2, 6, 34, NAVY); g.rect(73, 3, 4, 32, WOOD); g.rect(76, 3, 1, 32, WOOD_D)
  g.board(60, 6, 30, 12, { fill: YEL }); for (let r = 0; r < 6; r++) { g.rect(90 + r, 6 + r, 1, 12 - r * 2, NAVY); if (r < 5) g.rect(89 + r, 7 + r, 1, 10 - r * 2, YEL) }
  g.rect(64, 11, 20, 2, NAVY)
  return g.cv
}
/** A chaya kada: a tiled roof, a samovar, glasses on the counter, bananas on a rope. 98 × 84. */
const teaStall = () => {
  const g = Grid.make(98, 84), c = 52
  g.rect(6, 18, 86, 66, NAVY); g.rect(7, 18, 84, 65, '#1f6f6a'); for (let y = 22; y < c; y += 6) g.rect(7, y, 84, 1, '#195c58')
  g.rect(50, 27, 36, 3, NAVY); g.rect(50, 27, 36, 2, WOOD_L)
  for (const [x, col] of [[52, '#f0c987'], [62, RED], [72, YEL]] as const) { g.rect(x, 17, 8, 10, NAVY); g.rect(x + 1, 19, 6, 7, col); g.rect(x + 1, 18, 6, 1, LAV) }
  g.rect(18, 22, 1, 6, NAVY); for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { g.rect(13 + k * 4, 27 + i * 4 - (k === 1 ? 1 : 0), 4, 4, NAVY); g.rect(14 + k * 4, 27 + i * 4 - (k === 1 ? 1 : 0), 2, 3, YEL) }
  g.rect(33, 27, 14, 25, NAVY); g.rect(34, 28, 12, 23, '#d98a2b'); g.rect(35, 28, 3, 23, '#ffd27a'); g.rect(36, 22, 8, 5, NAVY); g.rect(37, 23, 6, 4, LAV_D); g.rect(47, 42, 4, 2, NAVY); g.rect(49, 44, 2, 3, NAVY); g.rect(34, 37, 12, 1, '#a8611a')
  for (const x of [55, 63, 71, 79]) { g.rect(x, 44, 6, 8, NAVY); g.rect(x + 1, 44, 4, 7, '#c9803f'); g.rect(x + 1, 44, 4, 2, '#f7dcb0') }
  g.rect(1, c, 96, 6, NAVY); g.rect(2, c + 1, 94, 2, WOOD_L); g.rect(2, c + 3, 94, 2, WOOD)
  g.rect(4, c + 6, 90, 26, NAVY); g.rect(5, c + 6, 88, 25, WOOD); for (let x = 16; x < 92; x += 11) g.rect(x, c + 6, 1, 25, WOOD_D); g.rect(5, 80, 88, 3, WOOD_D)
  post(g, 5, 18, c - 18, WOOD_D, BARK); post(g, 88, 18, c - 18, WOOD_D, BARK); tiles(g, 1, 0, 96, 20, 10)
  return g.cv
}
const lighthouse = () => {
  const g = Grid.make(32, 92), cx = 16, row = 91
  for (let r = 0; r < 66; r++) { const half = 8 + Math.floor(r / 11), y = row - 66 + r, red = Math.floor(r / 13) % 2; g.rect(cx - half - 1, y, half * 2 + 2, 1, NAVY); g.rect(cx - half, y, half * 2, 1, red ? RED : WHITE); g.rect(cx + half - 3, y, 3, 1, red ? '#ac0422' : LAV) }
  g.rect(cx - 13, row - 70, 26, 4, NAVY); g.rect(cx - 12, row - 69, 24, 2, LAV_D); g.rect(cx - 8, row - 83, 16, 14, NAVY); g.rect(cx - 7, row - 82, 14, 12, YEL); g.rect(cx - 1, row - 82, 2, 12, NAVY)
  for (let r = 0; r < 7; r++) g.rect(cx - 3 - r, row - 90 + r, 6 + r * 2, 1, r === 0 || r === 6 ? NAVY : RED)
  g.rect(cx - 5, row - 14, 10, 14, NAVY); g.rect(cx - 4, row - 13, 8, 13, INKY)
  return g.cv
}
/** A yellow board on two posts, h cells tall in all: a small WEEK over its big number. */
const sign = (n: string, h: number) => {
  const a = word('WEEK', NAVY), b = word(n, NAVY), W = a.width + 9, g = Grid.make(W, h)
  for (const x of [4, W - 8]) { g.rect(x, 0, 4, h, NAVY); g.rect(x + 1, 1, 2, h - 2, LAV_D) }
  g.board(0, 0, W, 41, { fill: YEL }); g.put(a, 5, 4); g.put(b, Math.round((W - (b.width - 1) * 2) / 2) + 1, 17, { k: 2 })
  return g.cv
}
/** The week that is open now: the same board, wide, over a gate to stand in. */
const gate = (n: string, w: number, h: number) => {
  const a = word('WEEK', NAVY), b = word(n, NAVY), g = Grid.make(w, h), x = Math.round((w - a.width - 3 - (b.width - 1) * 2) / 2) + 1
  for (const p of [2, w - 6]) { g.rect(p, 0, 4, h, NAVY); g.rect(p + 1, 1, 2, h - 2, LAV_D) }
  g.board(0, 0, w, 26, { fill: YEL }); g.put(a, x, 13); g.put(b, x + a.width + 3, 3, { k: 2 })
  return g.cv
}
const sealed = () => { const g = Grid.make(44, 42); g.put('Cardboard-box', 5, 16); return g.cv }
const skyline = (w: number) => { const g = Grid.make(w, 60); g.tile('City-skyline', 0, 10); return g.cv }
/** Two poles and a beam to hang a banner on. */
const truss = (w: number, h: number) => { const g = Grid.make(w, h); for (const x of [0, w - 5]) { g.rect(x, 0, 5, h, NAVY); g.rect(x + 1, 1, 2, h - 1, LAV); g.rect(x + 3, 1, 1, h - 1, LAV_D); } g.rect(0, 2, w, 4, NAVY); g.rect(1, 3, w - 2, 2, LAV_D); return g.cv }

/** An art by its name in the page (`data-art`), w × h cells where the page decides its size. */
export function art(name: string, w: number, h: number, o: { cols: number, rows: number, first: number, text: string }) {
  const own: Record<string, () => HTMLCanvasElement> = { house, net, plot, 'tea-stall': teaStall, lighthouse, sealed }
  if (own[name]) return once(name, own[name]!)
  if (name === 'stall') return once(`stall ${w} ${h} ${o.cols} ${o.rows} ${o.first}`, () => stall(w, h, o.cols, o.rows, o.first))
  if (name === 'workshop') return once(`workshop ${w} ${h}`, () => workshop(w, h))
  if (name === 'truss') return once(`truss ${w} ${h}`, () => truss(w, h))
  if (name === 'skyline') return once(`skyline ${w}`, () => skyline(w))
  if (name === 'bench') return once(`bench ${w} ${h}`, () => bench(w, h))
  if (STEPS[name]) return once(name, () => prop(name, o.text))
  if (name === 'sign') return once(`sign ${o.text} ${h}`, () => sign(o.text, h))
  if (name === 'gate') return once(`gate ${o.text} ${w} ${h}`, () => gate(o.text, w, h))
  return piece(name as PieceName)
}
/** A Kerala country boat, 64 cells long. Drawn over Makey's feet, so he stands in it. */
export const canoe = () => once('canoe', () => {
  const g = new Grid(mk(66, 20))
  for (let x = 0; x < 64; x++) { const d = Math.abs(x - 31.5), up = d > 18 ? Math.floor(((d - 18) / 13.5) ** 2 * 9) : 0, top = 10 - up, low = 18 - Math.floor(Math.max(0, d - 14) / 3) - Math.floor(up * 0.35)
    g.rect(x + 1, top - 1, 1, Math.max(3, low - top + 2), NAVY); g.rect(x + 1, top, 1, Math.max(1, low - top), WOOD_D); g.rect(x + 1, top, 1, 2, d > 28 ? YEL : WOOD_L); g.rect(x + 1, Math.max(top + 2, low - 3), 1, 2, BARK) }
  return g.cv
})
export function pin(g: Grid, x: number, y: number) {
  const row = [3, 5, 6, 6, 6, 5, 4, 3, 2, 1, 1]
  row.forEach((r, q) => g.rect(x - r - 1, y - 12 + q, r * 2 + 2, 3, NAVY)); row.forEach((r, q) => g.rect(x - r, y - 11 + q, r * 2, 1, RED)); g.rect(x - 2, y - 9, 4, 4, WHITE)
}
