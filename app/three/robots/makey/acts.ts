import { clamp, smooth } from '../dog/kin'
import { FACEPALM, FACEPALM_LIMITS, facepalmPose } from './facepalm'
import { ARM_L, ARM_R, MAKEY_GAIT, newPose, type MakeyPose } from './gait'

type Arm = readonly [number, number, number, number, number]
type Key = readonly [time: number, left: Arm | null, right: Arm | null, pitch?: number, tilt?: number, glow?: number, bob?: number]
const REST: Arm = [0.05, 0.12, -0.25, 0, 0]
const REACH: Arm = [-1.10, 0.07, -0.15, 0, 0]
const LIFT: Arm = [-1.10, 0.11, -0.72, 0, 0]
const READ: Arm = [-0.46, 0.13, -1.30, -0.30, 0]
const UP: Arm = [-0.15, 2.70, -0.24, 0.15, 0]
const WAVE: Arm = [-0.25, 2.25, -0.15, 0.65, 0.42]
const SCRATCH: Arm = [0.26, 2.55, -0.10, 0.62, 0.35]
const HIGH: Arm = [-0.76, 1.72, -0.72, 0.17, 0]
const STRIKE: Arm = [-0.77, 0.19, -0.27, 0, 0]
const DOWN: Arm = [-0.48, 0.10, -0.25, 0, 0]
const base: Key = [0, null, null]
const end: Key = [1, null, null]
const ACTS = {
  point: { duration: 1, loop: false, keys: [base, [0.38, REACH, null, -0.25], [0.68, REACH, null, -0.25], end] },
  hammer: { duration: 0.8, loop: true, keys: [[0, HIGH, null, -0.30], [0.36, HIGH, null, -0.30], [0.56, STRIKE, null, -0.39], [0.68, STRIKE, null, -0.39], [1, HIGH, null, -0.30]] },
  read: { duration: 3.2, loop: true, keys: [[0, READ, REST, -0.32], [0.42, READ, REST, -0.39, 0.10], [0.64, READ, REST, -0.22, -0.06], [1, READ, REST, -0.32]] },
  holdUp: { duration: 2, loop: false, keys: [base, [0.45, UP, null, 0.10, -0.11, 0.9], [1, UP, null, 0.10, -0.11, 0.9]] },
  nod: { duration: 1.2, loop: true, keys: [base, [0.36, null, null, -0.30], [0.60, null, null, 0.11], end] },
  cheer: { duration: 1.6, loop: false, keys: [base, [0.18, HIGH, HIGH, -0.12, 0, 0.9], [0.40, UP, UP, 0.16, 0, 1], [0.71, UP, UP, 0.10, 0.08, 1], end] },
  scratch: { duration: 3.6, loop: false, keys: [base, [0.27, SCRATCH, null, -0.12, -0.10], [0.38, SCRATCH, null, -0.12, -0.10], [0.51, [0.11, 2.46, -0.22, 0.72, 0.08], null, -0.10], [0.64, REST, null], [0.78, REST, null, 0.18, 0, 1], [0.87, REST, null, 0.08, 0, 0.58], [0.93, REST, null, 0.06, 0, 1], end] },
  unbox: { duration: 2, loop: false, keys: [base, [0.30, DOWN, DOWN, -0.32, 0, 0.75, -0.012], [0.49, REACH, REACH, -0.24], [0.67, LIFT, LIFT, 0.18, 0, 1], end] },
  wave: { duration: 1.7, loop: false, keys: [base, [0.22, WAVE, null, 0.05, -0.15, 1], [0.37, [-0.25, 2.25, -0.15, 0.28, -0.4], null, 0.05, -0.15, 1], [0.52, WAVE, null, 0.05, -0.15, 1], [0.68, [-0.25, 2.25, -0.15, 0.28, -0.4], null, 0.05, -0.15, 1], [0.78, WAVE, null, 0.05, -0.15, 1], end] },
} satisfies Record<string, { duration: number, loop: boolean, keys: Key[] }>

export type MakeyAct = keyof typeof ACTS | 'idle' | 'oops'
export const actDuration = (act: MakeyAct) => act === 'idle' ? Infinity : act === 'oops' ? FACEPALM.duration : ACTS[act].duration
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const unit = (t: number) => clamp(t, 0, 1)

function clampArms(p: MakeyPose) {
  for (const offset of [ARM_L, ARM_R]) {
    for (let joint = 0; joint < 5; joint++) {
      const sign = offset === ARM_R && (joint === 1 || joint >= 3) ? -1 : 1
      const [lo, hi] = FACEPALM_LIMITS[joint]!
      p.q[offset + joint] = sign * clamp(sign * p.q[offset + joint]!, lo, hi)
    }
  }
}

