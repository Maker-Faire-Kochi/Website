import assert from 'node:assert/strict'
import * as THREE from 'three'
import { DT, FixedClock } from '../app/three/core/clock'
import { createMaterials } from '../app/three/core/kit'
import { readPalette } from '../app/three/core/palette'
import createScene from '../app/three/scenes/makey404'
import { FACEPALM, FACEPALM_LIMITS, FACEPALM_POSTER_T, MakeyFacepalm, OFFICIAL_TOUCH, facepalmPose } from '../app/three/robots/makey/facepalm'
import { ARM_L, MAKEY_GAIT, NQ, lerpPose, newPose, poseJoints } from '../app/three/robots/makey/gait'
import { createSkeleton, poseSkeleton } from '../app/three/robots/makey/model'
import { buildOfficialMakey } from '../app/three/robots/makey/official'

const sk = createSkeleton(), q = new Array(NQ).fill(0), p = newPose()
// Only the radial eye/shadow textures need a DOM stand-in in this headless test.
const palette = readPalette()
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ({
  createRadialGradient: () => ({ addColorStop() {} }), fillRect() {},
}) }) } })
const materials = createMaterials(palette)
const parts = buildOfficialMakey(materials, sk)
const v = new THREE.Vector3(), last = new THREE.Vector3(), inv = new THREE.Matrix4()
let speed = 0, clearance = Infinity, contact = Infinity, maxYaw = 0
// The analytic lip and dome enclose the faceted lathe. Sample the actual
// triangles of both arms, including the 24 mm bell, tapered sleeve and mitten.
function domeGap(v: THREE.Vector3) {
  if (v.y < 0 || v.y > 0.072) return Infinity
  const radius = v.y < 0.003
    ? 0.060 + Math.sqrt(0.003 ** 2 - (0.003 - v.y) ** 2)
    : 0.063 * Math.sqrt(1 - (Math.max(0, v.y - 0.012) / 0.060) ** 2)
  return Math.hypot(v.x, v.z) - radius
}

const samples: { node: number, points: THREE.Vector3[] }[] = []
for (const source of [...parts.rig.src.byMat.values()].flat()) {
  if (source.node >= 6) continue
  const points: THREE.Vector3[] = []
  for (let i = 0; i < source.pos.length; i += 9) {
    const a = new THREE.Vector3().fromArray(source.pos, i), b = new THREE.Vector3().fromArray(source.pos, i + 3), c = new THREE.Vector3().fromArray(source.pos, i + 6)
    points.push(a, b, c, a.clone().add(b).multiplyScalar(0.5), b.clone().add(c).multiplyScalar(0.5), c.clone().add(a).multiplyScalar(0.5), a.clone().add(b).add(c).divideScalar(3))
  }
  samples.push({ node: source.node, points })
}
assert(samples.some(({ node }) => node === 2), 'rig contains the striking hand')

// Half-step samples cover the interpolated drawing too, for two entire rounds.
for (let i = 0; i <= FACEPALM.duration * 2 / (DT / 2); i++) {
  const t = i * DT / 2
  const a = facepalmPose(Math.floor(t / DT) * DT, newPose(), OFFICIAL_TOUCH)
  const b = facepalmPose((Math.floor(t / DT) + 1) * DT, newPose(), OFFICIAL_TOUCH)
  lerpPose(a, b, (t / DT) % 1, p)
  poseJoints(p, q)
  poseSkeleton(sk, p, q)
  sk.root.updateMatrixWorld(true)
  inv.copy(sk.neck.matrixWorld).invert()
  for (let j = 0; j < 5; j++) {
    const [lo, hi] = FACEPALM_LIMITS[j]!
    assert(q[ARM_L + j]! >= lo && q[ARM_L + j]! <= hi, `arm joint ${j} at ${t}`)
    const right = q[17 + j]! * (j === 1 ? -1 : 1)
    assert(right >= lo && right <= hi, `resting arm joint ${j}`)
  }
  maxYaw = Math.max(maxYaw, Math.abs(p.neckYaw))
  const hand = new THREE.Vector3(0, -0.0156, 0).applyMatrix4(sk.arms[0]!.wrist.matrixWorld)
  if (i) speed = Math.max(speed, hand.distanceTo(last) / (DT / 2))
  last.copy(hand)
  for (const { node, points } of samples) {
    const toNeck = new THREE.Matrix4().multiplyMatrices(inv, parts.rig.nodes[node]!.matrixWorld)
    for (const point of points) {
      const gap = domeGap(v.copy(point).applyMatrix4(toNeck))
      clearance = Math.min(clearance, gap)
      if (Math.abs(t - FACEPALM.smack) < 0.0001 && node === 2) contact = Math.min(contact, gap)
    }
  }
}
assert(contact >= 0 && contact < 0.002, `mitten reaches dome at smack: ${contact} m`)
assert(clearance >= 0, `arm and mitten never penetrate dome: ${clearance} m`)
assert(speed <= 4, `hand speed <= 4 m/s: ${speed}`)
assert(maxYaw <= MAKEY_GAIT.neckYawLimit && maxYaw <= 0.4, `sane neck yaw: ${maxYaw}`)

