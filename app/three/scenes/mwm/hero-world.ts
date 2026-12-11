import * as THREE from 'three'
import { beamGeometry, blockGeometry, discGeometry, pinGeometry, type Materials } from '../../core/kit'
import { buildProps } from './shared'
import { HERO_WORKTOP } from './props'

/**
 * Makey's workshop for the full-bleed landing hero (hero.ts). Rig-local metres, Makey scale
 * (he is ~0.33 m tall): the floor is the page's own yellow (buildField), a plywood booth wall
 * runs from the focus box's left edge (set per layout in hero.ts, so the copy left of the box
 * always sits on plain yellow) past the top and right edges, and everything else hangs on it
 * or stands in front of it. All static parts are ONE assembly (a draw call per material), so the
 * detail costs triangles, not calls.
 *
 * Layout, left to right: a small-parts drawer cabinet over the parts tray, the pegboard of hand
 * tools and a shelf of stacking bins over the bench (soldering station, solder, meter on its
 * top; a storage shelf under it), a 3D printer on a side table (its carriage is live, see
 * printerCarriage), a tall rack of kit boxes, and on the floor a toolbox, a crate of offcuts
 * and the iron's lead running to a socket strip.
 */
export const WALL_Z = -0.20
export const WALL_H = 2.2
/** The workbench, rig-local: centre x, width, depth. The build is mounted at MOUNT_X on it. */
export const BENCH = { x: 0.30, w: 0.40, d: 0.17 }
/** The printer's bed centre and the carriage's rail height, rig-local. */
export const PRINTER = { x: 0.74, z: -0.105, top: 0.14, rail: 0.23 }

const box = blockGeometry
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** A lead lying through the given points (a tube on a centripetal spline). */
const lead = (pts: THREE.Vector3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 32, r, 6, false)

/** The bench itself (the build's surface is its 'wood' mesh only: nothing else here is wood). */
export const heroBench = (m: Materials) => buildProps(m, 'hero-workbench', (a, g) => {
  const half = BENCH.w / 2 - 0.02
  a.add(g(box(BENCH.w, 0.016, BENCH.d)), 'wood', { pos: [0, HERO_WORKTOP - 0.008, 0] })
  for (const x of [-half, half]) for (const z of [-0.066, 0.066]) {
    a.add(g(beamGeometry({ length: 0.098, width: 0.024, thickness: 0.016, slots: [[0.021, 0.077]] })), 'woodDark', {
      pos: [x, 0.008, z], rot: [0, 0, Math.PI / 2],
    })
  }
  a.add(g(beamGeometry({ length: 2 * half, width: 0.025, thickness: 0.012, slots: [[0.03, half - 0.03], [half + 0.03, 2 * half - 0.03]] })), 'accent', {
    pos: [-half, 0.092, 0.08],
  })
})

