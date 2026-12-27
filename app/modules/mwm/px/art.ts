/** Drawings the kit doesn't have, made on its grid from its own parts: the sticker, the passport, the stamps. */
import { ctxOf, mk, motion, NAVY, outline, piece, RED, trim, WHITE, word, YEL } from './kit'
import { Grid } from './grid'

const GOLD = '#fdb731'
const paste = (g: Grid, c: HTMLCanvasElement, cx: number, y: number) => g.put(c, cx - c.width / 2, y)
/** A rubber stamp: a ring with the week's number. `on: false` is the empty place for it. */
function stamp(week: number, on: boolean) {
  const g = Grid.make(33, 33), col = on ? [RED, '#1f7fd1', '#1f8a3c', '#b8430f', '#7d2be0'][week]! : '#a3a8dc'
  for (let y = 0; y < 33; y++) for (let x = 0; x < 33; x++) {
    const r = Math.hypot(x - 16, y - 16), dash = on || (Math.floor((Math.atan2(y - 16, x - 16) / Math.PI + 1) * 12) % 2 === 0)
    if (((r <= 16.2 && r > 14.2) || (on && r <= 12.4 && r > 11.4)) && dash) g.rect(x, y, 1, 1, col)
  }
  paste(g, word('W' + week, col), 17, 12)
  return g.cv
}
/** The passport's cover, shut. */
function passport() {
  const g = Grid.make(78, 100)
  g.rect(3, 2, 75, 98, '#0a1036'); g.board(0, 0, 76, 98, { fill: '#26306b', edge: NAVY })
  g.rect(5, 1, 1, 96, '#1b2350')
  paste(g, word('MAKER', GOLD), 41, 14); paste(g, word('PASSPORT', GOLD), 41, 28)
  for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) { const r = Math.hypot(x, y); if (r <= 14.2 && r > 12.6) g.rect(41 + x, 66 + y, 1, 1, GOLD) }
  const m = Grid.make(9, 9); ['XX.....XX', 'XXX...XXX', 'XXXX.XXXX', 'XX.XXX.XX', 'XX..X..XX', 'XX.....XX', 'XX.....XX', 'XX.....XX', 'XX.....XX'].forEach((r, y) => [...r].forEach((c, x) => c === 'X' && m.rect(x, y, 1, 1, GOLD)))
  g.put(m.cv, 37, 62)
  return g.cv
}
/** A brief nobody may read yet: a taped box, the same for every sealed week. */
function sealed() {
  const g = Grid.make(44, 34)
  g.board(0, 4, 44, 30, { fill: '#d99a4e', edge: NAVY }); g.rect(1, 5, 42, 6, '#eeb56a'); g.rect(1, 11, 42, 1, '#a86a2a')
  g.rect(18, 5, 8, 14, '#fbe9b8'); g.rect(18, 19, 8, 1, '#a86a2a')
  paste(g, word('?', NAVY), 9, 18); g.board(29, 20, 11, 9, { fill: WHITE }); g.rect(31, 23, 7, 1, NAVY); g.rect(31, 25, 5, 1, NAVY)
  return g.cv
}
const crop = (c: HTMLCanvasElement, x: number, y: number, w: number, h: number) => { const o = mk(w, h); ctxOf(o).drawImage(c, -x, -y); return o }
/** The die-cut sticker: Makey cheering, with a white edge. */
const sticker = async () => outline(trim((await motion('Hooray', 'Front-right'))[18]!), WHITE, 2)
const makeyHead = async () => trim(crop(trim((await motion('Thumbs-up', 'Front-right'))[0]!), 0, 0, 60, 24))
function star() { const g = Grid.make(9, 9); g.put('Star', 0, 0); return g.cv }

export const ART = {
  sticker, passport, sealed, makeyHead, star,
  'stamp-0': () => stamp(0, true), 'stamp-1': () => stamp(1, true), 'stamp-2': () => stamp(2, true), 'stamp-3': () => stamp(3, true), 'stamp-4': () => stamp(4, true),
  'place-0': () => stamp(0, false), 'place-1': () => stamp(1, false), 'place-2': () => stamp(2, false), 'place-3': () => stamp(3, false), 'place-4': () => stamp(4, false),
  pico: () => piece('Pico-breadboard'),
} satisfies Record<string, () => HTMLCanvasElement | Promise<HTMLCanvasElement>>
export type ArtName = keyof typeof ART
export { YEL }
