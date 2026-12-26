import * as THREE from 'three'
import { Assembly, blockGeometry, discGeometry, extrude, pinGeometry, type Materials } from '../../core/kit'
import { Rig, RigSource } from '../dog/rig'
import { ARM, LEG } from './ik'
import { NECK_AT, instance, mergeSimple, orientZY, roundRect, type MakeySkeleton } from './model'

/**
 * Makey as the official Maker Faire mark draws him: all red, a plain half dome with two round white
 * eyes (never antennae or a visor), a tall M on a white disc, and thin white gaps between the parts.
 * The homepage and the 404 use him. The Make with Makey scenes keep the Makey in model.ts, on the
 * owner's request; both share one skeleton and one set of motions.
 */

const TORSO = { w: 0.13, y0: 0.008, y1: 0.122, d: 0.085, r: 0.022 }
const EYE = { x: 0.034, y: 0.030, r: 0.0125 }
const HEAD_R = 0.063
const DOME_Y = 0.012, DOME_H = 0.060

/** The badge's bold "M", as an outline (unit height, centred). */
function mShape(w: number, h: number) {
  const pts: [number, number][] = [[0, 0], [0.24, 0], [0.24, 0.6], [0.41, 0], [0.59, 0], [0.76, 0.6], [0.76, 0], [1, 0], [1, 1], [0.68, 1], [0.5, 0.4], [0.32, 1], [0, 1]]
  const s = new THREE.Shape()
  pts.forEach(([x, y], i) => (i ? s.lineTo : s.moveTo).call(s, (x - 0.5) * w, (y - 0.5) * h))
  s.closePath()
  return s
}

/** A soft round glow for the eyes (shared canvas texture). */
let glowTex: THREE.CanvasTexture | null = null
let glowRefs = 0
function glowTexture() {
  if (!glowTex) {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.35, 'rgba(255,255,255,0.25)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    glowTex = new THREE.CanvasTexture(c)
    glowTex.colorSpace = THREE.SRGBColorSpace
  }
  glowRefs++
  return glowTex
}

interface Shared {
  body: THREE.Group
  head: THREE.Group
  eyes: THREE.BufferGeometry
  rig: RigSource
  geos: THREE.BufferGeometry[]
  refs: number
}
let shared: Shared | null = null

const lathe = (profile: [number, number][], segments: number) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments)

function eyePoint(x: number, y: number, offset: number, point: THREE.Vector3, normal: THREE.Vector3) {
  const dy = y - DOME_Y
  const z = Math.sqrt(HEAD_R ** 2 * (1 - (dy / DOME_H) ** 2) - x ** 2)
  normal.set(x, dy * (HEAD_R / DOME_H) ** 2, z).normalize()
  // Offset in Z to preserve the circle in front view, with the given normal clearance.
  point.set(x, y, z + offset / normal.z)
}

function sleeve(top: number, bottom: number, length: number) {
  const gap = 0.004, bevel = 0.0015, y = gap - length
  return lathe([[0, y], [bottom - bevel, y], [bottom, y + bevel],
    [top, -gap - bevel], [top - bevel, -gap], [0, -gap]], 24)
}

const smoothPart = { edges: false }

