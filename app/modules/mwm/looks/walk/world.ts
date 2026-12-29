/**
 * The landscape of the long walk: one unbroken stretch from a dawn backwater to the Faire at night. Two scenes share one
 * camera: `back` (sky, hills, ground, river, props) lies under the words, `front` (Makey, his boat, what he holds) over them.
 * The hour belongs to the place, not to the clock: each stop has its own sky, and they meet in a hard, stepped edge.
 * Where he stands on each panel, how large, and what he does there comes from the page (`cam.stands`, measured markers).
 */
import { type Dir, FH, FW, loadKit, marks, mk, type Motion, motion, NAVY, type PieceName, piece, repaint, YEL } from '../../px/kit'
import { clamp, type Grid, hash, loop, step } from '../../px/grid'
import type { Frame, Scene } from '../../px/types'
import { shifting } from '../../px/useShift'
import { BASE, FEET_UP, GRASS, type Hour, PLAN, STARTS, type StopId } from './plan'

/** One panel's place for him, in cells: x from the panel's left, up from the bottom of the screen. ax/ay: the other end of what he holds. */
export interface Stand { x: number, up: number, k: number, m: Motion, d: Dir, hold?: string, ax: number, ay: number }
/** What the scroll says. Cells, except `p` (panels walked). `bank`: rows from the bottom to the river's far bank. */
export const cam = { x: 0, p: 0, pw: 288, set: 'd' as 'd' | 'm', dir: 1, moving: false, fast: false, bank: 48, stands: [] as Stand[] }

const once = new Map<string, HTMLCanvasElement>()
const paint = (n: PieceName, key: string, map: Record<string, string>) => { const k = n + key; if (!once.has(k)) once.set(k, repaint(piece(n), map)); return once.get(k)! }
const bands = (...c: string[]) => Object.fromEntries(['#3a2fa8', '#7a3cb0', '#c2459a', '#f0566b', '#ff8a4a', '#ffc04a'].map((f, i) => [f, c[i]!]))
const grass = (a: string, b: string, c: string) => ({ '#2fb56b': a, '#1f8f5a': b, '#6fde8f': c })
const HOURS: Record<Hour, { sky: [PieceName, Record<string, string>], hill: string, grass: Record<string, string> }> = {
  dawn: { sky: ['Sunset-sky', bands('#a9daf5', '#c4e3f0', '#e2e9e4', '#fbe6cb', '#ffd9ab', '#ffcb8a')], hill: '#8fc4a8', grass: {} },
  day: { sky: ['Sky-blue', {}], hill: '#6cc7a0', grass: {} },
  noon: { sky: ['Sky-blue', { '#9fd5f4': '#7cc5f2' }], hill: '#58b98f', grass: {} },
  gold: { sky: ['Sunset-sky', bands('#9fd5f4', '#cbe0dc', '#f1e4bd', '#ffdf9c', '#ffd27a', '#ffc55c')], hill: '#a9a05a', grass: grass('#52ad55', '#33804a', '#a5d95e') },
  dusk: { sky: ['Sunset-sky', {}], hill: '#5a2f86', grass: grass('#23765f', '#175549', '#3fa377') },
  night: { sky: ['Night-sky', { '#fefefe': '#0b1550', '#a9b1fa': '#0b1550', '#fde305': '#0b1550' }], hill: '#0d1a5e', grass: grass('#14573f', '#0d3d33', '#2b8a5c') },
}

