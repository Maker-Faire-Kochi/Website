/** The grounds of the console look: one game each. Drawn in cells; the words are HTML on top. */
import { marks, motion, NAVY, YEL } from '../../px/kit'
import { type Grid, hash, loop, step } from '../../px/grid'
import type { Frame, Scene } from '../../px/types'
import { shifting } from '../../px/useShift'

type Frames = HTMLCanvasElement[]
/** The one-column layout, as console.css has it. */
const phone = (_: Frame) => innerWidth < 900
function stars(g: Grid, t: number, to: number, n: number, cols = ['#ffffff', '#aab4ff', '#fee107']) {
  for (let i = 0; i < n; i++) if ((step(t, 3) + i) % 6) g.rect(Math.floor(hash(i, 1) * g.w), Math.floor(hash(i, 2) * to), 1, 1, cols[i % cols.length]!)
}

// ---- 1. the title screen: the moon ----
let hero: Frames = [], from = -1 // from: the frame he took over from the opening, so his move starts at its start
export const TITLE = { fromRight: 48, xPhone: 0.62, up: 9, upPhone: 5, k: 2 }
export const title: Scene = {
  load: async () => { hero = (await motion('Thumbs-up', 'Front-left')).map(c => marks(c)) },
  still: 2.6,
  draw(f) {
    const { g, w, h, t, n } = f, y = h - (phone(f) ? 24 : 28), small = phone(f)
    g.sky('Space-sky', y + 30); if (!small) stars(g, t, y - 20, 70)
    g.tile('Moon-ridge', y - 18, 40); g.ground('Moon-ground', y)
    if (!small) g.rect(0, y + 4, Math.round(w * 0.66), h, '#c3c7f2') // plain ground under the words
    if (small) g.stand('Crystals', 2, y + 8)
    if (shifting()) from = -1
    else if (from < 0) from = n
    if (from >= 0 && hero.length) g.actor(hero[(f.still ? n : n - from) % hero.length]!, small ? Math.round(w * TITLE.xPhone) : w - TITLE.fromRight, h - (small ? TITLE.upPhone : TITLE.up), TITLE.k)
  },
}

// ---- 2. the shop: a yellow wall, an awning, a counter ----
const COUNTER = 42 // cells from the bottom to its edge; the picked piece stands on it
export const shop: Scene = {
  draw(f) {
    const { g, w, h, u } = f
    g.rect(0, 0, w, h, YEL)
    for (let i = 0, x = -4; x < w; x += 14, i++) { const c = i % 2 ? '#ffffff' : '#f31d23', d = i % 2 ? '#cdd0f2' : '#ac0422'; g.rect(x, 0, 14, 22, c); g.rect(x + 1, 22, 12, 2, d); g.rect(x, 20, 14, 2, d); g.rect(x + 3, 24, 8, 1, d) }
    g.rect(0, 25, w, 1, '#d99a14')
    g.ground('Wooden-desk', h - (phone(f) || (innerHeight < 820 && u > 4) ? 30 : COUNTER))
  },
}

// ---- 3. the living room: a dark wall, a shelf ----
export const room: Scene = {
  draw({ g, w, h }) {
    g.rect(0, 0, w, h, '#2b1450')
    for (let x = 11; x < w; x += 24) g.rect(x, 0, 12, h, '#30175a') // striped wallpaper
    const y = h - 12
    g.rect(0, y, w, 1, NAVY); g.rect(0, y + 1, w, 5, '#d99a4e'); g.rect(0, y + 1, w, 1, '#eeb56a'); g.rect(0, y + 6, w, 1, '#a86a2a'); g.rect(0, y + 7, w, 1, NAVY); g.rect(0, y + 8, w, 40, '#1c0b38')
  },
}
/** What an unopened cartridge shows: snow. The same for every sealed week. */
export const snow: Scene = {
  still: 1,
  draw({ g, w, h, n }) {
    const c = ['#141413', '#4a4f56', '#7a8088', '#c4c9ce'], f = n >> 1
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 2) g.rect(x, y, 2, 1, c[Math.floor(hash(x + y * 211, f % 97) * 4)]!)
  },
}

// ---- 4. the platformer ----
export const level: Scene = {
  draw(f) {
    const { g, w, h } = f
    const y = h - 34
    g.sky('Sky', y + 36)
    if (!phone(f)) { g.put('Cloud-small', Math.round(w * 0.945), 18) } // clear of the title and of Makey
    g.tile('Hills', y - 40, 60); g.ground('Grass', y)
  },
}
/** The end of the level: the answer, on the tiled floor of the last room. */
export const goal: Scene = {
  draw(f) { const { g, w, h } = f; g.rect(0, 0, w, h, NAVY); if (!phone(f)) g.ground('Checker-floor', h - FLOOR) },
}
export const FLOOR = 26

