/**
 * The sea chart. The page IS the chart: the layout (CSS) says where each land, building and Makey stands, by elements with
 * data-land, data-art and data-makey, and this file draws them there, in whole cells. So the words on a shelf, a banner or
 * a signboard are real HTML and stay on it. Scrolling takes Makey by boat from stop to stop.
 */
import { FEET, FW, marks, type Motion, motion } from '../../px/kit'
import { clamp, type Grid, hash, step } from '../../px/grid'
import type { Frame } from '../../px/types'
import { art, canoe, land, LAND_PAD, pin } from './draw'

type Pt = [number, number]
interface Box { x: number, y: number, w: number, h: number }
interface Land extends Box { kind: string, k: number, shoal: number }
interface Art { cv: HTMLCanvasElement, x: number, y: number, k: number, name: string }
interface Stop { id: string, top: number, lands: Land[], arts: Art[], x: number, y: number, k: number, frames: HTMLCanvasElement[], still: number, back: number, front: number }
interface Leg { from: Pt, to: Pt, total: number, at: (s: number) => Pt, a: number, b: number }
type Dir = 'Front-right' | 'Front-left'

export class Chart {
  stops: Stop[] = []
  legs: Leg[] = []
  calm: Box[] = []
  /** Words, boards and buildings: the route is not drawn behind them. */
  solid: Box[] = []
  private boards: Box[] = []
  /** The whole chart, in cells. */
  w = 1; h = 1
  private acts = new Map<string, HTMLCanvasElement[]>()
  private ride: Record<Dir, HTMLCanvasElement> | null = null
  private last = 0; private way = 1

