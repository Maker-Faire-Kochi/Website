/** The road, in panels (one panel = one screen wide, walked by one screen of scrolling). d: wide screens, m: phones. */
export const PLAN = [
  { id: 'hero', d: 1, m: 1, sky: 'dawn' },
  { id: 'rewards', d: 2, m: 2, sky: 'day' },
  { id: 'challenges', d: 1, m: 2, sky: 'day' },
  { id: 'how', d: 3, m: 3, sky: 'noon' },
  { id: 'where', d: 2, m: 2, sky: 'gold' },
  { id: 'passport', d: 1, m: 2, sky: 'dusk' },
  { id: 'faire', d: 1, m: 2, sky: 'night' },
] as const
export type StopId = (typeof PLAN)[number]['id']
export type Hour = (typeof PLAN)[number]['sky']
const starts = (k: 'd' | 'm') => PLAN.map((_, i) => PLAN.slice(0, i).reduce((n, p) => n + p[k], 0))
const total = (k: 'd' | 'm') => PLAN.reduce((n, p) => n + p[k], 0)
export const STARTS = { d: starts('d'), m: starts('m') }
export const TOTAL = { d: total('d'), m: total('m') }
/** Rows from the bottom of the screen: the grass begins at GRASS, things stand on it at BASE, he walks in front of them at FEET_UP. */
export const FEET_UP = 14, BASE = 20, GRASS = 26
/** Rows from his feet to the top of his head in every motion the walk uses. */
export const TALL = 48
