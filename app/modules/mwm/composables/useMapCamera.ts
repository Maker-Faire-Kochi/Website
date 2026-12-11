/**
 * A pan/zoom camera for an SVG map: ONE transform on one <g>, written straight to the DOM in a
 * requestAnimationFrame loop (no Vue re-render per frame). Screen = world * k + (x, y), in CSS px,
 * because the <svg> viewBox is kept equal to the stage's pixel size.
 *
 * Input: wheel (ctrl/meta or trackpad pinch always; a plain wheel only once the map is engaged),
 * mouse drag with inertia, two-finger pinch/pan on touch (one finger pans only when zoomed in, so a
 * finger on an un-zoomed map still scrolls the page), double-click / double-tap, keyboard.
 * `flyTo` follows van Wijk & Nuij's smooth zoom path (the one d3-zoom uses), eased.
 */
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export interface Box { x0: number, y0: number, x1: number, y1: number }
export interface Camera { k: number, x: number, y: number }
export type HintKind = 'wheel' | 'touch'

interface Options {
  stage: Ref<HTMLElement | null>
  layer: Ref<SVGGElement | null>
  /** The world the camera may show; the fit view frames it with `pad` world units around. */
  world: Box
  pad: number
  maxZoom: number
  /** True when motion should be instant (Pause, reduced motion). */
  still: () => boolean
  /** Called every frame the camera moved, after the transform is written. */
  onFrame: (cam: Camera, zoom: number) => void
  /** The visitor tried to zoom or pan in a way that is reserved for the page (show a hint). */
  onHint: (kind: HintKind) => void
  /** A tap on a point that is not a drag (lets the caller tell double taps from selections). */
  onDoubleTap: (sx: number, sy: number) => void
}

const TAP_SLOP = { mouse: 5, pen: 8, touch: 10 } as Record<string, number>
const RHO = 1.4