function build(materials: Materials): Shared {
  const geos: THREE.BufferGeometry[] = []
  const keep = <T extends THREE.BufferGeometry>(g: T) => (geos.push(g), g)

  // ── Body ──
  const ty = (TORSO.y0 + TORSO.y1) / 2
  const front = TORSO.d / 2
  const body = new Assembly()
    .add(keep(extrude(roundRect(TORSO.w, TORSO.y1 - TORSO.y0, TORSO.r, 0, ty), TORSO.d, 10)), 'red')
    .add(keep(blockGeometry(TORSO.w + 0.0006, 0.003, TORSO.d + 0.0006)), 'light', { pos: [0, ty, 0], edges: false })
    .add(keep(discGeometry(0.034, 0.004, [], 32)), 'light', { pos: [0, ty, front + 0.0015] })
    .add(keep(extrude(mShape(0.040, 0.038), 0.002)), 'red', { pos: [0, ty, front + 0.004], edges: false })
    .add(keep(blockGeometry(0.09, 0.02, 0.045)), 'light', { pos: [0, 0, 0], edges: false })
    .add(keep(pinGeometry(0.048, NECK_AT[1] - TORSO.y1).rotateX(Math.PI / 2)), 'light', { pos: [0, (TORSO.y1 + NECK_AT[1]) / 2, 0], edges: false })
  const bodyG = body.build(materials, 'makey-body')

  // ── Head: rounded lower lip, short cylinder, and a quarter ellipse ──
  const lip = 0.003, prof: [number, number][] = [[0, 0], [HEAD_R - lip, 0]]
  for (let i = 1; i <= 3; i++) {
    const a = i * Math.PI / 6
    prof.push([HEAD_R - lip + lip * Math.sin(a), lip * (1 - Math.cos(a))])
  }
  for (let i = 0; i <= 12; i++) {
    const a = i * Math.PI / 24
    prof.push([i === 12 ? 0 : HEAD_R * Math.cos(a), DOME_Y + DOME_H * Math.sin(a)])
  }
  const headG = new Assembly().add(keep(lathe(prof, 48)), 'red', smoothPart).build(materials, 'makey-head')

  // Project concentric rings from the front onto the dome.
  const point = new THREE.Vector3(), normal = new THREE.Vector3()
  const eyeParts: THREE.BufferGeometry[] = []
  for (const side of [1, -1]) {
    const g = new THREE.RingGeometry(0, EYE.r, 32, 4)
    const pos = g.attributes.position!, nrm = g.attributes.normal!
    for (let i = 0; i < pos.count; i++) {
      eyePoint(pos.getX(i) + side * EYE.x, pos.getY(i) + EYE.y, 0.0008, point, normal)
      pos.setXYZ(i, point.x, point.y, point.z)
      nrm.setXYZ(i, normal.x, normal.y, normal.z)
    }
    eyeParts.push(g)
  }
  const eyes = mergeSimple(eyeParts)

  // ── Limbs (rig) ── nodes: 0-2 left shoulder/elbow/wrist, 3-5 right, 6-8 left thigh/shin/foot, 9-11 right.
  const rig = new RigSource()
  const padProf: [number, number][] = [[0, -0.022], [0.022, -0.022], [0.024, -0.019]]
  for (let i = 0; i <= 10; i++) padProf.push([i === 10 ? 0 : 0.024 * Math.cos(i * Math.PI / 20), -0.014 + 0.032 * Math.sin(i * Math.PI / 20)])
  const pad = keep(lathe(padProf, 24))
  const core = (r: number, length: number) => keep(new THREE.CylinderGeometry(r, r, length, 16).translate(0, -length / 2, 0))
  const upper = core(0.011, ARM.upper), fore = core(0.010, ARM.fore)
  const thigh = core(0.012, LEG.L1), shin = core(0.011, LEG.L2)
  const armJoint = keep(new THREE.SphereGeometry(0.011, 16, 10))
  const legJoint = keep(new THREE.SphereGeometry(0.0125, 16, 10))
  // Fills most of the upper arm, so only two thin white gaps show, as in the mark.
  const upperG = keep(new THREE.CylinderGeometry(0.0125, 0.0125, 0.0145, 24).translate(0, -0.03325, 0))
  const foreG = keep(sleeve(0.0135, 0.017, ARM.fore))
  const hand = keep(extrude(roundRect(0.026, 0.03, 0.011, 0, -0.015), 0.019, 6))
  const thighG = keep(sleeve(0.018, 0.018, LEG.L1))
  const shinG = keep(sleeve(0.017, 0.0215, LEG.L2))
  const footProf = new THREE.Shape()
  {
    const z0 = LEG.heel - 0.006, z1 = LEG.toe + 0.006, y0 = -LEG.ankleH, y1 = -LEG.ankleH + 0.03
    footProf.moveTo(z0 + 0.012, y0)
    footProf.lineTo(z1 - 0.014, y0)
    footProf.absarc(z1 - 0.014, y0 + 0.014, 0.014, -Math.PI / 2, Math.PI / 2, false)
    footProf.lineTo(z0 + 0.012, y1)
    footProf.absarc(z0 + 0.012, y1 - 0.012, 0.012, Math.PI / 2, Math.PI, false)
    footProf.lineTo(z0, y0 + 0.012)
    footProf.absarc(z0 + 0.012, y0 + 0.012, 0.012, Math.PI, Math.PI * 1.5, false)
  }
  const footG = keep(orientZY(extrude(footProf, 2 * LEG.footHalfW, 8)))
  const footPos = footG.attributes.position!
  for (let i = 0; i < footPos.count; i++) footPos.setX(i, footPos.getX(i) * (1 - 0.2 * (footPos.getY(i) + LEG.ankleH) / 0.03))
  footG.computeVertexNormals()
  for (let s = 0; s < 2; s++) {
    const a = s * 3, l = 6 + s * 3
    rig.add(a, pad, 'red')
    rig.add(a, upper, 'light', smoothPart)
    rig.add(a, upperG, 'red')
    rig.add(a + 1, armJoint, 'light', smoothPart)
    rig.add(a + 1, fore, 'light', smoothPart)
    rig.add(a + 1, foreG, 'red')
    rig.add(a + 2, hand, 'red')
    rig.add(l, legJoint, 'light', smoothPart)
    rig.add(l, thigh, 'light', smoothPart)
    rig.add(l, thighG, 'red')
    rig.add(l + 1, legJoint, 'light', smoothPart)
    rig.add(l + 1, shin, 'light', smoothPart)
    rig.add(l + 1, shinG, 'red')
    rig.add(l + 2, footG, 'red')
  }
  return { body: bodyG, head: headG, eyes, rig, geos, refs: 0 }
}

