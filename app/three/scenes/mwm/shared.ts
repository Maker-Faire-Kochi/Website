import * as THREE from 'three'
import { Assembly, addLights, contactShadow, disposeGeometries, fitOrtho, type Materials } from '../../core/kit'
import type { SceneContext } from '../../core/stage'
import { rng } from '../../core/rng'
import { smooth } from '../../robots/dog/kin'
import { actPose } from '../../robots/makey/acts'
import { HOP_TOTAL, MakeyGait, NQ, copyPose, lerpPose, newPose, poseJoints, type MakeyPose } from '../../robots/makey/gait'
import { LEG } from '../../robots/makey/ik'
import { createSkeleton, poseSkeleton } from '../../robots/makey/model'
import { buildOfficialMakey } from '../../robots/makey/official'
import { DT } from '../../core/clock'

export const TAU = Math.PI * 2
export const unit = (t: number) => Math.max(0, Math.min(1, t))
export const ease = (t: number) => smooth(unit(t))
export const cycle = (t: number, period: number) => ((t % period) + period) % period
export const waveAngle = (r: number) => Math.atan2(Math.sin(r), Math.cos(r))

export function studio(ctx: SceneContext, height = 0.69, eye: readonly [number, number, number] = [0.72, 0.60, 1.6]) {
  const scene = new THREE.Scene()
  addLights(scene)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 25)
  camera.position.set(...eye)
  camera.lookAt(0, 0.14, 0)
  camera.updateMatrixWorld()
  const resize = (w: number, h: number) => fitOrtho(camera, w, h, Math.max(height, height * h / w))
  resize(ctx.width, ctx.height)
  return { scene, camera, resize }
}

export function buildProps(m: Materials, name: string, draw: (a: Assembly, keep: <G extends THREE.BufferGeometry>(g: G) => G) => void) {
  const assembly = new Assembly()
  const input: THREE.BufferGeometry[] = []
  draw(assembly, g => { input.push(g); return g })
  const group = assembly.build(m, name)
  input.forEach(g => g.dispose())
  return group
}

// The reference pose comes from the shared gait. Translation and heading
// are authored by the scene; the usual leg IK still solves the planted feet.
export function blocking(seed: number) {
  const gait = new MakeyGait(seed, true)
  const rand = rng(seed)
  const phase = rand.range(0, TAU), side = rand.next() < 0.5 ? -1 : 1
  return (p: MakeyPose, x: number, z: number, yaw: number, idle = 0) => {
    copyPose(gait.cur, p)
    p.x = x; p.z = z; p.yaw = yaw
    p.y += 0.0015 * Math.sin(idle + phase)
    p.neckYaw = side * 0.28 * Math.sin(idle)
    p.neckPitch = 0.08 * Math.sin(idle * 2)
    for (const [i, f] of p.feet.entries()) {
      const stance = (i === 0 ? 1 : -1) * LEG.hipW
      f.x = x + Math.cos(yaw) * stance; f.z = z - Math.sin(yaw) * stance; f.yaw = yaw
    }
  }
}

export interface Mark { x: number, z: number, yaw: number }
export type WalkPath = (t: number, mark: Mark) => void

/** Sample the route at footfall times. A stance foot holds that world
 * position while the pelvis moves; only its swing takes it to the next. */
export function footsteps(path: WalkPath) {
  const a = { x: 0, z: 0, yaw: 0 }, b = { ...a }
  const stride = 0.45
  return (t: number, pose: MakeyPose, weight = 1) => {
    for (const [i, f] of pose.feet.entries()) {
      const clock = t / stride + 0.5 * i
      const swing = unit((clock % 1 - 0.52) / 0.48)
      const plant = (Math.floor(clock) + 0.2 - 0.5 * i) * stride
      path(plant, a)
      path(plant + stride, b)
      const k = ease(swing), side = i === 0 ? 1 : -1
      const x = THREE.MathUtils.lerp(a.x + side * LEG.hipW * Math.cos(a.yaw), b.x + side * LEG.hipW * Math.cos(b.yaw), k)
      const z = THREE.MathUtils.lerp(a.z - side * LEG.hipW * Math.sin(a.yaw), b.z - side * LEG.hipW * Math.sin(b.yaw), k)
      f.x += (x - f.x) * weight
      f.z += (z - f.z) * weight
      f.y = 0.015 * Math.sin(Math.PI * swing) ** 2 * weight
      f.yaw += waveAngle(a.yaw + waveAngle(b.yaw - a.yaw) * k - f.yaw) * weight
    }
    pose.y -= 0.002 * Math.cos(2 * TAU * t / stride) * weight
    pose.roll = 0.04 * Math.sin(TAU * t / stride) * weight
    pose.q[12]! += 0.22 * Math.sin(TAU * t / stride) * weight
    pose.q[17]! -= 0.22 * Math.sin(TAU * t / stride) * weight
  }
}