/** Everything that never moves, rig-local. */
export const heroWorld = (m: Materials) => buildProps(m, 'hero-world', (a, g) => {
  const W = WALL_Z
  // ── Drawer cabinet over the parts tray ──
  const cab = { x: -0.21, y: 0.17, w: 0.30, h: 0.19, d: 0.05 }
  a.add(g(box(cab.w, cab.h, cab.d)), 'light', { pos: [cab.x, cab.y + cab.h / 2, W + cab.d / 2] })
  const front = g(box(cab.w / 5 - 0.007, cab.h / 4 - 0.007, 0.005))
  const pull = g(box(0.018, 0.004, 0.006))
  for (let c = 0; c < 5; c++) for (let r = 0; r < 4; r++) {
    const x = cab.x - cab.w / 2 + (c + 0.5) * cab.w / 5, y = cab.y + (r + 0.5) * cab.h / 4
    a.add(front, (c + r) % 4 === 0 ? 'accent' : 'mid', { pos: [x, y, W + cab.d + 0.0025] })
    a.add(pull, 'dark', { pos: [x, y - 0.012, W + cab.d + 0.007], edges: false })
  }
  // ── Pegboard and its tools ──
  const peg = { x0: -0.03, x1: 0.62, y0: 0.15, y1: 0.43, z: W + 0.004, pitch: 0.025 }
  a.add(g(box(peg.x1 - peg.x0, peg.y1 - peg.y0, 0.008)), 'woodDark', { pos: [(peg.x0 + peg.x1) / 2, (peg.y0 + peg.y1) / 2, peg.z] })
  const hole = g(new THREE.PlaneGeometry(0.0045, 0.0045))
  for (let x = peg.x0 + peg.pitch / 2; x < peg.x1; x += peg.pitch) {
    for (let y = peg.y0 + peg.pitch / 2; y < peg.y1; y += peg.pitch) a.add(hole, 'dark', { pos: [x, y, peg.z + 0.0042], edges: false })
  }
  const T = peg.z + 0.012
  const pin = g(pinGeometry(0.0025, 0.016))
  const hook = (x: number, y: number) => a.add(pin, 'metal', { pos: [x, y, peg.z + 0.01], edges: false })
  // Screwdrivers, a row of four.
  for (const [i, mat] of (['red', 'accent', 'red', 'dark'] as const).entries()) {
    const x = 0.01 + i * 0.03
    hook(x, 0.405)
    a.add(g(box(0.014, 0.045, 0.012)), mat, { pos: [x, 0.375, T] })
      .add(g(box(0.004, 0.05 - i * 0.006, 0.004)), 'metal', { pos: [x, 0.328 + i * 0.003, T] })
  }
  // Pliers and cutters.
  for (const [i, x] of [0.15, 0.20].entries()) {
    hook(x, 0.405)
    for (const s of [-1, 1]) a.add(g(box(0.008, 0.07, 0.006)), i ? 'accent' : 'red', { pos: [x + s * 0.008, 0.345, T], rot: [0, 0, s * 0.12] })
    a.add(g(box(0.014, 0.03, 0.007)), 'metal', { pos: [x, 0.392, T] })
  }
  // Spanners, small to large.
  for (let i = 0; i < 3; i++) {
    const x = 0.25 + i * 0.026, len = 0.07 + i * 0.015
    hook(x, 0.41)
    a.add(g(box(0.009, len, 0.004)), 'metal', { pos: [x, 0.40 - len / 2, T] })
      .add(g(discGeometry(0.011, 0.004, [{ x: 0, y: 0, r: 0.005 }], 16)), 'metal', { pos: [x, 0.40 - len - 0.006, T] })
  }
  // Hacksaw.
  a.add(g(box(0.13, 0.006, 0.004)), 'metal', { pos: [0.41, 0.395, T] })
    .add(g(box(0.006, 0.04, 0.005)), 'metal', { pos: [0.345, 0.378, T] })
    .add(g(box(0.006, 0.04, 0.005)), 'metal', { pos: [0.475, 0.378, T] })
    .add(g(box(0.126, 0.003, 0.003)), 'dark', { pos: [0.41, 0.36, T], edges: false })
    .add(g(box(0.03, 0.045, 0.01)), 'red', { pos: [0.49, 0.37, T] })
  // Wire spools on a rod, and the tape measure.
  a.add(g(pinGeometry(0.003, 0.17).rotateY(Math.PI / 2)), 'metal', { pos: [0.43, 0.29, T + 0.012] })
  for (const [i, mat] of (['red', 'accent', 'mid', 'dark'] as const).entries()) {
    a.add(g(discGeometry(0.026, 0.024, [], 24).rotateY(Math.PI / 2)), mat, { pos: [0.37 + i * 0.04, 0.29, T + 0.012] })
  }
  a.add(g(discGeometry(0.02, 0.012, [], 20)), 'red', { pos: [0.58, 0.39, T] })
    .add(g(box(0.035, 0.004, 0.006)), 'metal', { pos: [0.58, 0.365, T], edges: false })
  // Calipers and a steel rule.
  a.add(g(box(0.012, 0.11, 0.003)), 'metal', { pos: [0.02, 0.215, T] })
    .add(g(box(0.03, 0.008, 0.004)), 'metal', { pos: [0.03, 0.26, T] })
    .add(g(box(0.008, 0.2, 0.002)), 'metal', { pos: [0.6, 0.27, T] })
  // ── Shelf of stacking bins over the bench and cabinet ──
  const shelfY = 0.465
  a.add(g(box(1.1, 0.012, 0.075)), 'wood', { pos: [0.17, shelfY, W + 0.0375] })
  for (const x of [-0.30, 0.17, 0.60]) {
    a.add(g(beamGeometry({ length: 0.07, width: 0.016, thickness: 0.01, holes: [0, 0.07] })), 'accent', { pos: [x, shelfY - 0.008, W + 0.005], rot: [0, -Math.PI / 2, 0] })
  }
  const bin = g(box(0.07, 0.05, 0.06))
  const lip = g(box(0.05, 0.015, 0.004))
  for (let i = 0; i < 12; i++) {
    const x = -0.33 + i * 0.083
    const mat = (['accent', 'red', 'accent', 'light'] as const)[i % 4]
    a.add(bin, mat, { pos: [x, shelfY + 0.031, W + 0.04] })
      .add(lip, 'light', { pos: [x, shelfY + 0.024, W + 0.072], edges: false })
  }
  // Boxes on top of the bins, and a coil of filament.
  a.add(g(box(0.16, 0.07, 0.06)), 'woodDark', { pos: [-0.18, shelfY + 0.091, W + 0.035] })
    .add(g(box(0.11, 0.05, 0.06)), 'light', { pos: [0.38, shelfY + 0.081, W + 0.035] })
    .add(g(discGeometry(0.035, 0.022, [{ x: 0, y: 0, r: 0.012 }], 28)), 'mid', { pos: [0.08, shelfY + 0.091, W + 0.04] })
  // ── On and under the bench ──
  const top = HERO_WORKTOP, bx = BENCH.x
  // Soldering station: base, iron holder coil, sponge tray, the dial.
  a.add(g(box(0.05, 0.022, 0.045)), 'dark', { pos: [bx + 0.165, top + 0.011, -0.05] })
    .add(g(discGeometry(0.007, 0.003, [], 16)), 'red', { pos: [bx + 0.165, top + 0.012, -0.0265] })
    .add(g(pinGeometry(0.008, 0.035).rotateX(-0.9)), 'metal', { pos: [bx + 0.165, top + 0.04, -0.06] })
    .add(g(box(0.03, 0.008, 0.022)), 'mid', { pos: [bx + 0.165, top + 0.026, -0.04] })
  // A reel of solder and a multimeter.
  a.add(g(discGeometry(0.016, 0.014, [{ x: 0, y: 0, r: 0.005 }], 20).rotateX(Math.PI / 2)), 'metal', { pos: [bx + 0.165, top + 0.007, 0.03] })
    .add(g(box(0.034, 0.012, 0.05)), 'red', { pos: [bx + 0.12, top + 0.006, -0.055], rot: [0, 0.3, 0] })
    .add(g(box(0.024, 0.003, 0.018)), 'dark', { pos: [bx + 0.12, top + 0.0135, -0.06], rot: [0, 0.3, 0], edges: false })
  // Under the bench: a plank shelf with a storage box and a coil of cable.
  a.add(g(box(BENCH.w - 0.05, 0.01, 0.13)), 'woodDark', { pos: [bx, 0.032, 0] })
    .add(g(box(0.12, 0.05, 0.09)), 'accent', { pos: [bx - 0.08, 0.062, 0] })
    .add(g(discGeometry(0.035, 0.012, [{ x: 0, y: 0, r: 0.02 }], 24).rotateX(Math.PI / 2)), 'dark', { pos: [bx + 0.09, 0.043, 0.01] })
  // The iron's lead, down the back of the bench to a socket strip on the floor.
  a.add(g(lead([v(bx + 0.165, top + 0.01, -0.075), v(bx + 0.19, top - 0.03, -0.11), v(bx + 0.205, 0.01, -0.14), v(bx + 0.26, 0.003, -0.155), v(0.62, 0.003, -0.165)], 0.0025)), 'dark', { edges: false })
    .add(g(box(0.09, 0.014, 0.025)), 'light', { pos: [0.66, 0.007, -0.17] })
  // ── 3D printer on its side table ──
  const P = PRINTER
  for (const x of [-0.13, 0.13]) for (const z of [-0.05, 0.05]) {
    a.add(g(box(0.016, P.top - 0.008, 0.016)), 'woodDark', { pos: [P.x + x, (P.top - 0.008) / 2, P.z + z] })
  }
  a.add(g(box(0.30, 0.016, 0.14)), 'wood', { pos: [P.x, P.top - 0.008, P.z] })
  a.add(g(box(0.2, 0.018, 0.12)), 'dark', { pos: [P.x, P.top + 0.009, P.z] })
  for (const x of [-0.09, 0.09]) {
    a.add(g(beamGeometry({ length: 0.2, width: 0.016, thickness: 0.016, slots: [[0.03, 0.17]] })), 'accent', {
      pos: [P.x + x, P.top + 0.018, P.z], rot: [0, 0, Math.PI / 2],
    })
  }
  a.add(g(beamGeometry({ length: 0.18, width: 0.016, thickness: 0.016, slots: [[0.03, 0.15]] })), 'accent', { pos: [P.x - 0.09, P.top + 0.218, P.z] })
  a.add(g(box(0.13, 0.004, 0.10)), 'metal', { pos: [P.x, P.top + 0.03, P.z] })
  // Today's print: a little Makey head, half done.
  a.add(g(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 24)), 'red', { pos: [P.x, P.top + 0.047, P.z] })
  a.add(g(pinGeometry(0.002, 0.17).rotateY(Math.PI / 2)), 'metal', { pos: [P.x, P.rail, P.z + 0.008] })
  a.add(g(pinGeometry(0.002, 0.17).rotateY(Math.PI / 2)), 'metal', { pos: [P.x, P.rail, P.z - 0.012] })
  // Filament spool on the frame's side.
  a.add(g(discGeometry(0.045, 0.03, [{ x: 0, y: 0, r: 0.014 }], 28).rotateY(Math.PI / 2)), 'mid', { pos: [P.x + 0.12, P.top + 0.16, P.z] })
  // ── Tall rack of kit boxes, off to the right ──
  const R = { x: 1.12, w: 0.36, d: 0.11 }
  for (const x of [-R.w / 2, R.w / 2]) {
    a.add(g(beamGeometry({ length: 0.9, width: 0.02, thickness: 0.014, slots: [[0.04, 0.42], [0.48, 0.86]] })), 'accent', {
      pos: [R.x + x, 0, W + R.d], rot: [0, 0, Math.PI / 2],
    })
  }
  for (const [i, y] of [0.06, 0.26, 0.46, 0.66].entries()) {
    a.add(g(box(R.w, 0.012, R.d)), 'wood', { pos: [R.x, y, W + R.d / 2] })
    const mats = (['light', 'red', 'woodDark', 'accent'] as const)
    for (let j = 0; j < 3; j++) {
      const h = 0.06 + ((i + j) % 3) * 0.025
      a.add(g(box(0.1, h, 0.085)), mats[(i + j) % 4]!, { pos: [R.x - 0.12 + j * 0.12, y + 0.006 + h / 2, W + 0.055] })
    }
  }
  // ── On the floor ──
  // A red toolbox, lid and handle.
  a.add(g(box(0.12, 0.055, 0.06)), 'red', { pos: [0.60, 0.0275, 0.13], rot: [0, -0.25, 0] })
    .add(g(box(0.124, 0.012, 0.064)), 'red', { pos: [0.60, 0.061, 0.13], rot: [0, -0.25, 0] })
    .add(g(box(0.05, 0.008, 0.008)), 'dark', { pos: [0.60, 0.072, 0.13], rot: [0, -0.25, 0] })
  // A crate of offcuts by the printer table.
  a.add(g(box(0.13, 0.06, 0.09)), 'woodDark', { pos: [0.93, 0.03, 0.05], rot: [0, 0.18, 0] })
  for (const [i, h] of [0.11, 0.08, 0.13].entries()) {
    a.add(g(box(0.012, h, 0.02)), 'wood', { pos: [0.90 + i * 0.025, 0.04 + h / 2, 0.05], rot: [0.12 * (i - 1), 0.18, 0.1 * (1 - i)] })
  }
})

