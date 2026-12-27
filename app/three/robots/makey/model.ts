import * as THREE from 'three'
import type { MatKey, Materials } from '../../core/kit'
import { ARM, LEG } from './ik'
import { ARM_L, ARM_R, type MakeyPose } from './gait'

/** Makey's skeleton, and the mesh helpers his drawing uses (official.ts). */
export const NECK_AT: [number, number, number] = [0, 0.126, 0]

export interface MakeySkeleton {
  root: THREE.Group
  pelvis: THREE.Group
  neck: THREE.Group
  legs: { hipYaw: THREE.Group, thigh: THREE.Group, shin: THREE.Group, foot: THREE.Group }[]
  arms: { shoulder: THREE.Group, elbow: THREE.Group, wrist: THREE.Group }[]
}

const node = (name: string, parent?: THREE.Object3D, pos?: [number, number, number], order?: THREE.EulerOrder) => {
  const g = new THREE.Group()
  g.name = name
  if (pos) g.position.set(...pos)
  if (order) g.rotation.order = order
  parent?.add(g)
  return g
}

export function createSkeleton(): MakeySkeleton {
  const root = node('makey')
  const pelvis = node('pelvis', root, undefined, 'YXZ')
  const neck = node('neck', pelvis, NECK_AT, 'YXZ')
  const legs = [1, -1].map((side) => {
    const hipYaw = node('hipYaw', pelvis, [side * LEG.hipW, 0, 0])
    const thigh = node('thigh', hipYaw, undefined, 'ZXY')
    const shin = node('shin', thigh, [0, -LEG.L1, 0])
    const foot = node('foot', shin, [0, -LEG.L2, 0], 'XZY')
    return { hipYaw, thigh, shin, foot }
  })
  const arms = [1, -1].map((side) => {
    const shoulder = node('shoulder', pelvis, [side * ARM.shoulderX, ARM.shoulderY, 0], 'XZY')
    const elbow = node('elbow', shoulder, [0, -ARM.upper, 0], 'XZY')
    const wrist = node('wrist', elbow, [0, -ARM.fore, 0])
    return { shoulder, elbow, wrist }
  })
  return { root, pelvis, neck, legs, arms }
}

/** Pose from a Makey pose and its 22 joints (gait.poseJoints). */
export function poseSkeleton(sk: MakeySkeleton, p: MakeyPose, q: number[]) {
  sk.pelvis.position.set(p.x, p.y, p.z)
  sk.pelvis.rotation.set(p.pitch, p.yaw, p.roll)
  // Positive neckPitch looks up (nose up = negative X); tilt rolls the head.
  sk.neck.rotation.set(-p.neckPitch, p.neckYaw, p.headTilt)
  for (let i = 0; i < 2; i++) {
    const l = sk.legs[i]!, o = i * 6
    l.hipYaw.rotation.y = q[o]!
    l.thigh.rotation.set(q[o + 2]!, 0, q[o + 1]!)
    l.shin.rotation.x = q[o + 3]!
    l.foot.rotation.set(q[o + 4]!, 0, q[o + 5]!)
    const a = sk.arms[i]!, b = i === 0 ? ARM_L : ARM_R
    a.shoulder.rotation.set(q[b]!, 0, q[b + 1]!)
    a.elbow.rotation.set(q[b + 2]!, 0, q[b + 3]!)
    a.wrist.rotation.z = q[b + 4]!
  }
}

export function roundRect(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape()
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2
  s.moveTo(x0 + r, y0)
  s.lineTo(x1 - r, y0)
  s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x1, y1 - r)
  s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false)
  s.lineTo(x0 + r, y1)
  s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x0, y0 + r)
  s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

/** Profile drawn in (forward, up), extruded across: shape X -> Z, shape Y -> Y. */
export function orientZY(g: THREE.BufferGeometry) {
  const x = new THREE.Vector3(0, 0, 1), y = new THREE.Vector3(0, 1, 0)
  g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)))
  return g
}

export function mergeSimple(parts: THREE.BufferGeometry[]) {
  const nonIdx = parts.map(p => (p.index ? p.toNonIndexed() : p))
  let n = 0
  for (const p of nonIdx) n += p.attributes.position!.count
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3)
  let o = 0
  for (const p of nonIdx) {
    pos.set(p.attributes.position!.array as Float32Array, o)
    nrm.set(p.attributes.normal!.array as Float32Array, o)
    o += p.attributes.position!.count * 3
  }
  parts.forEach(p => p.dispose())
  nonIdx.forEach(p => p.dispose())
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  return g
}

export function instance(tpl: THREE.Group, materials: Materials) {
  const g = tpl.clone()
  g.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh && !(o as THREE.LineSegments).isLineSegments) return
    const key = o.name.slice(o.name.lastIndexOf(':') + 1)
    m.material = key === 'lines' ? materials.line : materials.face[key as MatKey]
  })
  return g
}
