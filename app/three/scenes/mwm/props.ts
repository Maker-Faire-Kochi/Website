import * as THREE from 'three'
import { beamGeometry, blockGeometry, discGeometry, pinGeometry, type Materials } from '../../core/kit'
import { buildProps } from './shared'

export const clipboard = (m: Materials) => buildProps(m, 'clipboard', (a, g) => {
  a.add(g(blockGeometry(0.092, 0.118, 0.006)), 'woodDark')
    .add(g(blockGeometry(0.078, 0.099, 0.002)), 'light', { pos: [0, 0, 0.004] })
    .add(g(blockGeometry(0.038, 0.013, 0.007)), 'metal', { pos: [0, 0.052, 0.007] })
  for (const [i, w] of [0.049, 0.041, 0.047, 0.029].entries()) {
    a.add(g(blockGeometry(w, 0.0025, 0.001)), 'mid', { pos: [(w - 0.049) / 2, 0.023 - i * 0.017, 0.0058], edges: false })
  }
})

export const badge = (m: Materials) => buildProps(m, 'badge', (a, g) => {
  a.add(g(discGeometry(0.045, 0.008)), 'accent')
    .add(g(discGeometry(0.038, 0.002)), 'light', { pos: [0, 0, 0.005] })
    .add(g(discGeometry(0.023, 0.002)), 'red', { pos: [0, 0, 0.0067] })
  for (const x of [-1, 1]) a.add(g(blockGeometry(0.012, 0.037, 0.004)), 'accent', {
    pos: [x * 0.016, -0.043, -0.001], rot: [0, 0, -x * 0.3],
  })
})

export const hammer = (m: Materials) => buildProps(m, 'hammer', (a, g) => {
  a.add(g(pinGeometry(0.005, 0.100)), 'wood', { pos: [0, 0.038, 0], rot: [Math.PI / 2, 0, 0] })
    .add(g(blockGeometry(0.040, 0.023, 0.024)), 'metal', { pos: [0, 0.088, 0] })
    .add(g(blockGeometry(0.012, 0.025, 0.026)), 'dark', { pos: [0.021, 0.088, 0] })
})

export const bench = (m: Materials) => buildProps(m, 'bench', (a, g) => {
  a.add(g(blockGeometry(0.27, 0.018, 0.15)), 'wood', { pos: [0, 0.118, 0] })
  for (const x of [-0.106, 0.106]) for (const z of [-0.054, 0.054]) {
    a.add(g(beamGeometry({ length: 0.089, width: 0.022, thickness: 0.025, holes: [], slots: [[0.018, 0.06]] })), 'dark', { pos: [x, 0.013, z], rot: [0, 0, Math.PI / 2] })
  }
  a.add(g(beamGeometry({ length: 0.096, width: 0.03, thickness: 0.007 })), 'mid', { pos: [-0.048, 0.132, 0], rot: [-Math.PI / 2, 0, 0] })
})

export const kitPart = (m: Materials, n: number) => buildProps(m, `part-${n}`, (a, g) => {
  switch (n % 4) {
    case 0:
      a.add(g(blockGeometry(0.073, 0.033, 0.061)), 'accent')
        .add(g(blockGeometry(0.047, 0.007, 0.042)), 'metal', { pos: [0, 0.019, 0] })
      break
    case 1:
      a.add(g(discGeometry(0.027, 0.019)), 'dark')
        .add(g(discGeometry(0.013, 0.024)), 'metal')
      break
    case 2:
      a.add(g(beamGeometry({ length: 0.057, width: 0.023, thickness: 0.011, slots: [[0.017, 0.040]] }).translate(-0.0285, 0, 0)), 'red')
      break
    case 3:
      a.add(g(blockGeometry(0.045, 0.033, 0.032)), 'light')
        .add(g(pinGeometry(0.006, 0.019)), 'metal', { pos: [0, 0, 0.021] })
      break
  }
})

export const HERO_WORKTOP = 0.122
export const HERO_TRAY_TOP = 0.101