/** The printer's live carriage: the hot end and its nozzle. */
export const printerCarriage = (m: Materials) => buildProps(m, 'printer-carriage', (a, g) => {
  a.add(g(box(0.034, 0.03, 0.032)), 'dark', { pos: [0, 0, 0] })
    .add(g(new THREE.CylinderGeometry(0.004, 0.0015, 0.012, 12)), 'metal', { pos: [0, -0.021, 0] })
})

/** Tools ride in Makey's grip: origin at the grip, +y from the hand to the working tip. */
export const DRIVER_TIP = 0.066
export const screwdriver = (m: Materials) => buildProps(m, 'screwdriver', (a, g) => {
  a.add(g(pinGeometry(0.0075, 0.046).rotateX(Math.PI / 2)), 'red', { pos: [0, 0.002, 0] })
    .add(g(pinGeometry(0.0022, 0.04).rotateX(Math.PI / 2)), 'metal', { pos: [0, 0.045, 0] })
    .add(g(box(0.005, 0.004, 0.0015)), 'metal', { pos: [0, DRIVER_TIP - 0.002, 0], edges: false })
})

export const IRON_TIP = 0.078
export const solderingIron = (m: Materials) => buildProps(m, 'soldering-iron', (a, g) => {
  a.add(g(pinGeometry(0.0068, 0.05).rotateX(Math.PI / 2)), 'dark', { pos: [0, 0.0, 0] })
    .add(g(pinGeometry(0.0075, 0.008).rotateX(Math.PI / 2)), 'metal', { pos: [0, 0.028, 0] })
    .add(g(pinGeometry(0.0026, 0.04).rotateX(Math.PI / 2)), 'metal', { pos: [0, 0.052, 0] })
    .add(g(new THREE.CylinderGeometry(0.0009, 0.0024, 0.007, 12)), 'metal', { pos: [0, IRON_TIP - 0.0035, 0] })
})

/** The booth wall from `left` (rig-local x) past the right edge, with a slotted post on its end. */
export const heroWall = (m: Materials, left: number) => buildProps(m, 'hero-wall', (a, g) => {
  const right = 6
  a.add(g(box(right - left, WALL_H, 0.02)), 'wood', { pos: [(left + right) / 2, WALL_H / 2, WALL_Z - 0.01] })
    .add(g(beamGeometry({ length: WALL_H, width: 0.026, thickness: 0.018, slots: [[0.04, 0.4], [0.46, 0.82], [0.88, 1.24]] })), 'accent', {
      pos: [left + 0.013, 0, WALL_Z + 0.009], rot: [0, 0, Math.PI / 2],
    })
})
