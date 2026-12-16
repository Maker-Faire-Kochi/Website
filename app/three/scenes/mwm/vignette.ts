import * as THREE from 'three'
import { beamGeometry, blockGeometry, pinGeometry } from '../../core/kit'
import type { SceneFactory } from '../../core/stage'
import { actPose } from '../../robots/makey/acts'
import { actor, blocking, buildProps, cheer, cycle, ease, footsteps, studio, TAU, type WalkPath } from './shared'
import { badge, bench, BENCH_TOP, clipboard, formStack, hammer, openPassport, PASSPORT_TOP, rubberStamp, STAMP_FACE_Y, stampMark } from './props'

const TIMING = {
  timeline: { period: 16.2, poster: 2.15, height: 0.91, seed: 16 },
  rules: { period: 6.4, poster: 0.9, height: 0.58, seed: 32 },
  rewards: { period: 5.6, poster: 1.35, height: 0.63, seed: 44 },
  builddays: { period: 3.2, poster: 0.4, height: 0.70, seed: 69 },
  guidelines: { period: 4.8, poster: 1.35, height: 0.58, seed: 98 },
  stamp: { period: 2.4, poster: 1.9, height: 0.70, seed: 77 },
} as const
type Variant = keyof typeof TIMING

// The stamp plays the hammer act at a third of its speed: one deliberate press per loop.
const STAMP_RATE = 0.8 / TIMING.stamp.period
const STAMP_STRIKE = 0.50 / STAMP_RATE // mid-strike, for placing the passport under the pad
const STAMP_INKED = 0.47 / STAMP_RATE // the pad has met the page

const track: WalkPath = (t, at) => {
  const angle = TAU * t / TIMING.timeline.period
  at.x = 0.31 * Math.sin(angle)
  at.z = 0.12 * Math.cos(angle)
  at.yaw = Math.atan2(0.31 * Math.cos(angle), -0.12 * Math.sin(angle))
}

export function vignette(variant: Variant): SceneFactory {
  return (ctx) => {
    const { period, poster, height, seed } = TIMING[variant]
    const { scene, camera, resize } = studio(ctx, height, variant === 'timeline' ? [0.16, 0.52, 1.6] : undefined)
    const bot = actor(scene, ctx, variant === 'guidelines')
    const stand = blocking(seed)
    const m = ctx.materials
    const p = bot.cur
    const mark = { x: 0, z: 0, yaw: 0 }
    const stride = footsteps(track)
    let prop: THREE.Group | undefined
    let ink: THREE.Group | undefined
    let time = 0
    if (variant === 'timeline') {
      scene.add(buildProps(m, 'track', (a, g) => {
        // Rails pass through the slot edge. Posts follow the five week marks.
        for (const z of [-0.23, -0.15]) a.add(g(blockGeometry(4, 0.006, 0.008)), 'metal', { pos: [0, 0.003, z] })
        for (let i = -2; i <= 2; i++) {
          const x = i * 0.145
          a.add(g(pinGeometry(0.008, 0.096).rotateX(Math.PI / 2)), 'metal', { pos: [x, 0.050, -0.205] })
            .add(g(beamGeometry({ length: 0.036, width: 0.033, thickness: 0.008 })), 'accent', { pos: [x - 0.018, 0.105, -0.205] })
        }
      }))
    }
    if (variant === 'rules') {
      prop = clipboard(m)
      prop.position.set(-0.020, -0.020, 0.017)
      prop.rotation.x = 0.34
    }
    if (variant === 'rewards') {
      prop = badge(m)
      prop.position.set(0, -0.042, 0.026)
    }
    if (variant === 'builddays') {
      prop = hammer(m)
      prop.position.set(0, -0.014, 0.003)
      prop.rotation.x = 2.60
      const table = bench(m)
      table.position.set(0.096, 0, 0.117)
      table.rotation.y = 0.08
      scene.add(table)
    }
    if (variant === 'stamp') {
      prop = rubberStamp(m)
      prop.position.set(0, -0.014, 0.003)
      prop.rotation.x = 2.60
      const table = bench(m)
      table.position.set(0.096, 0, 0.117)
      table.rotation.y = 0.08
      scene.add(table)
    }
    if (prop) bot.sk.arms[0]!.wrist.add(prop)
    function sample(t: number) {
      const phase = TAU * t / period
      const gaitTime = t + period // includes the stance sample immediately before t=0
      if (variant === 'timeline') {
        track(t, mark)
        stand(p, mark.x, mark.z, mark.yaw, phase)
        stride(gaitTime, p)
      }
      else {
        stand(p, variant === 'builddays' ? -0.060 : 0, 0, variant === 'builddays' ? 0.34 : 0.26, phase)
        switch (variant) {
          case 'rules':
            actPose('read', t, p)
            actPose('nod', cycle(t, 3.2) - 2, p, ease((cycle(t, 3.2) - 2) / 0.19) * ease((3.2 - cycle(t, 3.2)) / 0.19))
            break
          case 'rewards':
            actPose('holdUp', t, p, ease((period - t) / 0.75))
            if (t > 2.65) cheer(t - 2.65, p)
            break
          case 'builddays':
            actPose('hammer', t, p)
            break
          case 'guidelines':
            actPose('scratch', t, p)
            break
          case 'stamp':
            actPose('hammer', t * STAMP_RATE, p)
            break
        }
      }
    }
    if (variant === 'stamp' && prop) {
      // Put the passport exactly where the pad lands, so the press reads as contact at any size.
      stand(p, -0.060, 0, 0.34, 0)
      sample(STAMP_STRIKE)
      bot.reset()
      prop.updateMatrixWorld(true)
      const face = new THREE.Vector3(0, STAMP_FACE_Y, 0).applyMatrix4(prop.matrixWorld)
      const book = openPassport(m)
      // The pad lands in the middle of the right-hand page, not on the spine.
      book.rotation.y = 0.08
      book.position.set(face.x - 0.0375 * Math.cos(0.08), face.y - PASSPORT_TOP, face.z + 0.0375 * Math.sin(0.08))
      const lift = book.position.y - BENCH_TOP
      if (lift > 0.0005) {
        const stack = formStack(m, lift)
        stack.position.set(book.position.x, BENCH_TOP, book.position.z)
        stack.rotation.y = 0.08
        scene.add(stack)
      }
      ink = stampMark(m)
      ink.position.set(face.x, face.y + 0.0003, face.z)
      scene.add(book, ink)
    }
    const seek = (t: number) => {
      sample(t)
      bot.reset()
      if (ink) ink.visible = t >= STAMP_INKED
    }
    seek(poster)
    // Loop-video capture (scripts/render-loops.mjs): pose at any time of the cycle, dev poster pages only.
    if (import.meta.dev && ctx.posterMode) (window as any).__posterSeek = (t: number) => seek(cycle(t, period))
    return {
      scene, camera, resize, frame: bot.frame,
      step(dt) {
        if (ctx.posterMode) return
        bot.advance()
        time += dt
        const t = cycle(poster + time, period)
        sample(t)
        if (ink) ink.visible = t >= STAMP_INKED
      },
      dispose() {
        if (prop) scene.add(prop) // actor owns the rig; the scene owns the prop geometry
        bot.dispose()
      },
    }
  }
}
