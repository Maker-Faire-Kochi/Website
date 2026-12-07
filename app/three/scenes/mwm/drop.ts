import * as THREE from 'three'
import { beamGeometry, blockGeometry } from '../../core/kit'
import { rng } from '../../core/rng'
import type { SceneContext, SceneFactory } from '../../core/stage'
import { actPose } from '../../robots/makey/acts'
import { actor, blocking, buildProps, ease, studio, unit } from './shared'
import { kitPart } from './props'

const POSTER_T = 1.06
const END = 2.8
const CRATE_X = 0.076
const HINGE_Z = -0.069

async function numberOnLid(ctx: SceneContext, week: number, lid: THREE.Group) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')
  if (!g) return () => {}
  const css = typeof getComputedStyle === 'function' ? getComputedStyle(ctx.element ?? document.documentElement) : null
  const family = css?.getPropertyValue('--font-panel').trim()
  const font = family ? `92px ${family}` : 'bold 92px sans-serif'
  await document.fonts?.load(font, String(week)).catch(() => {})
  g.font = font
  g.fillStyle = ctx.palette.ink
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(String(week), 64, 67)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
  for (const side of [1, -1]) {
    const number = new THREE.Mesh(new THREE.PlaneGeometry(0.080, 0.080), mat)
    number.name = 'week-number'
    number.position.set(0, side * 0.010, 0.074)
    number.rotation.x = -side * Math.PI / 2
    number.rotateZ(side * Math.PI / 2)
    lid.add(number)
  }
  return () => { map.dispose(); mat.dispose() }
}

export function drop(locked: boolean): SceneFactory {
  return async (ctx) => {
    const { scene, camera, resize } = studio(ctx, 0.65, [-0.55, 0.72, 1.6])
    const m = ctx.materials
    const labWeek = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('week')
    const raw = ctx.element?.dataset.week ?? labWeek ?? '1'
    const week = /^[0-4]$/.test(raw) ? Number(raw) : 1
    const crate = buildProps(m, 'crate', (a, g) => {
      a.add(g(blockGeometry(0.186, 0.018, 0.141)), 'woodDark', { pos: [0, 0.009, 0] })
      for (const x of [-0.086, 0.086]) {
        a.add(g(blockGeometry(0.018, 0.088, 0.145)), 'woodDark', { pos: [x, 0.061, 0] })
      }
      for (const z of [-0.063, 0.063]) {
        a.add(g(blockGeometry(0.154, 0.086, 0.018)), 'wood', { pos: [0, 0.061, z] })
          .add(g(beamGeometry({ length: 0.133, width: 0.025, thickness: 0.010, slots: [[0.027, 0.106]] })), 'metal', { pos: [-0.0665, 0.058, z * 1.23] })
      }
    })
    crate.position.x = CRATE_X
    crate.rotation.y = -Math.PI / 2
    crate.scale.set(0.91, 0.83, 0.78)
    scene.add(crate)
    const lid = buildProps(m, 'lid', (a, g) => {
      a.add(g(blockGeometry(0.194, 0.018, 0.151)), 'wood', { pos: [0, 0, 0.072] })
      for (const x of [-0.081, 0.081]) a.add(g(blockGeometry(0.015, 0.008, 0.143)), 'metal', { pos: [x, 0.011, 0.074] })
    })
    lid.position.set(0, 0.115, HINGE_Z)
    crate.add(lid)
    if (locked) {
      const lock = buildProps(m, 'padlock', (a, g) => {
        a.add(g(blockGeometry(0.043, 0.037, 0.020)), 'accent')
          .add(g(new THREE.TorusGeometry(0.014, 0.003, 7, 16, Math.PI)), 'metal', { pos: [0, 0.014, 0] })
          .add(g(blockGeometry(0.005, 0.010, 0.002)), 'dark', { pos: [0, -0.003, 0.011], edges: false })
      })
      lock.position.set(0, 0.083, 0.086)
      crate.add(lock)
    }
    const removeNumber = await numberOnLid(ctx, week, lid)
    const bot = actor(scene, ctx)
    const stand = blocking(141)
    const rand = rng(487 + week)
    const parts = locked ? [] : Array.from({ length: 4 }, (_, i) => {
      const object = kitPart(m, (i + week) % 4)
      object.name = `drop-part-${i}`
      scene.add(object)
      return { object, x: CRATE_X + (i - 1.2) * 0.076, z: rand.range(0.12, 0.19), spin: rand.range(-1.1, 1.1) }
    })
    let prev = POSTER_T, time = POSTER_T, rewind = 0, rewindFrom = time, paused = false

    function samplePose(t: number) {
      stand(bot.cur, locked ? -0.15 : -0.052, locked ? -0.03 : 0, locked ? 0.63 : Math.PI / 2, 0)
      bot.cur.neckYaw = locked ? -0.3 : -0.42 * ease((t - 1) / 0.5)
      if (!locked) actPose('unbox', t, bot.cur)
    }

    function draw(t: number) {
      lid.rotation.x = locked ? 0 : -1.90 * ease((t - 0.65) / 0.96)
      for (const [i, { object, x, z, spin }] of parts.entries()) {
        const flight = unit((t - 1.20 - 0.075 * i) / 0.85)
        object.visible = flight > 0
        object.position.set(THREE.MathUtils.lerp(CRATE_X, x, flight), 0.095 * (1 - flight) + 0.20 * 4 * flight * (1 - flight) + 0.029 * flight, z * flight)
        object.rotation.set(-Math.PI * 2 * flight, spin * flight, 0)
      }
    }

    function replay() {
      if (locked || ctx.posterMode || paused) return null
      rewindFrom = time
      rewind = 0.62
      return 'Makey opens the crate again.'
    }
    samplePose(time)
    draw(time)
    bot.reset()
    return {
      scene, camera, resize,
      frame(alpha) {
        bot.frame(alpha)
        draw(THREE.MathUtils.lerp(prev, time, alpha))
      },
      step(dt) {
        if (ctx.posterMode || locked || paused || (!rewind && time === END && prev === END)) return
        prev = time
        if (rewind) {
          rewind = Math.max(0, rewind - dt)
          time = rewindFrom * ease(rewind / 0.62)
        }
        else time = Math.min(END, time + dt)
        bot.advance()
        samplePose(time)
      },
      pointer(p) { if (p.kind === 'tap') replay() },
      setPaused(value) { paused = value },
      action(name) { return name === 'replay' ? replay() : null },
      dispose() { removeNumber(); bot.dispose() },
    }
  }
}

export default drop(false)