/** Props along the way: [stop, panels in, cells from there, piece, rows above the bottom, flip]. They stay clear of plain words. */
type Prop = [StopId, number, number, PieceName, number, boolean?]
const PROPS: Record<'d' | 'm', Prop[]> = {
  d: [['hero', 0.97, 0, 'Bush', 22], ['rewards', 0.98, -30, 'Palm-tree', 23], ['challenges', 0, -40, 'Palm-tree', 23], ['how', 0, 4, 'Bush', 21], ['how', 0.93, 0, 'Palm-tree', 22], ['how', 2, -16, 'Bush', 21],
    ['passport', 0, -10, 'Palm-tree', 23], ['passport', 0.93, 0, 'Bush', 21]],
  m: [['hero', 0.93, 0, 'Bush', 22], ['rewards', 0.95, 0, 'Palm-tree', 23], ['rewards', 1.94, 0, 'Bush', 21], ['challenges', 0.92, 0, 'Bush', 21], ['how', 0, -28, 'Palm-tree', 23], ['how', 0.9, 0, 'Bush', 21], ['how', 1.94, 0, 'Bush', 21],
    ['passport', 0.08, 0, 'Bush', 21], ['passport', 0.9, 0, 'Palm-tree', 22]],
}
const at = (id: StopId) => STARTS[cam.set][PLAN.findIndex(p => p.id === id)]! * cam.pw
const span = (id: StopId) => PLAN.find(p => p.id === id)![cam.set] * cam.pw
/** The river runs through the whole of "where"; the boat goes from bank to bank. */
const river = () => { const a = at('where') - 8, b = at('where') + span('where') - 10; return { a, b, from: a + 52, to: b - 52 } }

/** Clip to one stop's stretch; its left and right edges are stairs of 8-cell blocks. */
function stretch(g: Grid, x0: number, x1: number, first: boolean, last: boolean, draw: () => void) {
  const c = g.g; c.save(); c.beginPath()
  for (let y = 0, i = 0; y < g.h; y += 8, i++) { const o = Math.floor(hash(i, 4) * 4) * 8 - 16, a = first ? -20 : x0 + o, b = last ? g.w + 20 : x1 + o; if (b > 0 && a < g.w) c.rect(Math.round(a), y, Math.round(b - a), 8) }
  c.clip(); draw(); c.restore()
}

export const back: Scene = {
  still: 1.6,
  draw({ g, h, w, t, still }: Frame) {
    const G = h - GRASS, far = still ? 1 : 0.4, wide = cam.set === 'd'
    PLAN.forEach((p, i) => {
      const x0 = at(p.id) - cam.x, x1 = x0 + span(p.id)
      if (x1 < -24 || x0 > w + 24) return
      const H = HOURS[p.sky], same = i > 0 && PLAN[i - 1]!.sky === p.sky
      stretch(g, same ? x0 - 40 : x0, x1, i === 0, i === PLAN.length - 1, () => {
        g.sky(paint(H.sky[0], p.sky, H.sky[1]), G + 14)
        const cloud = (n: PieceName, x: number, up: number) => g.put(n, loop(x - cam.x * far * 0.6 + step(t, 1), 40, w), h - up)
        if (p.sky === 'day' || p.sky === 'noon') { cloud('White-cloud-large', w * 0.2, 60); cloud('White-cloud-small', w * 0.62, 52); cloud('White-cloud-wide', w * 0.95, 57) }
        if (p.sky === 'night') {
          // stars keep clear of the words: right of them on wide screens, in the band under them on phones
          for (let s = 0; s < 70; s++) {
            const fx = hash(s, 8) * span(p.id), y = Math.floor(hash(s, 9) * (h - 70)), px = fx / cam.pw
            if (wide ? px < 0.56 : y < h * 0.62) continue
            if ((step(t, 2) + s) % 7 === 0) continue
            const x = Math.round(x0 + fx)
            if (s % 6) g.rect(x, y, 1, 1, s % 3 ? '#a9b1fa' : YEL); else { g.rect(x - 1, y, 3, 1, '#ffffff'); g.rect(x, y - 1, 1, 3, '#ffffff') }
          }
          g.tile('City-skyline', G - 38, cam.x * far)
        } else if (p.id !== 'where' && p.id !== 'hero') g.tile(paint('Pale-hills', p.sky, { '#6cc7a0': H.hill }), G - 26, cam.x * far)
        if (p.id === 'hero') { // the backwater behind the first bank, the sun coming up behind him
          const s = cam.stands[0], sx = x0 + (s?.x ?? w * 0.7), k = s?.k ?? 1
          g.put('Sun', sx - 15 * k - 18 * k, G - 10 - 24 * k, { k })
          g.rect(0, G - 10, w, 12, '#1c7fd6'); g.rect(0, G - 10, w, 1, '#8fd6f7')
          for (let r = 0; r < 14; r++) if ((step(t, 1.5) + r) % 4) g.rect(Math.floor(hash(r, 31) * w), G - 7 + Math.floor(hash(r, 32) * 5), 5, 1, '#5fb0ee')
          if (!wide) g.put('Kerala-houseboat', x0 + 8 + step(t, 0.5) % 12, G - 27 + (step(t, 1) % 2))
        }
        g.ground(paint('Plain-grass', p.sky, H.grass), G, cam.x)
      })
    })
    // the river, between two stepped banks
    const r = river(), a = r.a - cam.x, b = r.b - cam.x
    if (b > 0 && a < w) {
      const deep = cam.bank, top = h - deep, c = g.g, gold = paint('Plain-grass', 'gold', HOURS.gold.grass)
      c.save(); c.beginPath(); for (let y = top, i = 0; y < h; y += 4, i++) { const o = Math.min(i, 15) * 2; c.rect(Math.round(a) - o + 24, y, Math.round(b - a) + o * 2 - 48, 4) } c.clip()
      g.rect(0, top, w, deep, '#1c7fd6')
      for (let s = 0; s < 90; s++) { const x = Math.floor(hash(s, 21) * (r.b - r.a)) + Math.round(a), y = top + 9 + Math.floor(hash(s, 22) * (deep - 10)), n = 3 + Math.floor(hash(s, 23) * 5); if ((step(t, 1.5) + s) % 5) g.rect(x + (step(t, 2) + s) % 3, y, n, 1, s % 4 ? '#5fb0ee' : '#ffd27a') }
      for (let x = -((cam.x % 240) + 240) % 240; x < w; x += 240) c.drawImage(gold, 0, 0, 240, 7, x, top, 240, 7)
      g.rect(0, top + 7, w, 1, '#7a5a2c'); g.rect(0, top + 8, w, 1, '#8fd6f7')
      c.restore()
    }
    for (const [id, n, dx, name, up, flip] of PROPS[cam.set]) { const x = at(id) + Math.round(n * cam.pw) + dx - cam.x; if (x < w && x > -110) g.stand(name, x, h - up, { flip }) }
    // the Faire on phones: a stage under the date
    const f = at('faire') - cam.x
    if (!wide && f < w) { const x = f + Math.round((w - 120) / 2); g.stand('Stage', x, h - BASE); g.put('Bunting', x, h - BASE - 62); g.rect(x, h - BASE - 63, 2, 34, '#7176af'); g.rect(x + 118, h - BASE - 63, 2, 34, '#7176af') }
  },
}