function run(hz: number) {
  const clock = new FixedClock(), motion = new MakeyFacepalm(), states: string[] = []
  let count = 0
  for (let now = 0; count < 4800; now += 1000 / hz) clock.advance(now, () => {
    if (count >= 4800) return
    motion.step(DT)
    states.push(JSON.stringify(motion.cur))
    count++
  })
  return states
}
assert.deepEqual(run(60), run(60), 'identical output twice')
assert.deepEqual(run(30), run(144), 'identical output across frame rates')
assert.deepEqual(facepalmPose(0, newPose(), OFFICIAL_TOUCH), facepalmPose(FACEPALM.duration, newPose(), OFFICIAL_TOUCH), 'loop closes')

parts.dispose()
// Build the actual scene and count its renderable geometry.
const scene = await createScene({ materials, palette, width: 600, height: 480, coarse: false, posterMode: false })
let calls = 0, triangles = 0
scene.frame(1)
scene.scene.traverse((o) => {
  const mesh = o as THREE.Mesh
  if (!o.visible) return
  if (mesh.isMesh || (o as THREE.LineSegments).isLineSegments || (o as THREE.Sprite).isSprite) calls++
  if (mesh.isMesh) triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position!.count) / 3
  if ((o as THREE.Sprite).isSprite) triangles += 2
})
assert(calls <= 70 && triangles <= 80000, `scene budget: ${calls} calls / ${triangles} triangles`)
for (let i = 0; i < FACEPALM.smack / DT; i++) scene.step(DT)
scene.frame(1)
function checkSceneContact(instance: typeof scene, label: string) {
  const neck = instance.scene.getObjectByName('neck')!
  inv.copy(neck.matrixWorld).invert()
  let actualContact = Infinity
  for (const [mat, sources] of parts.rig.src.byMat) {
    const mesh = instance.scene.getObjectByName(`makey-limbs:${mat}`) as THREE.Mesh
    const vertices = mesh.geometry.attributes.position!
    const toNeck = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld)
    let offset = 0
    for (const { node, pos } of sources) {
      const end = offset + pos.length / 3
      if (node === 2) {
        for (let i = offset; i < end; i++) actualContact = Math.min(actualContact, domeGap(v.fromBufferAttribute(vertices, i).applyMatrix4(toNeck)))
      }
      offset = end
    }
  }
  assert(actualContact >= 0 && actualContact < 0.002, `${label} rendered mitten reaches dome: ${actualContact} m`)
  console.log(`PASS ${label} rendered contact: ${(actualContact * 1000).toFixed(2)} mm`)
}
checkSceneContact(scene, 'smack')
scene.dispose()

const poster = await createScene({ materials, palette, width: 600, height: 480, coarse: false, posterMode: true })
poster.frame(1)
assert(FACEPALM_POSTER_T > FACEPALM.smack && FACEPALM_POSTER_T < FACEPALM.shake, 'poster time is in the contact hold')
checkSceneContact(poster, 'poster')
poster.dispose()
materials.dispose()
Reflect.deleteProperty(globalThis, 'document')
console.log(`PASS facepalm: contact ${(contact * 1000).toFixed(2)} mm; clearance ${(clearance * 1000).toFixed(2)} mm; speed ${speed.toFixed(3)} m/s; yaw ${maxYaw.toFixed(3)} rad; joint limits, interpolation, deterministic loops at 30/60/144 Hz`)
console.log(`PASS scene geometry budget: ${calls} drawables, ${triangles} triangles (headless count)`)