export const heroWorkbench = (m: Materials) => buildProps(m, 'hero-workbench', (a, g) => {
  a.add(g(blockGeometry(0.266, 0.016, 0.174)), 'wood', { pos: [0, HERO_WORKTOP - 0.008, 0] })
  for (const x of [-0.111, 0.111]) for (const z of [-0.066, 0.066]) {
    a.add(g(beamGeometry({ length: 0.089, width: 0.024, thickness: 0.016, slots: [[0.021, 0.068]] })), 'woodDark', {
      pos: [x, 0.012, z], rot: [0, 0, Math.PI / 2],
    })
  }
  a.add(g(beamGeometry({ length: 0.211, width: 0.025, thickness: 0.012, slots: [[0.030, 0.091], [0.120, 0.181]] })), 'accent', {
    pos: [-0.1055, 0.09, 0.075],
  })
})

export const heroPartsTray = (m: Materials) => buildProps(m, 'hero-parts-tray', (a, g) => {
  a.add(g(blockGeometry(0.354, 0.012, 0.205)), 'wood', { pos: [0, HERO_TRAY_TOP - 0.006, 0] })
  for (const x of [-0.137, 0.137]) {
    a.add(g(blockGeometry(0.032, 0.091, 0.119)), 'woodDark', { pos: [x, 0.0445, 0] })
  }
  for (const z of [-0.100, 0.100]) {
    a.add(g(beamGeometry({ length: 0.330, width: 0.019, thickness: 0.009, slots: [[0.033, 0.143], [0.187, 0.297]] })), 'accent', {
      pos: [-0.165, 0.100, z],
    })
  }
  a.add(g(blockGeometry(0.048, 0.009, 0.051)), 'dark', { pos: [0.129, 0.106, 0.077] })
  for (const [x, z] of [[0.118, 0.065], [0.137, 0.074], [0.125, 0.088]] as const) {
    a.add(g(pinGeometry(0.0045, 0.016)), 'metal', { pos: [x, 0.114, z], rot: [Math.PI / 2, 0, 0] })
  }
})

export const heroChassis = (m: Materials) => buildProps(m, 'chassis', (a, g) => {
  for (const x of [-0.050, 0.050]) {
    a.add(g(beamGeometry({ length: 0.100, width: 0.027, thickness: 0.013, slots: [[0.023, 0.077]] })), 'red', {
      pos: [x, 0, -0.050], rot: [Math.PI / 2, 0, Math.PI / 2],
    })
  }
  a.add(g(blockGeometry(0.085, 0.012, 0.087)), 'accent')
    .add(g(pinGeometry(0.007, 0.156)), 'metal', { pos: [0, -0.001, 0.008], rot: [0, Math.PI / 2, 0] })
  for (const z of [-0.034, 0.034]) {
    a.add(g(blockGeometry(0.057, 0.032, 0.019)), 'metal', { pos: [0, -0.023, z] })
  }
})

export const heroWheel = (m: Materials) => buildProps(m, 'wheel', (a, g) => {
  a.add(g(discGeometry(0.039, 0.024)), 'dark')
    .add(g(discGeometry(0.024, 0.029)), 'metal')
  for (let i = 0; i < 3; i++) {
    const angle = i * 2 * Math.PI / 3
    for (const z of [-0.0155, 0.0155]) {
      a.add(g(blockGeometry(0.014, 0.005, 0.003)), 'red', {
        pos: [0.021 * Math.cos(angle), 0.021 * Math.sin(angle), z], rot: [0, 0, angle],
      })
    }
  }
})

export const heroBoard = (m: Materials) => buildProps(m, 'board', (a, g) => {
  a.add(g(blockGeometry(0.079, 0.007, 0.053)), 'leaf')
    .add(g(blockGeometry(0.025, 0.008, 0.025)), 'dark', { pos: [0, 0.006, 0] })
    .add(g(blockGeometry(0.012, 0.010, 0.017)), 'metal', { pos: [-0.031, 0.006, 0.015] })
  for (const x of [-0.026, 0.026]) for (const z of [-0.016, -0.006, 0.004, 0.014]) {
    a.add(g(blockGeometry(0.004, 0.002, 0.004)), 'wood', { pos: [x, 0.0042, z], edges: false })
  }
})