// ---- 5. choose a stage: four places ----
const LINE = 28 // the same ground line runs through all four
export const places: Record<string, Scene> = {
  home: { draw({ g, w, h }) {
    const y = h - LINE
    g.tile('Workshop-wall', y - 135 + 20); if (y - 115 > 0) g.tile('Workshop-wall', y - 195)
    g.put('Room-window', Math.round(w / 2) - 27, Math.max(2, y - 88)); g.ground('Wooden-desk', y); g.stand('Desk-lamp', Math.round(w / 2) - 38, y + 4); g.stand('Laptop', Math.round(w / 2) - 28, y + 8)
  } },
  kochi: { draw({ g, w, h, t }) {
    const y = h - LINE, b = Math.round(w / 2) - 49
    g.sky('Sky-blue', y + 20); g.put('White-cloud-large', loop(20 + step(t, 1), 32, w), Math.max(4, y - 96)); g.put('White-cloud-small', loop(w - 30 + step(t, 1), 18, w), Math.max(12, y - 80))
    g.tile('Pale-hills', y - 34); g.ground('Plain-grass', y); g.stand('TinkerSpace-Kochi', b, y + 8)
  } },
  calicut: { draw({ g, w, h, t }) {
    const y = h - LINE
    g.sky('Sunset-sky', y + 24); g.put('Sun', Math.round(w * 0.62), y - 58); g.tile('Water', y - 14, step(t, 2)); g.ground('Grass', y); g.stand('Palm-tree', -14, y + 5); g.stand('TinkerSpace-Calicut', Math.round(w / 2) - 47, y + 9)
  } },
  town: { draw({ g, w, h }) {
    const y = h - LINE, x = Math.round(w / 2) - 51
    g.rect(0, 0, w, h, '#26306b'); g.rect(0, y - 44, w, 80, '#34408a'); g.rect(0, y - 20, w, 60, '#4a57b0'); g.ground('Grass', y); g.stand('Maker-booth', x, y + 10)
  } },
}

// ---- 6. the passport lies on a cutting mat ----
export const mat: Scene = {
  draw({ g, w, h }) {
    g.rect(0, 0, w, h, '#0f5a3c')
    for (let x = 7; x < w; x += 14) g.rect(x, 0, 1, h, (x - 7) % 70 ? '#14694a' : '#2f8f68')
    for (let y = 9; y < h; y += 14) g.rect(0, y, w, 1, (y - 9) % 70 ? '#14694a' : '#2f8f68')
  },
}

// ---- 7. the last stage: the Faire at night ----
let dance: Frames = []
export const finale: Scene = {
  load: async () => { dance = (await motion('Hooray', 'Front-left')).map(c => marks(c)) },
  still: 1.45,
  draw(f) {
    const { g, w, h, t, n } = f, small = phone(f), y = Math.round(h * (small ? NIGHT.yPhone : NIGHT.y)), sx = Math.round(w * (small ? 0.5 : NIGHT.x)) - 60
    // a plain night behind the lettering; the stars and the fireworks keep to the open sky beside it (on a phone, below it)
    g.rect(0, 0, w, h, '#0b1450'); g.rect(0, y - 58, w, 60, '#101c66'); g.rect(0, y - 30, w, 40, '#17277f')
    const x0 = small ? 0 : Math.round(w * 0.62), y0 = small ? y - 86 : 18, y1 = small ? y - 66 : y - 78
    for (let i = 0; i < (small ? 14 : 34); i++) {
      const x = x0 + Math.floor(hash(i, 5) * (w - x0)), yy = y0 + Math.floor(hash(i, 6) * (y1 - y0))
      if (i % 7) { if ((step(t, 3) + i) % 6) g.rect(x, yy, 1, 1, i % 3 ? '#ffffff' : YEL) } else { g.rect(x - 1, yy, 3, 1, '#ffffff'); g.rect(x, yy - 1, 1, 3, '#ffffff') }
    }
    g.tile('City-skyline', y - (small ? 40 : 22), 30); g.ground('Grass', y); g.stand('Stage', sx, y + 12)
    // fireworks: three, one after another, in whole steps
    if (!small) for (let i = 0; i < 3; i++) {
      const q = (step(t, 6) + i * 7) % 21; if (q > 8) continue
      const x = Math.round(w * [0.68, 0.93, 0.82][i]!), yy = [34, 42, 28][i]!, r = 2 + q * 1.6
      for (let a = 0; a < 12; a++) if (q < 7 || a % 2) g.rect(x + Math.cos(a * Math.PI / 6) * r, yy + Math.sin(a * Math.PI / 6) * r, 1, 1, ['#fee107', '#ff8a5c', '#9fd5f4'][i]!)
    }
    if (dance.length) g.actor(dance[n % dance.length]!, sx + (small ? 28 : 34), y - 18, 1) // left on the stage: the sign stands beside him
  },
}
const NIGHT = { x: 0.79, y: 0.68, yPhone: 0.56 }

// ---- 8. the talk: a quiet evening, plain where the words are ----
export const TALK = { k: 2 }
export const talk: Scene = {
  draw(f) {
    const { g, w, h } = f, y = h - (phone(f) ? 30 : 34)
    g.rect(0, 0, w, h, '#14103c')
    g.rect(0, y, w, h, '#221a5c'); g.rect(0, y, w, 1, '#4a45a0'); g.rect(0, y + 8, w, 1, '#2e2672'); g.rect(0, y + 22, w, 1, '#2e2672')
  },
}
export const credits: Scene = { draw({ g, w, h }) { g.rect(0, 0, w, h, '#07081c') } }