const EYE_DIM = new THREE.Color('#E6E2DA')
const EYE_BRIGHT = new THREE.Color('#FFFFFF')

export interface OfficialMakeyParts {
  rig: Rig
  meshes: THREE.Mesh[]
  setGlow(k: number): void
  dispose(): void
}

export function buildOfficialMakey(materials: Materials, sk: MakeySkeleton): OfficialMakeyParts {
  if (!shared) shared = build(materials)
  const S = shared
  S.refs++
  const body = instance(S.body, materials)
  sk.pelvis.add(body)
  const head = instance(S.head, materials)
  sk.neck.add(head)

  // Per robot: its own eye materials, so each one's eyes can brighten on their own.
  const eyeMat = new THREE.MeshBasicMaterial({ color: EYE_BRIGHT.clone() })
  const eyes = new THREE.Mesh(S.eyes, eyeMat)
  eyes.name = 'makey-eyes'
  head.add(eyes)
  const glowMat = new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, opacity: 0 })
  const glows: THREE.Sprite[] = []
  const normal = new THREE.Vector3()
  for (const side of [1, -1]) {
    const sp = new THREE.Sprite(glowMat)
    eyePoint(side * EYE.x, EYE.y, 0.0016, sp.position, normal)
    sp.renderOrder = 2
    head.add(sp)
    glows.push(sp)
  }

  const nodes = [
    ...sk.arms.flatMap(a => [a.shoulder, a.elbow, a.wrist]),
    ...sk.legs.flatMap(l => [l.thigh, l.shin, l.foot]),
  ]
  const rig = new Rig(S.rig, nodes, materials, sk.root, 'makey-limbs')
  const meshes: THREE.Mesh[] = []
  for (const g of [body, head]) g.traverse(o => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh))
  let disposed = false
  return {
    rig,
    meshes,
    setGlow(k: number) {
      const t = Math.min(1, Math.max(0, k))
      eyeMat.color.copy(EYE_DIM).lerp(EYE_BRIGHT, t)
      glowMat.opacity = 0.16 * Math.max(0, (t - 0.7) / 0.3) ** 2
      const s = 0.027 + 0.010 * t
      glows[0]!.scale.setScalar(s)
      glows[1]!.scale.setScalar(s)
    },
    dispose() {
      if (disposed) return
      disposed = true
      rig.dispose()
      body.removeFromParent()
      head.removeFromParent()
      eyeMat.dispose()
      glowMat.dispose()
      if (--glowRefs === 0 && glowTex) {
        glowTex.dispose()
        glowTex = null
      }
      if (--S.refs === 0 && shared === S) {
        S.geos.forEach(g => g.dispose())
        S.eyes.dispose()
        S.body.traverse(o => (o as THREE.Mesh).geometry?.dispose())
        S.head.traverse(o => (o as THREE.Mesh).geometry?.dispose())
        shared = null
      }
    },
  }
}
