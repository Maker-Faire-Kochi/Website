import * as THREE from 'three'
import { DT, FixedClock } from '~/three/core/clock'
import { createMaterials } from '~/three/core/kit'
import { readPalette } from '~/three/core/palette'
import { passportScroll } from '~/three/core/signal'
import flip from '~/three/scenes/mwm/passport-flip'

/** The part of the canvas the book sits in: left, right, top, bottom, as fractions. */
export type Focus = [number, number, number, number]
export interface BookletMessage { step?: number, focus?: Focus, size?: { w: number, h: number, dpr: number } }

const MAX_PIXELS = 3.7e6

/** Builds the scene on `canvas` and returns the function that updates it. Runs in a worker or on the page. */
export async function drawBooklet(canvas: OffscreenCanvas | HTMLCanvasElement, first: BookletMessage, onDrawn: () => void) {
  let { focus, size } = first as Required<BookletMessage>
  passportScroll.step = first.step ?? 0
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setClearColor(0, 0)
  renderer.shadowMap.enabled = true
  const palette = readPalette()
  const inst = await flip({ materials: createMaterials(palette), palette, posterMode: false, coarse: false, width: size.w, height: size.h })
  const camera = inst.camera as THREE.PerspectiveCamera
  let stale = true
  const fit = () => {
    stale = false
    const { w, h, dpr } = size, [x0, x1, y0, y1] = focus
    const fw = w * (x1 - x0), fh = h * (y1 - y0)
    renderer.setPixelRatio(Math.min(dpr, 2, Math.sqrt(MAX_PIXELS / (w * h))))
    renderer.setSize(w, h, false)
    inst.resize(fw, fh)
    camera.setViewOffset(fw, fh, -w * x0, -h * y0, w, h)
  }
  fit()
  await renderer.compileAsync(inst.scene, camera).catch(() => {})

  const clock = new FixedClock()
  let raf = 0, drawn = false
  const kick = () => { raf ||= requestAnimationFrame(tick) }
  const tick = (now: number) => {
    raf = 0
    if (stale) fit()
    inst.frame(clock.advance(now, () => inst.step(DT), 8))
    renderer.render(inst.scene, camera)
    if (!drawn) { drawn = true; onDrawn() }
    if (inst.idle?.()) clock.reset()
    else kick()
  }
  canvas.addEventListener('webglcontextrestored', kick)
  kick()

  return (m: BookletMessage) => {
    if (m.step !== undefined) passportScroll.step = m.step
    if (m.size) size = m.size
    if (m.focus) focus = m.focus
    if (m.size || m.focus) stale = true
    kick()
  }
}
