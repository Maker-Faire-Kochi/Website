/**
 * Evil Makey, for the dimension shift only (never a poster, a section or a mascot: the campaign's rule). He is Makey in a
 * home-made costume; in pixels he is Makey's own frames re-dressed cell by cell. Ported from the campaign's px.js `evil()`
 * and costume.js, green palette. Never name him after, or model him on, an existing character.
 */
import { ctxOf, FEET, FH, FW, INK, mk, RED, YEL } from './kit'

export const VC = { green: '#1f8a3c', greenShade: '#0e4f24', inner: '#08321b', hoodLight: '#57c464', steel: '#c4c9ce', steelShade: '#7a8088', dark: '#4a4f56', glow: '#a4ff5a', orb: '#2fd35a', night: '#04130a', puff: '#7a9c80' }
/** The kit's doomsday colours in his green; orange, red and yellow stay. */
export const DOOM: Record<string, string> = { '#14061f': '#04130a', '#2b0a3d': '#08271a', '#561049': '#0b3d22', '#7e1a5c': '#115a2c', '#a82474': '#1b7a38', '#ff5fa8': '#7be04e', '#b77be8': '#8fd9a0',
  '#4a1450': '#0a3520', '#a02850': '#23853e', '#1e0930': '#061d10', '#241038': '#072414', '#7a2a86': '#1c7a3c', '#3a1290': '#08361c', '#6a1fc2': '#125c2b', '#c22ce0': '#22913f', '#ff5fc8': '#66d14a', '#07020d': '#020a05', '#7ff3ff': '#c4ff6e',
  '#0e0518': '#04130a', '#a3a3d6': '#a9c4ad', '#ff5ad0': '#66d14a', '#7df4ff': '#c4ff6e' }

/** turn: 1 for a Front-right frame, -1 for Front-left. */
export function evil(frame: HTMLCanvasElement, turn: 1 | -1, eyes: 'glare' | 'down' = 'glare') {
  const w = FW, h = FH, src = ctxOf(frame).getImageData(0, 0, w, h).data
  const at = (x: number, y: number) => { if (x < 0 || y < 0 || x >= w || y >= h) return null; const i = (y * w + x) * 4; return src[i + 3]! < 128 ? null : '#' + [0, 1, 2].map(j => src[i + j]!.toString(16).padStart(2, '0')).join('') }
  const LIGHT = '#fa8674', SHADE = '#ac0422', SEAM = '#7c0019', body = (c: string | null) => c !== null && [RED, LIGHT, SHADE, SEAM].includes(c)
  const c = mk(w, h), g = ctxOf(c), dot = (x: number, y: number, col: string, a = 1, b = 1) => { g.fillStyle = col; g.fillRect(x, y, a, b) }
  let top = 0, run: [number, number] | null = null
  for (; top < h && !run; top++) { let a = -1, n = 0; for (let x = 0; x < w; x++) if (at(x, top) === LIGHT) { if (a < 0) a = x; n++ } if (n >= 8) run = [a, n] }
  top--
  const m0 = Math.round(run![0] + run![1] / 2), r = top + 8
  let x0 = m0, x1 = m0
  while (at(x0 - 1, r)) x0--
  while (at(x1 + 1, r)) x1++
  const mid = Math.round((x0 + x1 + 1) / 2), neck = top + 21
  let soles = FEET
  find: for (let y = h - 1; y > neck; y--) for (let x = mid - 9; x < mid + 9; x++) if (body(at(x, y))) { soles = y; break find }
  for (let y = neck - 1; y < soles; y++) { const half = 10 + Math.floor((y - neck) / 2), back = mid - turn * 3; dot(back - half, y, VC.greenShade, half * 2); dot(turn < 0 ? back + half - 1 : back - half, y, VC.green) } // the cloak
  const tone: Record<string, number> = { [RED]: 0, [LIGHT]: 1, [SHADE]: 2, [SEAM]: 3 }, HOOD = [VC.green, VC.hoodLight, VC.greenShade, VC.inner], STEEL = [VC.steel, '#e6eaee', VC.steelShade, VC.dark]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y)
    if (!p) continue
    const dome = y >= top && y < neck && x >= x0 && x <= x1, dx = x - mid
    if (!body(p)) { if (dome && p === '#ffffff') dot(x, y, HOOD[0]!); else if (p !== INK) dot(x, y, p); continue }
    dot(x, y, (dome || (y >= neck && dx >= (turn < 0 ? -7 : -6) && dx <= 6 && y < soles - 7) ? HOOD : STEEL)[tone[p]!]!)
  }
  const D = (col: string, x: number, y: number, a = 1, b = 1) => dot(x0 + (turn < 0 ? 31 - x - a : x), top + 1 + y, col, a, b) // the faceplate, on the dome
  D(VC.inner, 9, 5, 2, 10); D(VC.inner, 11, 3, 1, 14); D(VC.steel, 11, 5, 17, 10); D(VC.steel, 12, 4, 15, 12); D(VC.steel, 14, 3, 11, 1); D(VC.steel, 14, 16, 11, 1); D(VC.steelShade, 11, 7, 1, 7); D(VC.steelShade, 20, 6, 2, 7)
  if (eyes === 'glare') { D(INK, 12, 6, 3); D(INK, 14, 7, 5); D(INK, 25, 6, 3); D(INK, 23, 7, 3); D(VC.glow, 13, 8, 6, 2); D(VC.glow, 23, 8, 4, 2) }
  else { D(INK, 15, 6, 3); D(INK, 12, 7, 4); D(INK, 23, 6, 2); D(INK, 25, 7, 3); D(VC.glow, 13, 9, 6); D(VC.glow, 23, 9, 4) }
  for (const x of [17, 19, 22, 24]) D(INK, x, 13, 1, 2)
  for (const [x, y] of [[13, 11], [26, 11], [14, 15], [25, 15]] as const) D(VC.steelShade, x, y)
  D(YEL, 15, 4, 3); D(YEL, 14, 5, 2)
  return c
}
