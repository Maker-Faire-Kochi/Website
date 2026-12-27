/** Drawing in cells. A Grid is a canvas with ONE pixel per cell; CSS enlarges it by `--u` (px.css). Nothing lands between cells. */
import { ctxOf, FEET, FW, mk, type PieceName, piece } from './kit'

export class Grid {
  g: CanvasRenderingContext2D
  constructor(public cv: HTMLCanvasElement) { this.g = ctxOf(cv) }
  static make(w: number, h: number) { return new Grid(mk(w, h)) }
  get w() { return this.cv.width }
  get h() { return this.cv.height }
  clear() { this.g.clearRect(0, 0, this.w, this.h) }
  rect(x: number, y: number, w: number, h: number, col: string) {
    this.g.fillStyle = col
    this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  /** Art at its top left, in cells. k: whole enlargement. */
  put(c: HTMLCanvasElement | PieceName, x: number, y: number, { k = 1, flip = false } = {}) {
    const s = typeof c === 'string' ? piece(c) : c, g = this.g
    x = Math.round(x); y = Math.round(y)
    if (x > this.w || y > this.h || x + s.width * k < 0 || y + s.height * k < 0) return
    if (!flip) { g.drawImage(s, x, y, s.width * k, s.height * k); return }
    g.save(); g.translate(x + s.width * k, y); g.scale(-1, 1); g.drawImage(s, 0, 0, s.width * k, s.height * k); g.restore()
  }
  /** Art standing on row `row`. */
  stand(c: HTMLCanvasElement | PieceName, x: number, row: number, o: { k?: number, flip?: boolean } = {}) {
    const s = typeof c === 'string' ? piece(c) : c
    this.put(s, x, row - s.height * (o.k ?? 1), o)
  }
  /** Makey (a motion frame) by the middle of his feet. Never `flip` him: the light would come from the wrong side; ask for the other `dir`. */
  actor(frame: HTMLCanvasElement, cx: number, feet: number, k = 1) { this.put(frame, cx - Math.floor(FW / 2) * k, feet - FEET * k, { k }) }
  /** A strip repeated across the page, moved by whole cells. */
  tile(c: HTMLCanvasElement | PieceName, y: number, dx = 0) {
    const s = typeof c === 'string' ? piece(c) : c
    for (let x = -(((Math.round(dx) % s.width) + s.width) % s.width); x < this.w; x += s.width) this.put(s, x, y)
  }
  /** A kit sky (240 × 135) for any size: columns repeat, the last row stays on `y`, its first row's colour fills the rest above. */
  sky(c: HTMLCanvasElement | PieceName, y: number, dx = 0) {
    const s = typeof c === 'string' ? piece(c) : c, top = Math.round(y) - s.height
    if (top > 0) this.rect(0, 0, this.w, top, colourAt(s, s.width >> 1, 0))
    this.tile(s, top, dx)
  }
  /** A kit ground from row `y` down to the bottom, its last row's colour below it. */
  ground(c: HTMLCanvasElement | PieceName, y: number, dx = 0) {
    const s = typeof c === 'string' ? piece(c) : c
    this.rect(0, y + 4, this.w, this.h, colourAt(s, 2, s.height - 1))
    this.tile(s, y, dx)
  }
  /** The kit's window edge: a filled board with stepped corners. */
  board(x: number, y: number, w: number, h: number, { fill = '#ffffff', edge = '#0c1443', shadow = '' } = {}) {
    if (shadow) { this.rect(x + 3, y + 2, w, h, shadow) }
    this.rect(x + 1, y, w - 2, h, edge); this.rect(x, y + 1, w, h - 2, edge)
    this.rect(x + 1, y + 1, w - 2, h - 2, fill)
  }
}
const colours = new WeakMap<HTMLCanvasElement, Map<string, string>>()
export function colourAt(c: HTMLCanvasElement, x: number, y: number) {
  const m = colours.get(c) ?? colours.set(c, new Map()).get(c)!, key = x + ',' + y
  if (!m.has(key)) { const [r, g, b] = ctxOf(c).getImageData(x, y, 1, 1).data; m.set(key, `rgb(${r},${g},${b})`) }
  return m.get(key)!
}
/** Whole steps: nothing glides in this world. */
export const step = (t: number, perSecond: number) => Math.floor(t * perSecond)
/** A place that wraps round: for clouds, boats and birds. */
export const loop = (x: number, w: number, page: number) => ((((x + w) % (page + w * 2)) + page + w * 2) % (page + w * 2)) - w
/** The same number for the same i, every time. */
export const hash = (i: number, s = 1) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v) }
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
