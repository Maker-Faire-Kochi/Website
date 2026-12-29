/**
 * The Makey 8-bit kit in the browser. Every drawing is stored at ONE pixel per cell (scripts/bake-mwm-8bit.mjs) and only
 * ever drawn at whole multiples with smoothing off. Rules of the look: the campaign repository's make-with-makey-8bit runbook.
 */
import atlasUrl from '~/assets/img/mwm8/atlas.png?url'
import MAP from '~/assets/img/mwm8/atlas.json'

export const NAVY = '#0c1443', INK = '#141413', WHITE = '#ffffff', YEL = '#fee107', RED = '#f31d23', SKY = '#9fd5f4', GRASS = '#2fb56b'
/** One motion frame, in cells; the soles stand on row FEET. */
export const FW = 87, FH = 64, FEET = 59
export type PieceName = keyof typeof MAP
export type Dir = 'Front-right' | 'Front-left' | 'Right' | 'Left' | 'Back-right'
export type Motion = 'Wave' | 'Cheer' | 'Walk' | 'Run' | 'Jump' | 'Sit' | 'Think' | 'Code' | 'Solder' | 'Fix' | 'Coffee-break' | 'Carry' | 'Point'
  | 'Thumbs-up' | 'Blank-sign' | 'Sleep' | 'Hooray' | 'Deep-breath' | 'Air-monitor' | 'Microphone' | 'Press'

const SHEETS = import.meta.glob('~/assets/img/mwm8/motion/*.png', { eager: true, query: '?url&no-inline', import: 'default' }) as Record<string, string>
const sheetUrl = new Map(Object.entries(SHEETS).map(([k, v]) => [k.slice(k.lastIndexOf('/') + 1, -4), v]))

export function mk(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h))
  return c
}
export const ctxOf = (c: HTMLCanvasElement) => {
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingEnabled = false
  return g
}
export async function loadImage(src: string) {
  const i = new Image()
  i.src = src
  await i.decode()
  return i
}

const once = new Map<string, unknown>()
function memo<T>(key: string, make: () => T): T {
  if (!once.has(key)) once.set(key, make())
  return once.get(key) as T
}

let atlas: HTMLImageElement | null = null
/** Resolves when `piece()` can be used. */
export const loadKit = () => memo('kit', async () => { atlas = await loadImage(atlasUrl) })
/** A kit drawing at one pixel per cell. Call after loadKit(). */
export const piece = (name: PieceName): HTMLCanvasElement => memo('p' + name, () => {
  const [x, y, w, h] = MAP[name] as [number, number, number, number]
  const c = mk(w, h)
  ctxOf(c).drawImage(atlas!, x, y, w, h, 0, 0, w, h)
  return c
})
/** Makey's frames for one motion. 12.5 frames a second. */
export const motion = (name: Motion, dir: Dir = 'Front-right') => memo(`m${name}/${dir}`, async () => {
  const url = sheetUrl.get(`${name}-${dir}`)
  if (!url) throw new Error(`no motion ${name}-${dir} (bake it in scripts/bake-mwm-8bit.mjs)`)
  const s = await loadImage(url)
  return Array.from({ length: (s.width / FW) * (s.height / FH) }, (_, i) => {
    const c = mk(FW, FH)
    ctxOf(c).drawImage(s, -(i % 8) * FW, -Math.floor(i / 8) * FH)
    return c
  }).filter(c => ctxOf(c).getImageData(0, 0, FW, FH).data.some((v, i) => i % 4 === 3 && v))
})

function eachPixel(src: HTMLCanvasElement, f: (hex: string, x: number, y: number) => string | null) {
  const c = mk(src.width, src.height), g = ctxOf(c)
  g.drawImage(src, 0, 0)
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! < 128) { d[i + 3] = 0; continue }
    const hex = '#' + ((1 << 24) | (d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!).toString(16).slice(1)
    const to = f(hex, (i / 4) % c.width, Math.floor(i / 4 / c.width))
    if (to === null) { d[i + 3] = 0; continue }
    if (to === hex) continue
    const n = parseInt(to.slice(1), 16)
    d[i] = n >> 16; d[i + 1] = (n >> 8) & 255; d[i + 2] = n & 255
  }
  g.putImageData(im, 0, 0)
  return c
}
/** Kit art in other colours, colour for colour, so every edge stays hard. */
export const repaint = (src: HTMLCanvasElement, map: Record<string, string>) => eachPixel(src, h => map[h] ?? h)
/** One flat colour in the drawing's shape (shadows, silhouettes). */
export const silhouette = (src: HTMLCanvasElement, col: string) => eachPixel(src, () => col)
/** For dark grounds: Makey's black motion marks (sparks, ?, speed lines) in another colour. */
export const marks = (frame: HTMLCanvasElement, col = YEL) => eachPixel(frame, h => (parseInt(h.slice(1, 3), 16) < 40 && parseInt(h.slice(3, 5), 16) < 40 && parseInt(h.slice(5), 16) < 40 ? col : h))
/** A white (or other) sticker edge round a drawing, `n` cells wide. */
export function outline(src: HTMLCanvasElement, col = WHITE, n = 2) {
  const c = mk(src.width + n * 2, src.height + n * 2), g = ctxOf(c), s = silhouette(src, col)
  for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) if (Math.abs(x) + Math.abs(y) <= n + (n > 1 ? 1 : 0)) g.drawImage(s, x + n, y + n)
  g.drawImage(src, n, n)
  return c
}
/** The drawing without its empty margins. */
export function trim(src: HTMLCanvasElement) {
  const d = ctxOf(src).getImageData(0, 0, src.width, src.height).data
  let x0 = src.width, x1 = 0, y0 = src.height, y1 = 0
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (d[(y * src.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const c = mk(x1 - x0 + 1, y1 - y0 + 1)
  ctxOf(c).drawImage(src, -x0, -y0)
  return c
}
/** Jersey 10 at one font pixel per cell, hard-edged: for words that belong to a scene (signs, stamps). Capitals are 10 cells tall. */
export const word = (text: string, col = WHITE): HTMLCanvasElement => memo(`w${col}${text}`, () => {
  const font = `${1400 / 75}px "Jersey 10"`, probe = ctxOf(mk(1, 1))
  probe.font = font
  const c = mk(Math.ceil(probe.measureText(text).width) + 1, 14), g = ctxOf(c)
  g.font = font; g.fontKerning = 'none'; g.textBaseline = 'alphabetic'; g.fillStyle = col
  g.fillText(text, 0, 10)
  const im = g.getImageData(0, 0, c.width, c.height), n = parseInt(col.slice(1), 16)
  for (let i = 0; i < im.data.length; i += 4) {
    const on = im.data[i + 3]! > 110
    im.data[i] = n >> 16; im.data[i + 1] = (n >> 8) & 255; im.data[i + 2] = n & 255; im.data[i + 3] = on ? 255 : 0
  }
  g.putImageData(im, 0, 0)
  return c
})