  async load(root: HTMLElement) {
    const want = [...root.querySelectorAll<HTMLElement>('[data-makey]')].map(e => [e.dataset.makey as Motion, e.dataset.dir as Dir] as const)
    await Promise.all(want.map(async ([m, d]) => this.acts.set(m + d, (await motion(m, d)).map(c => marks(c, '#ffffff')))))
    const [r, l] = await Promise.all([motion('Thumbs-up', 'Front-right'), motion('Thumbs-up', 'Front-left')])
    this.ride = { 'Front-right': r[0]!, 'Front-left': l[0]! }
  }
  /** Read the layout again: after a resize, new words, or an answer opening. */
  measure(root: HTMLElement, u: number) {
    const o = root.getBoundingClientRect(), H = innerHeight / u
    const box = (e: Element): Box => { const r = e.getBoundingClientRect(); return { x: Math.round((r.left - o.left) / u), y: Math.round((r.top - o.top) / u), w: Math.round(r.width / u), h: Math.round(r.height / u) } }
    const shown = (s: Element, q: string) => [...s.querySelectorAll<HTMLElement>(q)].filter(e => e.getClientRects().length)
    this.w = Math.round(o.width / u); this.h = Math.round(o.height / u)
    this.calm = shown(root, '[data-calm]').map(box)
    this.stops = shown(root, '[data-stop]').map((s) => {
      const k = Number(getComputedStyle(s).getPropertyValue('--k')) || 1
      const lands = shown(s, '[data-land]').map(e => ({ ...box(e), kind: e.dataset.land!, k, shoal: Number(getComputedStyle(e).getPropertyValue('--shoal')) || 12 }))
      const arts = shown(s, '[data-art]').map((e) => { const b = box(e), cs = getComputedStyle(e), cv = art(e.dataset.art!, b.w, b.h, { cols: Number(cs.getPropertyValue('--cols')) || 1, rows: Number(cs.getPropertyValue('--rows')) || 1, first: Number(cs.getPropertyValue('--first')) || 1, text: e.dataset.text ?? '' }); return { cv, k, name: e.dataset.art!, x: Math.round(b.x + b.w / 2 - cv.width * k / 2), y: b.y + b.h - cv.height * k } })
      const m = shown(s, '[data-makey]')[0]!, at = box(m), on = lands.find(l => at.x >= l.x && at.x <= l.x + l.w && at.y >= l.y && at.y <= l.y + l.h) ?? lands[0]!
      return { id: s.id, top: box(s).y, lands, arts, x: at.x, y: at.y, k, frames: this.acts.get(m.dataset.makey! + m.dataset.dir!) ?? [], still: Number(m.dataset.still) || 0, back: on.y, front: on.y + on.h }
    })
    this.boards = shown(root, '[data-stop] .px-board, .im-book').map(box)
    this.solid = [...this.calm, ...this.boards, ...this.stops.flatMap(s => s.arts.map(a => ({ x: a.x, y: a.y, w: a.cv.width * a.k, h: a.cv.height * a.k })))]
    this.legs = this.stops.slice(1).map((b, i) => {
      const s = this.stops[i]!, from: Pt = [s.x, s.front + 8], to: Pt = [b.x, b.back - 2], L = to[1] - from[1], bend = (i % 2 ? -1 : 1) * Math.min(26, this.w * 0.09)
      const c1: Pt = [from[0] + bend, from[1] + L * 0.4], c2: Pt = [Math.max(to[0], this.w * 0.62), to[1] - L * 0.4], pts: Pt[] = []
      for (let k = 0; k <= 80; k++) { const t = k / 80, q = 1 - t; pts.push([0, 1].map(j => q ** 3 * from[j]! + 3 * q * q * t * c1[j]! + 3 * q * t * t * c2[j]! + t ** 3 * to[j]!) as Pt) }
      const len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k - 1]! + Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]))
      const total = len.at(-1)!, a = Math.max(s.top + H * 0.06, s.y - H * 0.3)
      return { from, to, total, a, b: Math.max(a + 10, b.top - H * 0.04), at: (d: number): Pt => { let k = 1; while (k < len.length - 1 && len[k]! < d) k++; const f = clamp((d - len[k - 1]!) / Math.max(0.01, len[k]! - len[k - 1]!)); return [pts[k - 1]![0] + (pts[k]![0] - pts[k - 1]![0]) * f, pts[k - 1]![1] + (pts[k]![1] - pts[k - 1]![1]) * f] } }
    })
  }
  /** Where he is when the page's top edge is at row y. */
  me(y: number) {
    const i = this.legs.findIndex(l => y < l.b)
    if (i < 0) { const s = this.stops.at(-1)!; return { x: s.x, y: s.y, stop: this.stops.length - 1, sail: -1 } }
    const l = this.legs[i]!, s = this.stops[i]!
    if (y <= l.a) return { x: s.x, y: s.y, stop: i, sail: -1 }
    const [x, Y] = l.at(clamp((y - l.a) / (l.b - l.a)) * l.total); return { x, y: Y, stop: i, sail: i }
  }
  /** The stop whose words are on the screen. */
  here(y: number, h: number) { return Math.max(0, this.stops.findLastIndex(s => s.top <= y + h * 0.4)) }

  /** T: the row of the page at the canvas's top. y: the row at the screen's top. */
  draw({ g, w, h, t, n, still }: Frame, T: number, y: number, makey: boolean) {
    const calm = this.calm.filter(c => c.y < T + h && c.y + c.h > T), quiet = (x: number, Y: number, r = 3) => calm.some(c => x > c.x - r - 5 && x < c.x + c.w + r && Y > c.y - r && Y < c.y + c.h + r)
    g.rect(0, 0, w, h, '#1767bb')
    const G = 96
    for (let x = G >> 1; x < w; x += G) for (let q = T - (T % 6); q < T + h; q += 6) if (!quiet(x, q)) g.rect(x, q - T, 1, 3, '#1f74ca')
    for (let q = T - (T % G); q < T + h; q += G) for (let x = 0; x < w; x += 6) if (!quiet(x, q)) g.rect(x, q - T, 3, 1, '#1f74ca')
    const C = 34, R = 22, sway = step(t, 1.5)
    for (let a = 0; a <= w / C; a++) for (let b = Math.floor(T / R) - 1; b <= (T + h) / R; b++) {
      const z = hash(a * 31 + b * 17, 4); if (z < 0.5) continue
      const x = a * C + Math.floor(hash(a + b * 57, 1) * 22) + ((sway + a + b) % 2), q = b * R + Math.floor(hash(a * 13 + b, 2) * 14)
      if (quiet(x, q, 6)) continue
      g.rect(x, q - T, 5, 1, '#4db2ee'); g.rect(x + 1, q - 1 - T, 3, 1, '#4db2ee'); if (z > 0.82) g.rect(x + 8, q - T, 4, 1, '#4db2ee')
    }
    const m = this.me(y); if (Math.abs(y - this.last) > 0.4) { this.way = y < this.last ? -1 : 1; this.last = y }
    const near = (s: Stop) => s.lands.some(l => l.y < T + h + 20 && l.y + l.h > T - 20) || s.arts.some(a => a.y < T + h && a.y + a.cv.height * a.k > T)
    const seen = this.stops.map((s, i) => ({ s, i })).filter(({ s }) => near(s))
    for (const { s } of seen) for (const l of s.lands) this.land(g, l, T, true)
    for (const { s } of seen) for (const l of s.lands) { const q = step(t, 1.5) % 3; for (let x = 6 + q * 3; x < l.w - 8; x += 17) if (!quiet(l.x + x, l.y + l.h + 16)) g.rect(l.x + x, l.y + l.h + 15 + (x % 3) - T, 7, 1, '#8fd6f7') }
    // the route: white where he has been
    const solid = this.solid.filter(b => b.y < T + h + 12 && b.y + b.h > T - 12), hid = (x: number, Y: number) => solid.some(b => x > b.x - 7 && x < b.x + b.w + 7 && Y > b.y - 7 && Y < b.y + b.h + 5)
    this.legs.forEach((l, i) => { if (l.to[1] < T || l.from[1] > T + h) return; const done = i < m.stop ? 1 : i > m.stop || m.sail < 0 ? 0 : clamp((y - l.a) / (l.b - l.a)); for (let s = 20; s < l.total - 6; s += 11) { const [x, q] = l.at(s); if (hid(x, q + 8)) continue; g.rect(x - 2, q + 7 - T, 5, 3, '#0f4f96'); g.rect(x - 2, q + 6 - T, 5, 3, s / l.total < done ? '#ffffff' : '#fee107') } })
    this.life(g, t, T, w)
    const boat = () => {
      const X = Math.round(m.x), Y = Math.round(m.y) - T + (step(t, 2) % 2), l = this.legs[m.sail]!, ahead = l.at(clamp((y - l.a) / (l.b - l.a)) * l.total + 6)[0] >= m.x ? 1 : -1, d: Dir = ahead * this.way > 0 ? 'Front-right' : 'Front-left'
      // never behind words, on the sea or on a board: he is out of the picture until he has passed them
      if ([...calm, ...this.boards].some(c => X + 33 > c.x && X - 33 < c.x + c.w && m.y + 9 > c.y && m.y - 46 < c.y + c.h)) return
      if (makey && this.ride) g.put(this.ride[d], X - Math.floor(FW / 2), Y - FEET)
      g.put(canoe(), X - 33, Y - 12); g.rect(X - 20, Y + 7, 14, 1, '#8fd6f7'); g.rect(X + 4, Y + 7, 16, 1, '#8fd6f7')
    }
    for (const { s, i } of seen) { if (m.sail >= 0 && i === m.sail + 1) boat(); this.place(g, s, T, t) }
    if (m.sail >= 0 && !seen.some(q => q.i === m.sail + 1)) boat()
    if (m.sail >= 0) { const s = this.stops[this.way > 0 ? m.sail + 1 : m.sail]!; pin(g, s.x, s.y - 6 - (step(t, 3) % 2) * 2 - T); return }
    const s = this.stops[m.stop]!
    if (makey && s.frames.length) g.actor(s.frames[still ? s.still : n % s.frames.length]!, s.x, s.y - T, s.k)
  }
  private land(g: Grid, l: Land, T: number, water: boolean) { g.put(land(l.kind, Math.round(l.w / l.k), Math.round(l.h / l.k), water, l.shoal), l.x - LAND_PAD * l.k, l.y - LAND_PAD * l.k - T, { k: l.k }) }
  private place(g: Grid, s: Stop, T: number, t: number) {
    for (const l of s.lands) this.land(g, l, T, false)
    s.arts.forEach((a, i) => { g.put(a.cv, a.x, a.y - T, { k: a.k }); if (a.name === 'sealed') { const d = (step(t, 1) + i) % 2; g.put('White-cloud-large', a.x + 2 + d, a.y + 6 - T); g.put('White-cloud-large', a.x + 9 - d, a.y + 10 - T) } if (a.name === 'tea-stall' && step(t, 2) % 3) g.put('Steam', a.x + 34, a.y + 8 - (step(t, 2) % 3) - T) })
  }
  /** A houseboat or a cloud in the open water between two stops. */
  private life(g: Grid, t: number, T: number, w: number) {
    this.legs.forEach((_, i) => {
      const y = this.stops[i + 1]!.top - 12, left = i % 2 === 0, x = (left ? 0.06 : 0.12) * w + step(t, i % 2 ? 1 : 1.5) % 40
      if (y < T - 40 || y > T + g.h + 40) return
      g.put(i % 2 ? 'White-cloud-large' : 'Kerala-houseboat', x, y - T - 14)
    })
  }
}
/** The compass rose, 33 × 33 cells: the needle points at one of eight ways. */
export function compass(g: Grid, c: number, cy: number, eighth: number) {
  for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) { const r = Math.hypot(x, y); if (r <= 11.3) g.rect(c + x, cy + y, 1, 1, r > 9.6 ? '#fee107' : '#ffffff') }
  const a = eighth * Math.PI / 4, dx = Math.sin(a), dy = -Math.cos(a)
  for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const along = x * dx + y * dy, off = Math.abs(x * dy - y * dx); if (Math.abs(along) < 9 && off <= 3.4 * (1 - Math.abs(along) / 9)) g.rect(c + x, cy + y, 1, 1, along > 0 ? '#f31d23' : '#7176af') }
}