// ---- Makey ----
const film: Record<string, HTMLCanvasElement[]> = {}
const dark = new Map<HTMLCanvasElement, HTMLCanvasElement>()
const asked = new Set<string>()
/** The frames, once they are here; asks for them the first time. */
function reel(m: Motion, d: Dir) { const k = m + d; if (!asked.has(k)) { asked.add(k); void motion(m, d).then((f) => { film[k] = f }) } return film[k] }
const night = (c: HTMLCanvasElement) => { if (!dark.has(c)) dark.set(c, marks(c)); return dark.get(c)! }
/** Steady frames of a motion for holding something: the arm stays out. */
const HOLD: Partial<Record<Motion, [number, number]>> = { Point: [10, 40], Press: [6, 17] }
/** His outstretched hand in a frame, from the middle of his feet: the outermost pixels on that side. */
const hands = new Map<HTMLCanvasElement, [number, number]>()
function hand(c: HTMLCanvasElement, right: boolean): [number, number] {
  let v = hands.get(c)
  if (!v) {
    const d = c.getContext('2d')!.getImageData(0, 0, FW, FH).data, red = (x: number, y: number) => d[(y * FW + x) * 4 + 3]! > 0
    v = [0, 30]
    for (let i = 0; i < FW; i++) { const x = right ? FW - 1 - i : i, ys: number[] = []; for (let y = 28; y < 52; y++) if (red(x, y)) ys.push(y); if (ys.length) { v = [x - (FW >> 1), 59 - ys[ys.length >> 1]!]; break } }
    hands.set(c, v)
  }
  return v
}
let boat: HTMLCanvasElement | null = null
/** A vallam: the long canoe of the backwaters. 96 × 17 cells; he stands on its deck (row 5). */
function vallam() {
  const c = mk(96, 17), g = c.getContext('2d')!, px = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, h) }
  for (const [y, x, n] of [[0, 0, 6], [1, 0, 8], [3, 1, 9]] as const) { px(x, y, n, 2, NAVY); px(96 - x - n, y, n, 2, NAVY) }
  for (let y = 4; y < 16; y++) { const i = Math.round(((y - 4) / 12) ** 1.6 * 16) + 2; px(i, y, 96 - i * 2, 1, NAVY); if (y > 5 && y < 15) px(i + 2, y, 92 - i * 2, 1, y < 8 ? '#e2a560' : y < 12 ? '#c07a3c' : '#94582a') }
  px(2, 1, 4, 2, '#c07a3c'); px(90, 1, 4, 2, '#c07a3c'); for (let x = 18; x < 80; x += 12) px(x, 8, 1, 6, '#94582a')
  return c
}
/** The Pico's cable, from the drawing's cut edge (its last column goes on) to his hand. */
function cable(g: Grid, x0: number, y0: number, x1: number, y1: number) {
  const src = piece('Pico-breadboard'), n = 17, col = src.width - 1, top = CABLE - 8, lead = 10, dir = x1 >= x0 ? 1 : -1
  const pts: [number, number][] = []
  for (let i = 0; i <= lead; i++) pts.push([x0 + i, y0])
  const xa = x0 + lead, bend = 40
  for (let i = 1; i <= bend; i++) { const q = i / bend, e = q * q * (3 - 2 * q); pts.push([Math.round(xa + (x1 - xa) * (dir > 0 ? q : e)), Math.round(y0 + (y1 - y0) * (dir > 0 ? e : q))]) }
  const flat = dir > 0 && Math.abs(y1 - y0) < Math.abs(x1 - xa) * 1.2
  let [px, py] = pts[0]!
  const blob = (x: number, y: number, r: number, c: string) => g.rect(x - r, y - r, r * 2 + 1, r * 2 + 1, c)
  const line = (r: number, c: string, dy = 0) => { [px, py] = pts[0]!; for (const [x, y] of pts) { const s = Math.max(Math.abs(x - px), Math.abs(y - py), 1); for (let j = 1; j <= s; j++) blob(Math.round(px + (x - px) * j / s), Math.round(py + (y - py) * j / s) + dy, r, c); [px, py] = [x, y] } }
  if (flat) { for (const [x, y] of pts) if (x >= px) { for (let xx = px; xx <= x; xx++) g.g.drawImage(src, col, top, 1, n, xx, y - 8, 1, n); px = x } } else { line(4, NAVY); line(3, '#f31d23'); line(0, '#c4000f', 2) }
}
/** The row of the cable's middle in the drawing. */
export let CABLE = 36
/** A lid between its hinge and his hand. */
function lid(g: Grid, x0: number, y0: number, x1: number, y1: number) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), at = (i: number) => [Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)] as const
  for (const [r, c] of [[2, NAVY], [1, '#d99a4e']] as const) for (let i = r === 1 ? 1 : 0; i <= n + (r === 1 ? 3 : 4); i++) { const [x, y] = at(i); g.rect(x - r, y - r, r * 2 + 1, r * 2 + 1, c) }
  for (let i = 1; i <= n + 3; i++) { const [x, y] = at(i); g.rect(x, y - 1, 1, 1, '#eeb56a') }
}
/** The rubber stamp in his hand. */
function stamper(g: Grid, x: number, y: number, s: number) { const px = (a: number, b: number, w: number, h: number, c: string) => g.rect(s > 0 ? x + a : x - a - w, y + b, w, h, c); px(-1, -3, 9, 7, NAVY); px(0, -2, 7, 5, '#c07a3c'); px(7, -9, 6, 19, NAVY); px(8, -8, 3, 17, '#eeb56a'); px(11, -8, 2, 17, '#f31d23') }

