/** What the desktop's windows look out on. */
import { motion, WHITE } from '../../px/kit'
import { loop, step } from '../../px/grid'
import type { Scene } from '../../px/types'

const M: Record<string, HTMLCanvasElement[]> = {}
const need = (...list: [string, Parameters<typeof motion>[0], Parameters<typeof motion>[1]?][]) => () => Promise.all(list.map(async ([k, m, d]) => { M[k] = await motion(m, d) }))
const at = (k: string, n: number) => M[k]![n % M[k]!.length]!

/** Your own table: a wall, a window, a lamp, and Makey at his laptop. */
export const home: Scene = {
  load: need(['code', 'Code', 'Front-left']), still: 0.8,
  draw({ g, w, h, n }) {
    const y = h - 16
    g.rect(0, 0, w, h, '#3b5fd9'); for (let r = 0; r * 12 < h; r++) for (let c = -1; c * 26 < w; c++) { g.rect(c * 26 + (r % 2) * 13, r * 12 + 11, 25, 1, '#2f4fc0'); g.rect(c * 26 + (r % 2) * 13 + 25, r * 12, 1, 12, '#2f4fc0') }
    g.put('Room-window', 8, Math.max(3, y - 62)); if (w > 150) g.stand('Wall-shelf', w - 72, y - 34)
    g.ground('Wooden-desk', y)
    g.stand('Plant', w - 32, y + 4); if (w > 165) g.stand('Desk-lamp', 66, y + 4)
    g.actor(at('code', n), Math.round(w * 0.58), y + 9)
  },
}
/** TinkerSpace Kochi on a clear day, palms either side. */
export const kochi: Scene = {
  draw({ g, w, h, t }) {
    const y = h - 14, c = Math.round(w / 2)
    g.sky('Sky-blue', y + 30); g.put('White-cloud-large', loop(20 + step(t, 1), 32, w), 6); g.put('White-cloud-small', loop(110 + step(t, 1), 18, w), 18)
    g.tile('Pale-hills', y - 26); g.ground('Plain-grass', y)
    if (w > 170) { g.stand('Palm-tree', c - 98, y + 3); g.stand('Palm-tree', c + 42, y + 4) }; g.stand('TinkerSpace-Kochi', c - 49, y + 5)
  },
}
/** TinkerSpace Calicut in the evening. */
export const calicut: Scene = {
  draw({ g, w, h, t }) {
    const y = h - 14, c = Math.round(w / 2)
    g.sky('Sunset-sky', y + 24); g.put('Cloud-large', loop(60 - step(t, 1), 32, w), 10); g.put('Sun', c + 34, y - 58)
    g.tile('Hills', y - 30); g.ground('Grass', y); g.stand('TinkerSpace-Calicut', c - 49, y + 5)
  },
}
/** Nobody has built here yet: a pegged-out plot, with Makey pointing at it. */
export const town: Scene = {
  load: need(['point', 'Point', 'Front-right']), still: 1.6,
  draw({ g, w, h, n, t }) {
    const y = h - 16, x0 = Math.round(w * 0.5), x1 = w - 12, top = y - 44
    g.sky('Sky-blue', y + 30); g.put('White-cloud-wide', loop(30 + step(t, 1), 30, w), 7); g.tile('Pale-hills', y - 26); g.ground('Plain-grass', y)
    const k = step(t, 2) % 4
    for (let x = x0; x <= x1; x++) if ((x + k) % 6 < 3) { g.rect(x, top, 1, 2, WHITE); g.rect(x, y + 6, 1, 2, WHITE) }
    for (let v = top; v <= y + 7; v++) if ((v + k) % 6 < 3) { g.rect(x0, v, 2, 1, WHITE); g.rect(x1, v, 2, 1, WHITE) }
    g.stand('Mug', Math.round((x0 + x1) / 2) - 17, y + 5)
    g.actor(at('point', n < 16 ? n : 16 + (n % 20)), Math.round(w * 0.5) - 32, y + 7)
  },
}
/** The fairground at night, edge to edge behind the whole section. Makey runs the booth: he is drawn first, so the counter
 *  hides his legs. The booth's white panel is 48 × 13 cells; the page writes "Your build here?" on it (.sign in os.css). */
export const fair: Scene = {
  load: need(['hooray', 'Hooray', 'Front-left']), still: 1.6,
  draw({ g, w, h, n }) {
    const y = h - 16, wide = w >= 200, x = wide ? w - 102 - (w < 270 ? 6 : 24) : Math.round((w - 102) / 2), top = y + 8 - 85
    g.sky('Sky', y + 30); for (let i = -10; i < w; i += 240) g.put('City-skyline', i, y - 58)
    g.ground('Grass', y)
    if (w > 330) g.stand('Palm-tree', x - 52, y + 3)
    g.actor(at('hooray', n), x + 51, top + 69); g.stand('Maker-booth', x, y + 8)
  },
}