export function useMapCamera(o: Options) {
  const size = { w: 0, h: 0 }
  let k0 = 1
  const cam: Camera = { k: 1, x: 0, y: 0 }
  /** Coarse, reactive facts for the template; each changes rarely, so this is cheap. */
  const zoomed = ref(false)
  const atMin = ref(true)
  const atMax = ref(false)
  const labels = ref(false)
  const moving = ref(false)
  const engaged = ref(false)

  // ---------- geometry ----------
  const ww = o.world.x1 - o.world.x0
  const wh = o.world.y1 - o.world.y0
  const kMin = () => k0
  const kMax = () => k0 * o.maxZoom
  const clampK = (k: number) => Math.min(kMax(), Math.max(kMin(), k))

  function clampCam(c: Camera): Camera {
    const k = c.k
    const hw = size.w / (2 * k)
    const hh = size.h / (2 * k)
    const cx = (size.w / 2 - c.x) / k
    const cy = (size.h / 2 - c.y) / k
    const ax = o.world.x0 - o.pad + hw
    const bx = o.world.x1 + o.pad - hw
    const ay = o.world.y0 - o.pad + hh
    const by = o.world.y1 + o.pad - hh
    const ncx = Math.min(Math.max(ax, bx), Math.max(Math.min(ax, bx), cx))
    const ncy = Math.min(Math.max(ay, by), Math.max(Math.min(ay, by), cy))
    return { k, x: size.w / 2 - ncx * k, y: size.h / 2 - ncy * k }
  }

  /**
   * The camera that frames `box` (world units) with `margin` around it, clamped. `inset` (stage px)
   * keeps the box clear of on-map UI along the top and bottom when there is room to.
   */
  function fit(box: Box | null, margin = 0, inset = { top: 0, bottom: 0 }): Camera {
    const b = box ?? o.world
    const bw = b.x1 - b.x0 + 2 * margin
    const bh = b.y1 - b.y0 + 2 * margin
    const room = size.h - inset.top - inset.bottom
    const usable = box && room > size.h * 0.45
    const h = usable ? room : size.h
    const k = box ? clampK(Math.min(size.w / bw, h / bh)) : k0
    const cx = (b.x0 + b.x1) / 2
    const cy = (b.y0 + b.y1) / 2
    const sy = usable ? inset.top + room / 2 : size.h / 2
    return clampCam({ k, x: size.w / 2 - cx * k, y: sy - cy * k })
  }

  // ---------- writing a frame ----------
  let written: Camera | null = null
  function write() {
    const g = o.layer.value
    if (!g) return
    if (written && written.k === cam.k && written.x === cam.x && written.y === cam.y) return
    written = { ...cam }
    g.setAttribute('transform', `translate(${cam.x.toFixed(2)} ${cam.y.toFixed(2)}) scale(${cam.k.toFixed(5)})`)
    const z = cam.k / k0
    if (zoomed.value !== z > 1.02) zoomed.value = z > 1.02
    if (atMin.value !== z <= 1.001) atMin.value = z <= 1.001
    if (atMax.value !== z >= o.maxZoom - 0.001) atMax.value = z >= o.maxZoom - 0.001
    if (labels.value !== z >= 1.7) labels.value = z >= 1.7
    o.onFrame(cam, z)
  }

  // ---------- the animation loop: one rAF for flights, inertia and smoothed wheel zoom ----------
  type Anim =
    | { kind: 'fly', t0: number, dur: number, at: (t: number) => Camera, end: Camera }
    | { kind: 'glide', vx: number, vy: number, last: number }
    | { kind: 'wheel', k: number, sx: number, sy: number, last: number }
  let anim: Anim | null = null
  let raf = 0
  let settleTimer: ReturnType<typeof setTimeout> | undefined

  function setMoving(on: boolean) {
    clearTimeout(settleTimer)
    if (on) {
      if (!moving.value) moving.value = true
    }
    else {
      settleTimer = setTimeout(() => {
        moving.value = false
      }, 120)
    }
  }

  function loop(now: number) {
    raf = 0
    if (!anim) return
    if (anim.kind === 'fly') {
      const t = Math.min(1, (now - anim.t0) / anim.dur)
      Object.assign(cam, t >= 1 ? anim.end : anim.at(easeInOutCubic(t)))
      if (t >= 1) anim = null
    }
    else if (anim.kind === 'glide') {
      const dt = Math.min(48, now - anim.last)
      anim.last = now
      const next = clampCam({ k: cam.k, x: cam.x + anim.vx * dt, y: cam.y + anim.vy * dt })
      // Hitting the edge kills that axis, so the map stops against the bound instead of sliding along it.
      if (Math.abs(next.x - (cam.x + anim.vx * dt)) > 0.01) anim.vx = 0
      if (Math.abs(next.y - (cam.y + anim.vy * dt)) > 0.01) anim.vy = 0
      Object.assign(cam, next)
      const decay = Math.exp(-dt / 325)
      anim.vx *= decay
      anim.vy *= decay
      if (Math.hypot(anim.vx, anim.vy) < 0.02) anim = null
    }
    else {
      const dt = Math.min(48, now - anim.last)
      anim.last = now
      const f = 1 - Math.pow(0.72, dt / 16.7)
      const k = Math.abs(anim.k - cam.k) / anim.k < 0.002 ? anim.k : cam.k + (anim.k - cam.k) * f
      Object.assign(cam, zoomAround(cam, k, anim.sx, anim.sy))
      if (k === anim.k) anim = null
    }
    write()
    if (anim) raf = requestAnimationFrame(loop)
    else setMoving(false)
  }

  function start(a: Anim) {
    anim = a
    setMoving(true)
    if (!raf) raf = requestAnimationFrame(loop)
  }
  function stop() {
    anim = null
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

  function zoomAround(c: Camera, k: number, sx: number, sy: number): Camera {
    const wx = (sx - c.x) / c.k
    const wy = (sy - c.y) / c.k
    return clampCam({ k, x: sx - wx * k, y: sy - wy * k })
  }

  /** Jump (still) or fly to a camera. */
  function goTo(target: Camera, opts: { minMs?: number, maxMs?: number } = {}) {
    stop()
    if (o.still() || !size.w) {
      Object.assign(cam, target)
      write()
      return
    }
    const path = smoothZoom(cam, target)
    const dur = Math.min(opts.maxMs ?? 850, Math.max(opts.minMs ?? 520, path.ms))
    start({ kind: 'fly', t0: performance.now(), dur, at: path.at, end: target })
  }

  /** van Wijk & Nuij (2003): the shortest-feeling zoom-and-pan path, in view-centre / view-width space. */
  function smoothZoom(a: Camera, b: Camera) {
    const span = (size.w + size.h) / 2
    const p0 = [(size.w / 2 - a.x) / a.k, (size.h / 2 - a.y) / a.k, span / a.k] as const
    const p1 = [(size.w / 2 - b.x) / b.k, (size.h / 2 - b.y) / b.k, span / b.k] as const
    const [ux0, uy0, w0] = p0
    const [ux1, uy1, w1] = p1
    const dx = ux1 - ux0
    const dy = uy1 - uy0
    const d2 = dx * dx + dy * dy
    const rho2 = RHO * RHO
    let S: number
    let at: (t: number) => [number, number, number]
    if (d2 < 1e-6) {
      S = Math.log(w1 / w0) / RHO
      at = t => [ux0 + t * dx, uy0 + t * dy, w0 * Math.exp(RHO * t * S)]
    }
    else {
      const d1 = Math.sqrt(d2)
      const b0 = (w1 * w1 - w0 * w0 + rho2 * rho2 * d2) / (2 * w0 * rho2 * d1)
      const b1 = (w1 * w1 - w0 * w0 - rho2 * rho2 * d2) / (2 * w1 * rho2 * d1)
      const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0)
      const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1)
      S = (r1 - r0) / RHO
      at = (t) => {
        const s = t * S
        const u = w0 / (rho2 * d1) * (Math.cosh(r0) * Math.tanh(RHO * s + r0) - Math.sinh(r0))
        return [ux0 + u * dx, uy0 + u * dy, w0 * Math.cosh(r0) / Math.cosh(RHO * s + r0)]
      }
    }
    const ms = Math.abs(S) * 1000 * RHO / Math.SQRT2 * 0.7
    return {
      ms: Number.isFinite(ms) ? ms : 0,
      at: (t: number): Camera => {
        const [cx, cy, w] = at(t)
        const k = span / w
        return { k, x: size.w / 2 - cx * k, y: size.h / 2 - cy * k }
      },
    }
  }

  // ---------- public moves ----------
  function zoomBy(factor: number, sx = size.w / 2, sy = size.h / 2) {
    const k = clampK(cam.k * factor)
    goTo(zoomAround(cam, k, sx, sy), { minMs: 260, maxMs: 420 })
  }
  function panBy(dx: number, dy: number) {
    goTo(clampCam({ k: cam.k, x: cam.x + dx, y: cam.y + dy }), { minMs: 220, maxMs: 320 })
  }
  const flyTo = (box: Box | null, margin = 18, inset?: { top: number, bottom: number }) => goTo(fit(box, margin, inset))
  /** Bring a world point into view (used when keyboard focus lands on a dot off-screen). */
  function reveal(wx: number, wy: number) {
    const sx = wx * cam.k + cam.x
    const sy = wy * cam.k + cam.y
    const m = 48
    if (sx > m && sx < size.w - m && sy > m && sy < size.h - m) return
    goTo(clampCam({ k: cam.k, x: size.w / 2 - wx * cam.k, y: size.h / 2 - wy * cam.k }), { minMs: 300, maxMs: 500 })
  }

  /**
   * Fly so a world point sits at the centre of the free area (above `insetBottom` stage px), at zoom
   * `z` (relative to the fit view; never zooms out unless asked to).
   */
  function centerOn(wx: number, wy: number, z?: number, insetBottom = 0) {
    const k = clampK(z === undefined ? cam.k : k0 * z)
    const free = insetBottom > 0 && size.h - insetBottom > size.h * 0.4 ? size.h - insetBottom : size.h
    goTo(clampCam({ k, x: size.w / 2 - wx * k, y: free / 2 - wy * k }))
  }
  /** The world rectangle the stage shows right now. */
  const viewRect = (): Box => ({ x0: -cam.x / cam.k, y0: -cam.y / cam.k, x1: (size.w - cam.x) / cam.k, y1: (size.h - cam.y) / cam.k })

  // ---------- input ----------
  type Pointer = { x: number, y: number, type: string }
  const pointers = new Map<number, Pointer>()
  let rect = { left: 0, top: 0 }
  let gesture:
    | { kind: 'pan', id: number, sx: number, sy: number, cam: Camera, dragging: boolean, samples: { t: number, x: number, y: number }[] }
    | { kind: 'pinch', d: number, mx: number, my: number, cam: Camera }
    | null = null
  let suppressClick = false
  let lastTap = { t: 0, x: 0, y: 0 }

  const local = (e: PointerEvent | WheelEvent | MouseEvent) => ({ x: e.clientX - rect.left, y: e.clientY - rect.top })
  const measure = () => {
    const r = o.stage.value!.getBoundingClientRect()
    rect = { left: r.left, top: r.top }
  }

  function onWheel(e: WheelEvent) {
    const pinch = e.ctrlKey || e.metaKey
    if (!pinch && !engaged.value) {
      o.onHint('wheel')
      return
    }
    e.preventDefault()
    measure()
    const p = local(e)
    let dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size.h : 1)
    dy = pinch ? Math.max(-40, Math.min(40, dy)) * 0.012 : Math.max(-200, Math.min(200, dy)) * 0.0024
    const base = anim?.kind === 'wheel' ? anim.k : cam.k
    const k = clampK(base * Math.exp(-dy))
    if (o.still()) {
      stop()
      Object.assign(cam, zoomAround(cam, k, p.x, p.y))
      write()
      return
    }
    if (anim?.kind === 'wheel') Object.assign(anim, { k, sx: p.x, sy: p.y })
    else start({ kind: 'wheel', k, sx: p.x, sy: p.y, last: performance.now() })
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if ((e.target as Element).closest?.('[data-map-ui]')) return
    engaged.value = true
    measure()
    // A touch may just be the page scrolling past, so it only stops a flight once it is a gesture.
    if (e.pointerType !== 'touch' || zoomed.value) stop()
    const p = local(e)
    pointers.set(e.pointerId, { ...p, type: e.pointerType })
    beginGesture()
  }

  function beginGesture() {
    const pts = [...pointers.entries()]
    if (pts.length >= 2) {
      const [[ida, a], [idb, b]] = pts as [typeof pts[number], typeof pts[number]]
      for (const id of [ida, idb]) capture(id)
      stop()
      suppressClick = true
      gesture = { kind: 'pinch', d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cam: { ...cam } }
    }
    else if (pts.length === 1) {
      const [id, p] = pts[0]!
      gesture = { kind: 'pan', id, sx: p.x, sy: p.y, cam: { ...cam }, dragging: false, samples: [{ t: performance.now(), x: cam.x, y: cam.y }] }
    }
    else gesture = null
  }

  function capture(id: number) {
    try {
      o.stage.value?.setPointerCapture(id)
    }
    catch {}
  }

  function onPointerMove(e: PointerEvent) {
    const p = pointers.get(e.pointerId)
    if (!p || !gesture) return
    Object.assign(p, local(e))
    if (gesture.kind === 'pinch') {
      const [a, b] = [...pointers.values()] as [Pointer, Pointer]
      const d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
      const mx = (a.x + b.x) / 2
      const my = (a.y + b.y) / 2
      const s = gesture.cam
      const k = clampK(s.k * d / gesture.d)
      const wx = (gesture.mx - s.x) / s.k
      const wy = (gesture.my - s.y) / s.k
      Object.assign(cam, clampCam({ k, x: mx - wx * k, y: my - wy * k }))
      setMoving(true)
      write()
      return
    }
    const dx = p.x - gesture.sx
    const dy = p.y - gesture.sy
    if (!gesture.dragging) {
      if (Math.hypot(dx, dy) < (TAP_SLOP[p.type] ?? 6)) return
      // One finger on an un-zoomed map belongs to the page (it scrolls); touch-action lets it.
      if (p.type === 'touch' && !zoomed.value) return
      gesture.dragging = true
      suppressClick = true
      capture(gesture.id)
      if (anim) {
        stop()
        Object.assign(gesture, { sx: p.x, sy: p.y, cam: { ...cam } })
      }
    }
    Object.assign(cam, clampCam({ k: gesture.cam.k, x: gesture.cam.x + p.x - gesture.sx, y: gesture.cam.y + p.y - gesture.sy }))
    const now = performance.now()
    gesture.samples.push({ t: now, x: cam.x, y: cam.y })
    while (gesture.samples.length > 2 && now - gesture.samples[0]!.t > 100) gesture.samples.shift()
    setMoving(true)
    write()
  }

  function onPointerUp(e: PointerEvent) {
    const p = pointers.get(e.pointerId)
    if (!p) return
    pointers.delete(e.pointerId)
    const g = gesture
    if (g?.kind === 'pan' && g.id === e.pointerId) {
      if (g.dragging) {
        const first = g.samples[0]!
        const now = performance.now()
        const dt = now - first.t
        const vx = dt > 0 ? (cam.x - first.x) / dt : 0
        const vy = dt > 0 ? (cam.y - first.y) / dt : 0
        if (!o.still() && dt < 160 && Math.hypot(vx, vy) > 0.1) start({ kind: 'glide', vx, vy, last: now })
        else setMoving(false)
      }
      else if (e.type === 'pointerup' && p.type !== 'mouse') {
        // Double tap: two taps within 300 ms and 30 px.
        const now = performance.now()
        if (now - lastTap.t < 300 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
          lastTap = { t: 0, x: 0, y: 0 }
          o.onDoubleTap(p.x, p.y)
        }
        else lastTap = { t: now, x: p.x, y: p.y }
      }
    }
    if (e.type === 'pointercancel' && p.type === 'touch' && pointers.size === 0 && !zoomed.value) o.onHint('touch')
    // A pinch that drops to one finger carries on as a pan from where it is.
    beginGesture()
    if (!pointers.size) {
      gesture = null
      if (!anim) setMoving(false)
    }
  }

  function onClickCapture(e: MouseEvent) {
    if (!suppressClick) return
    suppressClick = false
    e.stopPropagation()
    e.preventDefault()
  }
  function onPointerDownCapture() {
    suppressClick = false
  }

  function onDblClick(e: MouseEvent) {
    if ((e.target as Element).closest?.('[data-map-ui]')) return
    // Touch double taps are handled in onPointerUp; some browsers also send a dblclick for them.
    if ((e as PointerEvent).pointerType === 'touch' || lastPointerType === 'touch') return
    measure()
    const p = local(e)
    o.onDoubleTap(p.x, p.y)
  }
  let lastPointerType = 'mouse'
  const notePointer = (e: PointerEvent) => {
    lastPointerType = e.pointerType
  }

  function onKey(e: KeyboardEvent) {
    if (e.target !== o.stage.value || e.altKey || e.ctrlKey || e.metaKey) return
    const step = Math.min(size.w, size.h) * 0.2
    const keys: Record<string, () => void> = {
      '+': () => zoomBy(1.6),
      '=': () => zoomBy(1.6),
      '-': () => zoomBy(1 / 1.6),
      '_': () => zoomBy(1 / 1.6),
      'ArrowLeft': () => panBy(step, 0),
      'ArrowRight': () => panBy(-step, 0),
      'ArrowUp': () => panBy(0, step),
      'ArrowDown': () => panBy(0, -step),
    }
    const run = keys[e.key]
    if (!run) return
    e.preventDefault()
    run()
  }

  // iOS Safari: stop the page zooming under a two-finger gesture on the map.
  const blockGesture = (e: Event) => e.preventDefault()
  function onTouchMove(e: TouchEvent) {
    if (e.touches.length >= 2 && e.cancelable) e.preventDefault()
  }

  function onDocPointerDown(e: PointerEvent) {
    if (!o.stage.value?.contains(e.target as Node)) engaged.value = false
  }

  // ---------- size ----------
  let ro: ResizeObserver | undefined
  function resize(w: number, h: number) {
    if (w < 1 || h < 1) return
    const had = size.w > 0
    const z = cam.k / k0
    const cx = had ? (size.w / 2 - cam.x) / cam.k : (o.world.x0 + o.world.x1) / 2
    const cy = had ? (size.h / 2 - cam.y) / cam.k : (o.world.y0 + o.world.y1) / 2
    // A flight in progress (e.g. a deep link opening while the page settles) keeps its destination.
    const dest = anim?.kind === 'fly' && had
      ? { z: anim.end.k / k0, x: (size.w / 2 - anim.end.x) / anim.end.k, y: (size.h / 2 - anim.end.y) / anim.end.k }
      : null
    size.w = w
    size.h = h
    k0 = Math.min(w / (ww + 2 * o.pad), h / (wh + 2 * o.pad))
    const k = k0 * (had ? z : 1)
    stop()
    Object.assign(cam, clampCam({ k, x: w / 2 - cx * k, y: h / 2 - cy * k }))
    written = null
    write()
    if (dest) {
      const dk = clampK(k0 * dest.z)
      goTo(clampCam({ k: dk, x: w / 2 - dest.x * dk, y: h / 2 - dest.y * dk }))
    }
  }

  onMounted(() => {
    const el = o.stage.value!
    const r = el.getBoundingClientRect()
    resize(r.width, r.height)
    ro = new ResizeObserver(([entry]) => {
      const box = entry!.contentRect
      if (Math.abs(box.width - size.w) > 0.5 || Math.abs(box.height - size.h) > 0.5) resize(box.width, box.height)
    })
    ro.observe(el)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('pointerdown', onPointerDownCapture, { capture: true })
    el.addEventListener('pointerdown', notePointer, { capture: true })
    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('pointercancel', onPointerUp)
    el.addEventListener('click', onClickCapture, { capture: true })
    el.addEventListener('dblclick', onDblClick)
    el.addEventListener('keydown', onKey)
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('gesturestart', blockGesture)
    document.addEventListener('pointerdown', onDocPointerDown, { capture: true })
  })
  onBeforeUnmount(() => {
    stop()
    clearTimeout(settleTimer)
    ro?.disconnect()
    document.removeEventListener('pointerdown', onDocPointerDown, { capture: true })
  })

  return {
    cam, size, zoomed, atMin, atMax, labels, moving, engaged,
    zoom: () => cam.k / k0,
    zoomBy, panBy, flyTo, reveal, centerOn, viewRect,
    /** Screen px per world unit at the fit ("show all of Kerala") view. */
    baseK: () => k0,
    /** Screen position (stage px) of a world point. */
    toScreen: (wx: number, wy: number) => ({ x: wx * cam.k + cam.x, y: wy * cam.k + cam.y }),
  }
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}