export const heroBattery = (m: Materials) => buildProps(m, 'battery', (a, g) => {
  a.add(g(blockGeometry(0.047, 0.024, 0.033)), 'dark')
    .add(g(blockGeometry(0.038, 0.002, 0.024)), 'accent', { pos: [0, 0.0125, 0] })
  for (const x of [-0.011, 0.010]) {
    a.add(g(pinGeometry(0.004, 0.004)), 'metal', { pos: [x, 0.014, -0.011], rot: [Math.PI / 2, 0, 0] })
  }
})

export const heroServo = (m: Materials) => buildProps(m, 'servo-head', (a, g) => {
  a.add(g(blockGeometry(0.069, 0.046, 0.048)), 'accent')
    .add(g(blockGeometry(0.056, 0.023, 0.005)), 'dark', { pos: [0, 0, 0.025] })
    .add(g(pinGeometry(0.0035, 0.041)), 'metal', { pos: [0.017, 0.039, -0.002], rot: [Math.PI / 2, 0, 0] })
    .add(g(new THREE.SphereGeometry(0.008, 12, 8)), 'red', { pos: [0.017, 0.061, -0.002] })
  for (const x of [-0.014, 0.014]) {
    a.add(g(discGeometry(0.007, 0.004)), 'light', { pos: [x, 0.001, 0.028] })
  }
})

/** Held like the hammer (handle down the grip); the red pad is the face that meets the page. */
export const STAMP_FACE_Y = 0.095
export const rubberStamp = (m: Materials) => buildProps(m, 'rubber-stamp', (a, g) => {
  a.add(g(pinGeometry(0.0075, 0.070)), 'wood', { pos: [0, 0.035, 0], rot: [Math.PI / 2, 0, 0] })
    .add(g(blockGeometry(0.036, 0.016, 0.036)), 'woodDark', { pos: [0, 0.078, 0] })
    .add(g(blockGeometry(0.032, 0.009, 0.032)), 'red', { pos: [0, 0.0905, 0] })
})

export const PASSPORT_TOP = 0.0105
export const openPassport = (m: Materials) => buildProps(m, 'open-passport', (a, g) => {
  a.add(g(blockGeometry(0.150, 0.006, 0.100)), 'accent', { pos: [0, 0.003, 0] })
  for (const x of [-0.0375, 0.0375]) a.add(g(blockGeometry(0.071, 0.0045, 0.092)), 'light', { pos: [x, 0.00825, 0] })
  a.add(g(blockGeometry(0.003, 0.0048, 0.092)), 'dark', { pos: [0, 0.0084, 0], edges: false })
})

/** The inked mark, a hair above the page so it never shares its plane. */
export const stampMark = (m: Materials) => buildProps(m, 'stamp-mark', (a, g) => {
  a.add(g(discGeometry(0.016, 0.0006, [{ x: 0, y: 0, r: 0.012 }], 40).rotateX(-Math.PI / 2)), 'red', { edges: false })
    .add(g(discGeometry(0.008, 0.0006, [], 32).rotateX(-Math.PI / 2)), 'red', { edges: false })
})

export const BENCH_TOP = 0.127
/** Registration forms stacked under the passport: brings the page up to where the pad lands. */
export const formStack = (m: Materials, height: number) => buildProps(m, 'form-stack', (a, g) => {
  const sheets = Math.max(1, Math.round(height / 0.0035))
  for (let i = 0; i < sheets; i++) {
    a.add(g(blockGeometry(0.164 - (i % 2) * 0.004, height / sheets, 0.112 - (i % 2) * 0.003)), i % 2 ? 'mid' : 'light',
      { pos: [(i % 3 - 1) * 0.002, (i + 0.5) * height / sheets, 0], edges: i === sheets - 1 })
  }
})