// A small fixed table of the real gait's crouch, flight and landing.
let hop: number[][] | undefined
export function hopPose(t: number, p: MakeyPose) {
  if (!hop) {
    const gait = new MakeyGait(313)
    gait.autoWave = false
    const y = gait.cur.y
    gait.react('tap')
    hop = [[0, 0, 0]]
    for (let i = 1; i <= Math.ceil((HOP_TOTAL + 0.3) / DT); i++) {
      gait.step(DT, { speed: 0, yawRate: 0 })
      const k = 1 - ease((i * DT - HOP_TOTAL) / 0.3)
      hop.push([(gait.cur.y - y) * k, gait.cur.feet[0].y * k, gait.cur.feet[1].y * k])
    }
  }
  const sample = hop[Math.min(hop.length - 1, Math.round(Math.max(0, t - 0.22) / DT))]!
  p.y += sample[0]!
  p.feet[0].y += sample[1]!
  p.feet[1].y += sample[2]!
}

export function cheer(t: number, p: MakeyPose) {
  hopPose(t, p)
  return actPose('cheer', t, p)
}

const footCorner = new THREE.Vector3()
export function actor(scene: THREE.Scene, ctx: SceneContext, antenna = false) {
  const sk = createSkeleton()
  const model = buildOfficialMakey(ctx.materials, sk)
  const shadow = contactShadow(ctx.materials, 0.16)
  scene.add(sk.root, shadow)
  const lamps = new THREE.Group()
  const bulbGeo = new THREE.SphereGeometry(0.0094, 12, 8)
  const bulbMat = new THREE.MeshBasicMaterial({ color: ctx.palette.cyan, transparent: true, depthWrite: false })
  if (antenna) {
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(bulbGeo, bulbMat)
      lamp.position.set(side * (0.026 + Math.sin(0.32) * 0.042), 0.088 + Math.cos(0.32) * 0.042, 0)
      lamps.add(lamp)
    }
    sk.neck.add(lamps)
  }
  const prev = newPose(), cur = newPose(), pose = newPose(), q = new Array<number>(NQ).fill(0)
  function frame(alpha: number) {
    lerpPose(prev, cur, alpha, pose)
    pose.yaw = prev.yaw + waveAngle(cur.yaw - prev.yaw) * alpha
    pose.feet.forEach((f, i) => { f.yaw = prev.feet[i]!.yaw + waveAngle(cur.feet[i]!.yaw - prev.feet[i]!.yaw) * alpha })
    poseJoints(pose, q)
    poseSkeleton(sk, pose, q)
    // Tight turns can reach a leg joint stop. Keep the actual corners of
    // the sole above the mat even if the analytic IK has to clip an angle.
    sk.pelvis.updateMatrixWorld(true)
    let lift = 0
    for (const { foot } of sk.legs) for (const x of [-1, 1]) for (const z of [LEG.heel - 0.004, LEG.toe + 0.004]) {
      lift = Math.max(lift, -footCorner.set(x * (LEG.footHalfW - 0.002), -LEG.ankleH, z).applyMatrix4(foot.matrixWorld).y)
    }
    sk.pelvis.position.y += lift
    model.rig.update()
    model.setGlow(pose.glow)
    lamps.visible = pose.glow > 0.74
    bulbMat.opacity = unit((pose.glow - 0.74) / 0.26)
    shadow.position.x = pose.x; shadow.position.z = pose.z
  }
  return {
    sk, cur, prev, frame, shadow,
    reset() { copyPose(cur, prev); frame(1) },
    advance() { copyPose(cur, prev) },
    dispose() {
      model.dispose()
      sk.root.removeFromParent()
      bulbGeo.dispose()
      bulbMat.dispose()
      shadow.removeFromParent()
      shadow.geometry.dispose()
      disposeGeometries(scene)
    },
  }
}
