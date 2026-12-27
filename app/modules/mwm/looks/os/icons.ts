/** Makey OS's own small drawings, on the kit's grid. */
import { NAVY, RED, WHITE, word } from '../../px/kit'
import { Grid } from '../../px/grid'

const LAV = '#cdd0f2', DEEP = '#7176af'
function plot(g: Grid, rows: string[], x: number, y: number, col: string) { rows.forEach((r, j) => [...r].forEach((c, i) => c === 'X' && g.rect(x + i, y + j, 1, 1, col))) }

/** A disk for a week that is open: its number on the label. */
function disk(week: number) {
  const g = Grid.make(30, 30)
  g.board(0, 0, 30, 30, { fill: '#1f7fd1', edge: NAVY }); g.rect(1, 1, 28, 1, SKYLIGHT); g.rect(1, 28, 28, 1, '#155a9a')
  g.g.clearRect(28, 0, 2, 1); g.g.clearRect(29, 0, 1, 2); g.rect(28, 1, 1, 1, NAVY)
  g.rect(8, 1, 14, 8, LAV); g.rect(16, 2, 4, 6, NAVY)
  g.rect(4, 12, 22, 17, WHITE); g.rect(4, 12, 22, 2, RED)
  const n = word(String(week), NAVY); g.put(n, 15 - Math.floor((n.width - 1) / 2), 16)
  return g.cv
}
const SKYLIGHT = '#6db4ec'
/** The same disk for every week nobody may read yet. */
function sealed() {
  const g = Grid.make(30, 30)
  g.board(0, 0, 30, 30, { fill: '#a3a8dc', edge: NAVY }); g.g.clearRect(28, 0, 2, 1); g.g.clearRect(29, 0, 1, 2); g.rect(28, 1, 1, 1, NAVY)
  g.rect(8, 1, 14, 8, LAV); g.rect(16, 2, 4, 6, DEEP)
  g.rect(4, 12, 22, 17, LAV)
  plot(g, ['...XXXX...', '..X....X..', '..X....X..', '..X....X..', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXXXXXXXX', 'XXXXXXXXXX'], 10, 15, NAVY)
  return g.cv
}
/** Week 0 is the warm-up, not one of the four: a smaller disk, in green. */
function warmup() {
  const g = Grid.make(24, 24)
  g.board(0, 0, 24, 24, { fill: '#2fb56b', edge: NAVY }); g.g.clearRect(22, 0, 2, 1); g.g.clearRect(23, 0, 1, 2); g.rect(22, 1, 1, 1, NAVY)
  g.rect(6, 1, 11, 6, LAV); g.rect(12, 2, 3, 4, NAVY)
  g.rect(3, 9, 18, 14, WHITE)
  const n = word('0', NAVY); g.put(n, 12 - Math.floor((n.width - 1) / 2), 11)
  return g.cv
}
/** The taskbar's small icons, 11 cells wide. */
const INKS: Record<string, string> = { N: NAVY, R: RED, W: WHITE, L: LAV, D: DEEP, B: '#1f7fd1', G: '#2fb56b', Y: '#fee107', O: '#b35a00' }
function small(rows: string[]) {
  const g = Grid.make(11, 10)
  rows.forEach((r, y) => [...r].forEach((c, x) => INKS[c] && g.rect(x, y, 1, 1, INKS[c]!)))
  return g.cv
}
const SMALL = {
  't-rewards': ['.NN.....NN.', 'NRRNNNNNRRN', 'NRRRRRRRRRN', '.NNRRRRRNN.', '..NRYYYRN..', '..NRYNYRN..', '..NRYYYRN..', '..NRRRRRN..', '..NRRRRRN..', '..NNNNNNN..'],
  't-challenges': ['NNNNNNNNNN.', 'NBLLLLLNBBN', 'NBLLLLLNBBN', 'NBBBBBBBBBN', 'NBWWWWWWWBN', 'NBWRRRRRWBN', 'NBWWWWWWWBN', 'NBWRRRWWWBN', 'NBWWWWWWWBN', 'NNNNNNNNNNN'],
  't-how': ['NNNNNNNNNNN', 'NWWWWWWWWWN', 'NWRRWNNNNWN', 'NWRRWWWWWWN', 'NWWWWWWWWWN', 'NWRRWNNNNWN', 'NWRRWWWWWWN', 'NWWWWWWWWWN', 'NNNNNNNNNNN', '...........'],
  't-where': ['.....N.....', '....NRN....', '...NRRRN...', '..NRRRRRN..', '.NRRRRRRRN.', 'NNNNNNNNNNN', '.NWWWWWWWN.', '.NWBBWOOWN.', '.NWBBWOOWN.', '.NNNNNNNNN.'],
  't-passport': ['.NNNNNNNNN.', '.NDDDDDDDN.', '.NDYYYYYDN.', '.NDDDDDDDN.', '.NDDYYYDDN.', '.NDYDDDYDN.', '.NDYDDDYDN.', '.NDDYYYDDN.', '.NDDDDDDDN.', '.NNNNNNNNN.'],
  't-faire': ['NNNNNNNNNNN', 'NRRWWRRWWRN', 'NRRWWRRWWRN', 'NRRWWRRWWRN', '.NNNNNNNNN.', '.N.......N.', '.N.......N.', 'NOOOOOOOOON', 'NBBBBBBBBBN', 'NNNNNNNNNNN'],
  't-faq': ['.NNNNNNNNN.', 'NWWWWWWWWWN', 'NWWWRRRWWWN', 'NWWWWWRWWWN', 'NWWWWRRWWWN', 'NWWWWWWWWWN', 'NWWWWRWWWWN', 'NWWWWWWWWWN', '.NNNNNNNNN.', '...........'],
}
/** Step 1's icon, the size of the kit's own tools: a small passport. */
function reg() {
  const g = Grid.make(24, 28), gold = '#fdb731'
  g.board(0, 0, 24, 28, { fill: '#26306b', edge: NAVY }); g.rect(3, 1, 1, 26, '#1b2350'); g.rect(8, 5, 11, 2, gold)
  plot(g, ['...XXX...', '.XX...XX.', '.X.....X.', 'X.......X', 'X.......X', 'X.......X', '.X.....X.', '.XX...XX.', '...XXX...'], 9, 12, gold)
  return g.cv
}
export const ICONS = {
  reg,
  'disk-0': warmup, 'disk-1': () => disk(1), 'disk-2': () => disk(2), 'disk-3': () => disk(3), 'disk-4': () => disk(4),
  sealed,
  ...(Object.fromEntries(Object.entries(SMALL).map(([k, v]) => [k, () => small(v)])) as Record<keyof typeof SMALL, () => HTMLCanvasElement>),
}
export type IconName = keyof typeof ICONS