/** Pure pose layer: reads only time and the supplied gait pose. Hands keep their own wrist transforms for props. */
export function actPose(act: MakeyAct, time: number, p: MakeyPose, weight = 1, mirror: 1 | -1 = 1) {
  if (act === 'oops') {
    // Sample the existing facepalm at the origin. Its special 404 grounding
    // must never overwrite the actor's world-space feet or its gait.
    const face = facepalmPose(time, faceSample)
    for (let j = ARM_L; j < p.q.length; j++) p.q[j] = mix(p.q[j]!, face.q[j]!, weight)
    for (const key of ['neckYaw', 'neckPitch', 'headTilt', 'glow'] as const) p[key] = mix(p[key], face[key], weight)
  }
  else if (act !== 'idle') {
    const { duration, loop, keys } = ACTS[act]
    const u = loop ? Math.max(0, time) % duration / duration : unit(time / duration)
    const last = keys.findIndex(key => key[0] >= u && key[0] > 0)
    const a: Key = keys[last - 1]!, b: Key = keys[last]!
    const t = smooth((u - a[0]) / (b[0] - a[0]))
    for (const side of [1, -1]) {
      const offset = side === 1 ? ARM_L : ARM_R
      const arm = side * mirror === 1 ? 1 : 2
      for (let j = 0; j < 5; j++) {
        const sign = (j === 1 || j >= 3) ? side : 1
        const rest = p.q[offset + j]!
        p.q[offset + j] = mix(rest, mix(a[arm] ? a[arm][j]! * sign : rest, b[arm] ? b[arm][j]! * sign : rest, t), weight)
      }
    }
    p.neckPitch = mix(p.neckPitch, mix(a[3] ?? p.neckPitch, b[3] ?? p.neckPitch, t), weight)
    p.headTilt = mix(p.headTilt, mix(a[4] === undefined ? p.headTilt : mirror * a[4], b[4] === undefined ? p.headTilt : mirror * b[4], t), weight)
    p.glow = mix(p.glow, mix(a[5] ?? p.glow, b[5] ?? p.glow, t), weight)
    p.y += weight * mix(a[6] ?? 0, b[6] ?? 0, t)
  }
  p.neckYaw = clamp(p.neckYaw, -MAKEY_GAIT.neckYawLimit, MAKEY_GAIT.neckYawLimit)
  p.neckPitch = clamp(p.neckPitch, -MAKEY_GAIT.neckPitchLimit, MAKEY_GAIT.neckPitchLimit)
  p.headTilt = clamp(p.headTilt, -0.25, 0.25)
  p.glow = unit(p.glow)
  clampArms(p)
  return p
}

const faceSample = newPose()
const UPPER = ['neckYaw', 'neckPitch', 'headTilt', 'glow'] as const
const BLEND = 0.24

/** The player snapshots the visible overlay, so an interrupted crossfade also starts continuously. */
export class MakeyActs {
  private pending: MakeyAct[] = []
  private elapsed = BLEND
  private time = 0
  private from = newPose()
  private last = newPose()
  private bob = 0
  private lastBob = 0
  private ready = false
  private current: MakeyAct = 'idle'

  get active() { return this.current }

  queue(act: MakeyAct) { this.pending.push(act) }

  play(act: MakeyAct, start = 0) {
    this.pending.length = 0
    this.enter(act, start)
  }

  private enter(act: MakeyAct, start = 0) {
    for (let j = ARM_L; j < this.last.q.length; j++) this.from.q[j] = this.last.q[j]!
    for (const key of UPPER) this.from[key] = this.last[key]
    this.bob = this.lastBob
    this.current = act
    this.time = start
    this.elapsed = this.ready ? 0 : BLEND
  }

  step(dt: number, pose: MakeyPose) {
    const duration = actDuration(this.current)
    if (this.pending.length && (this.current === 'idle' || this.time >= duration)) this.enter(this.pending.shift()!)
    this.time += dt
    this.elapsed += dt
    const y = pose.y
    actPose(this.current, this.time, pose)
    const blend = smooth(unit(this.elapsed / BLEND))
    for (let j = ARM_L; j < pose.q.length; j++) {
      pose.q[j] = this.last.q[j] = mix(this.from.q[j]!, pose.q[j]!, blend)
    }
    for (const key of UPPER) pose[key] = this.last[key] = mix(this.from[key], pose[key], blend)
    this.lastBob = mix(this.bob, pose.y - y, blend)
    pose.y = y + this.lastBob
    this.ready = true
  }
}
