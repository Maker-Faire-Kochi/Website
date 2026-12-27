import type { Grid } from './grid'

export interface Frame {
  g: Grid
  /** The page in cells. */
  w: number
  h: number
  /** Seconds, in steps of one frame (0.08 s); `n` is the frame. */
  t: number
  n: number
  /** Paused or reduced motion: draw one good picture. */
  still: boolean
  /** Screen pixels per cell. */
  u: number
  /** How far the stage has been scrolled through, 0–1. */
  through: number
  /** The pointer, in cells (-1 before it has moved). */
  pointer: { x: number, y: number, down: boolean }
}
export interface Scene {
  /** Fetch what the scene draws (motions); the kit and the fonts are always there. */
  load?: () => Promise<unknown>
  /** The second shown when nothing may move. */
  still?: number
  draw: (f: Frame) => void
}