let restAt = -1, restKey = ''
export const front: Scene = {
  still: 1.6,
  load: async () => {
    await loadKit()
    boat = vallam()
    const p = piece('Pico-breadboard'), d = p.getContext('2d')!.getImageData(p.width - 1, 0, 1, p.height).data, ys: number[] = []
    for (let y = 0; y < p.height; y++) if (d[y * 4 + 3]) ys.push(y)
    if (ys.length) CABLE = Math.round((ys[0]! + ys.at(-1)!) / 2)
    const todo: [Motion, Dir][] = [['Walk', 'Right'], ['Walk', 'Left'], ['Run', 'Right'], ['Run', 'Left'], ...cam.stands.map(s => [s.m, s.d] as [Motion, Dir])]
    await Promise.all(todo.map(async ([m, dd]) => { asked.add(m + dd); film[m + dd] = await motion(m, dd) }))
  },
  draw({ g, w, h, n, t, still }: Frame) {
    g.clear()
    const S = cam.stands, last = S.length - 1
    if (last < 0) return
    const p = clamp(cam.p, 0, last), i = Math.round(p), here = S[i]!, home = Math.abs(p - i) < 0.04 && !(cam.moving && Math.abs(p - i) > 0.012)
    const a = S[Math.floor(p)]!, b = S[Math.ceil(p)]!, f = p - Math.floor(p)
    const sx = Math.round(a.x + (b.x - a.x) * f), mx = cam.x + sx, r = river(), k = home ? here.k : 1
    // off a crate at the start of a stretch, up onto the next at its end
    const up = home ? here.up : f < 0.2 ? Math.round(FEET_UP + (a.up - FEET_UP) * (1 - (f / 0.2) ** 2)) : f > 0.8 ? Math.round(FEET_UP + (b.up - FEET_UP) * (1 - ((1 - f) / 0.2) ** 2)) : FEET_UP
    const bx = Math.round(clamp(mx, r.from, r.to)), afloat = mx > r.from && mx < r.to, onDeck = mx > r.from - 44 && mx < r.to + 44
    const bob = still ? 0 : step(t, 1.2) % 2, feet = h - up + (onDeck ? bob : 0)
    if (boat && bx - cam.x > -100 && bx - cam.x < w + 100) { const kk = afloat ? k : 1, y = h - FEET_UP - 5 * kk + bob, x = bx - cam.x; g.put(boat, x - 48 * kk, y, { k: kk }); g.rect(x - 34 * kk, y + 15 * kk, 68 * kk, 2 * kk, '#1c7fd6'); g.rect(x - 40 * kk + (n >> 3) % 3, y + 15 * kk, 80 * kk, kk, '#8fd6f7') }
    if (shifting()) return
    const stop = PLAN[PLAN.findLastIndex((_, j) => cam.p + 0.5 >= STARTS[cam.set][j]!)] ?? PLAN[0], dusk = stop.sky === 'dusk' || stop.sky === 'night'
    let c: HTMLCanvasElement | undefined, held = false
    if (!home && cam.moving && !still && !afloat) { restAt = -1; const reelNow = reel(cam.fast ? 'Run' : 'Walk', cam.dir > 0 ? 'Right' : 'Left'); if (reelNow) c = reelNow[((Math.floor(mx / (cam.fast ? 9 : 5)) * cam.dir) % reelNow.length + reelNow.length) % reelNow.length] }
    else {
      const seq = reel(here.m, here.d), key = here.m + here.d + i
      if (restAt < 0 || restKey !== key) { restAt = n; restKey = key }
      if (seq) {
        const [lo, hi] = here.hold ? HOLD[here.m] ?? [0, seq.length - 1] : [0, seq.length - 1], len = hi - lo + 1, q = still ? Math.min(12, len - 1) : n - restAt
        c = seq[here.hold ? lo + (q % (len * 2) < len ? q % len : len - 1 - q % len) : q % len]
        held = home && !!here.hold
      }
    }
    if (!c) return
    if (held) {
      const right = here.d.endsWith('right'), [hx, hy] = hand(c, right), x = sx + hx * k, y = feet - hy * k, ax = here.ax + i * cam.pw - cam.x, ay = h - here.ay
      if (here.hold === 'cable') cable(g, ax - 1, ay, x, y)
      if (here.hold === 'lid') lid(g, ax, ay, x, y - 3)
      if (here.hold === 'stamp') stamper(g, x, y, right ? 1 : -1)
    }
    g.actor(dusk ? night(c) : c, sx, feet, k)
  },
}
