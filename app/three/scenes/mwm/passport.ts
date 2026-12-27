import * as THREE from 'three'
import { nextTask, type SceneFactory } from '../../core/stage'
import { mrzLines } from '~/modules/mwm/components/passport/mrz'
import { DEFAULT_SPRINT } from '~~/shared/mwm/schedule'
import { stampDate } from '~~/shared/mwm/stampDate'

/**
 * The maker passport as a real booklet on the shared stage. Units are metres, at true size
 * (ICAO TD3 booklet, 125 x 88 mm).
 *
 * Every leaf (front cover, paper leaves, back cover) is one strip hinged on the spine. Its cross
 * section is built from ANGLES along its arc length and integrated, so a leaf bends without ever
 * stretching (Paperlab's arc-length rule, any curve, not only a cylinder):
 *   - at rest it rises out of the gutter from its hinge to its place on the stack (that is the
 *     crease: real geometry, darkened by its own slope and a little occlusion);
 *   - turning, the angle at the spine blends from right to left while a curl leads the free edge
 *     on the lift and lets it trail on the fall; the grabbed corner runs ahead of the far one;
 *   - stiffness is the curl's size: paper rolls, the board cover barely flexes.
 * Stack heights are continuous in each leaf's progress, so the block shifts as a leaf leaves it.
 *
 * Seen at /lab/mwm-passport; its leaves also make the landing's booklet (passport-flip.ts). Tap the right half for the next page, the left
 * half for the previous.
 *
 * Tall (`mwm-passport-tall`, narrow screens): the same book turned a quarter, so it opens like a
 * notepad with the spine across the middle and pages flipping up. Every page and the cover carry a
 * landscape layout, drawn upright for that view. Tap the bottom half for the next page, the top for
 * the previous.
 */

const W = 0.088, H = 0.125, CORNER = 0.0035
const PAPER = 0.00013, BOARD = 0.0008
const PAGES = 14 // paper leaves (7 folded sheets)
const COLS = 40, ROWS = 12
const GUTTER = 0.009 // how far from the fold a leaf takes to settle onto its stack
const FAN = 0.45 // hinge height as a share of the stack height: the depth of the crease
const LOFT = 2.6 // paper stacks are not packed: away from the fold the leaves stand off each other
const PX_MM = 7 // texture resolution
// The board overhangs the block: the lofted pages lose no width, the board loses some climbing the spine.
const COVER_PAD = 0.0022
const GRAIN = 9 // leather normal gain

/** A stamp on a page, in millimetres from the top-left of its layout (landscape when tall). */
interface Mark { x: number, y: number, r: number, ink: string, top: string, mid: string, tilt: number, seed: number, done: boolean }
interface Sheet { marks: Mark[], redraw(): void }
interface Faces { front: THREE.Material, back: THREE.Material, edge: 'front' | 'back', shade: [boolean, boolean] }
export interface Leaf {
  w: number, h: number, t: number
  curl: number // radians of curl at full lead: paper rolls, board stays nearly flat
  lag: number // how far the far corner trails the grabbed one (progress units)
  dur: number
  p: number // 0 on the right stack, 1 on the left
  mesh: THREE.Mesh
  X: Float32Array, Y: Float32Array, F: Float32Array // cross-section nodes per row
  edge: [number, number][] // perimeter (u, v) for the cut edges
  key: string // inputs of the last shape, to skip leaves that did not move
}

const passport = (tall: boolean): SceneFactory => async (ctx) => {
  const scene = new THREE.Scene()
  const env = studio()
  scene.environment = env
  scene.environmentIntensity = 0.5
  // Ground bounce tinted by the yellow field.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c27a, 0.8))
  // Key from the upper left, low enough that the crease's two slopes read differently;
  // a weak fill from the right so a leaf's shaded side is never dead grey.
  const key = new THREE.DirectionalLight(0xfff3e0, 2.7)
  key.position.set(-0.45, 0.5, 0.3)
  const fill = new THREE.DirectionalLight(0xe8eeff, 0.7)
  fill.position.set(0.5, 0.25, 0.2)
  scene.add(key, fill)

  const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 4)
  const book = new THREE.Group()
  // Tall: the book's x (spine to fore edge) points down the screen, so turned pages go up.
  if (tall) book.rotation.y = -Math.PI / 2
  scene.add(book)

  const art = await paintAll(env, tall)
  const disposables: { dispose(): void }[] = [...art.all]

  // ── Leaves ──
  const leaves: Leaf[] = []
  const add = (w: number, h: number, t: number, curl: number, lag: number, dur: number, faces: Faces) => {
    const L = makeLeaf(w, h, t, curl, lag, dur, faces)
    book.add(L.mesh)
    disposables.push(L.mesh.geometry)
    leaves.push(L)
  }
  const CW = W + COVER_PAD, CH = H + COVER_PAD
  add(CW, CH, BOARD, 0.22, 0.03, 1.35, { front: art.coverFront, back: art.endFront, edge: 'front', shade: [false, true] })
  for (let i = 1; i <= PAGES; i++) {
    // Data page, then the weeks back to back, two to a spread: [W0 | W1], [W2 | W3], [W4 | blank].
    const front = i === 1 ? art.data : art.weeks[2 * i - 3] ?? art.blankFront[i % 2]!
    const back = art.weeks[2 * i - 2] ?? art.blankBack[i % 2]!
    add(W, H, PAPER, 1.5, 0.16, 0.95, { front, back, edge: 'back', shade: [true, true] })
  }
  add(CW, CH, BOARD, 0, 0, 1, { front: art.endBack, back: art.coverBack, edge: 'back', shade: [true, false] })

  // The cover's spine: the board between the two cover hinges.
  const spineGeo = new THREE.BoxGeometry(BOARD, 1, CH)
  const spine = new THREE.Mesh(spineGeo, art.coverFront)
  book.add(spine)
  disposables.push(spineGeo)

  // The saddle stitch along the centre fold: thread runs, seen only on the middle spread.
  const STITCH = 0.0052, GAP = 0.0011
  const runs = Math.floor((H - 0.006) / (STITCH + GAP))
  const threadGeo = new THREE.CapsuleGeometry(0.00024, STITCH, 3, 6).rotateX(Math.PI / 2).scale(1.25, 0.7, 1)
  const threadMat = new THREE.MeshStandardMaterial({ color: 0xB0161E, roughness: 0.75 })
  const thread = new THREE.InstancedMesh(threadGeo, threadMat, runs)
  const m4 = new THREE.Matrix4()
  for (let i = 0; i < runs; i++) {
    m4.makeTranslation(0, 0, -((runs - 1) / 2 - i) * (STITCH + GAP))
    thread.setMatrixAt(i, m4)
  }
  book.add(thread)
  disposables.push(threadGeo, threadMat)

  // Soft contact shadow, sized to the closed or open book.
  const shadowTex = softShadow()
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const shadow = new THREE.Mesh(shadowGeo, shadowMat)
  shadow.position.y = -0.0002
  book.add(shadow)
  disposables.push(shadowTex, shadowMat, shadowGeo)

  // ── The rubber stamp ──
  // A turned wooden handle and knob on a round block, rubber pad inked underneath. Origin = the
  // rubber's face, so the group's y is the stamp's height above the page.
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b6a3f, roughness: 0.42 })
  const rubber = new THREE.MeshStandardMaterial({ color: 0x26306B, roughness: 0.9 })
  const toolGeos = [
    new THREE.CylinderGeometry(0.0135, 0.0135, 0.0015, 32).translate(0, 0.00075, 0),
    new THREE.CylinderGeometry(0.015, 0.0155, 0.009, 32).translate(0, 0.006, 0),
    new THREE.CylinderGeometry(0.0045, 0.0065, 0.034, 20).translate(0, 0.0275, 0),
    new THREE.SphereGeometry(0.0095, 24, 16).scale(1, 0.85, 1).translate(0, 0.049, 0),
  ]
  const tool = new THREE.Group()
  const handle = new THREE.Group() // squashes on impact
  tool.add(new THREE.Mesh(toolGeos[0], rubber), handle)
  for (const geo of toolGeos.slice(1)) handle.add(new THREE.Mesh(geo, wood))
  tool.visible = false
  book.add(tool)
  const blob = document.createElement('canvas')
  blob.width = blob.height = 64
  const bg = blob.getContext('2d')!
  const grad = bg.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(0,0,0,1)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  bg.fillStyle = grad
  bg.fillRect(0, 0, 64, 64)
  const blobTex = new THREE.CanvasTexture(blob)
  const toolShadowMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0 })
  const toolShadow = new THREE.Mesh(shadowGeo, toolShadowMat)
  toolShadow.visible = false
  book.add(toolShadow)
  disposables.push(wood, rubber, toolShadowMat, blobTex, ...toolGeos)

  const HOVER = 0.03 // height the stamp travels at between marks
  const PRESS = 0.72 // seconds per mark: travel, drop, strike (at 50%), squash, lift
  const ENTRY = new THREE.Vector3(CW + 0.09, 0.05, 0.02) // out of frame, right
  interface Job { sheet: Sheet, mark: Mark, at: THREE.Vector3 }
  let press: { jobs: Job[], i: number, t: number, from: THREE.Vector3 } | null = null
  const v3 = new THREE.Vector3()

  /** Where a mark sits on its page right now, in book space (left page = a leaf's back, right = a front). */
  function markAt(L: Leaf, mark: Mark, side: 'left' | 'right') {
    const [mx, my] = tall ? [mark.y, H * 1000 - mark.x] : [mark.x, mark.y]
    const fx = mx / (L.w * 1000), v = (1 - my / (L.h * 1000)) * L.h
    const u = (side === 'right' ? fx : 1 - fx) * L.w
    const off = side === 'right' ? L.t / 2 : -L.t / 2
    const [x, y, f] = sample(L, u, v)
    return new THREE.Vector3(x - off * Math.sin(f), y + off * Math.cos(f), L.h / 2 - v)
  }
  /** Ink every unstamped mark on the open spread, left page first. */
  function stampSpread() {
    const jobs: Job[] = []
    const left = leaves[spread - 1], right = leaves[spread]
    for (const [L, side] of [[left, 'left'], [right, 'right']] as const) {
      if (!L) continue
      const sheet = art.sheets.get((L.mesh.material as THREE.Material[])[side === 'left' ? 1 : 0]!)
      for (const mark of sheet?.marks ?? []) if (!mark.done) jobs.push({ sheet: sheet!, mark, at: markAt(L, mark, side) })
    }
    if (jobs.length) press = { jobs, i: 0, t: 0, from: ENTRY.clone() }
  }
  const easeIO = (x: number) => x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
  function stepPress(dt: number) {
    if (!press) return
    press.t += dt / PRESS
    const job = press.jobs[press.i]
    tool.visible = toolShadow.visible = true
    if (!job) {
      // Leave the page the way it came.
      const k = easeIO(Math.min(1, press.t / 0.5))
      tool.position.lerpVectors(press.from, ENTRY, k)
      if (press.t >= 0.5) { press = null; tool.visible = toolShadow.visible = false; return }
    }
    else {
      const hover = v3.copy(job.at).setY(job.at.y + HOVER)
      const t = press.t
      let lift = HOVER, squash = 1
      if (t < 0.4) tool.position.lerpVectors(press.from, hover, easeIO(t / 0.4))
      else {
        tool.position.copy(job.at)
        if (t < 0.5) lift = HOVER * (1 - ((t - 0.4) / 0.1) ** 2)
        else if (t < 0.6) { lift = 0; squash = 1 - 0.07 * Math.sin(Math.PI * (t - 0.5) / 0.1) }
        else lift = HOVER * (1 - (1 - Math.min(1, (t - 0.6) / 0.25)) ** 2)
        tool.position.y = job.at.y + lift
        if (t >= 0.5 && !job.mark.done) { job.mark.done = true; job.sheet.redraw() }
      }
      handle.scale.y = squash
      rubber.color.set(job.mark.ink)
      tool.scale.setScalar(THREE.MathUtils.clamp(job.mark.r / 12, 0.8, 1.1))
      tool.rotation.y = -job.mark.tilt
      if (t >= 1) { press.from = hover.clone(); press.t = 0; press.i++ }
    }
    // Its shadow tightens and darkens as it comes down.
    const h = Math.max(0, tool.position.y - (job?.at.y ?? 0))
    toolShadow.position.set(tool.position.x + h * 0.4, (job?.at.y ?? 0) + 0.0004, tool.position.z - h * 0.25)
    toolShadow.scale.set(0.038 + h * 0.5, 1, 0.038 + h * 0.5)
    toolShadowMat.opacity = 0.42 * (1 - Math.min(1, h / 0.07))
  }

  // ── Turning ──
  let spread = 0 // leaves on the left
  let turn: { leaf: number, from: number, to: number, t: number } | null = null
  let dirty = true
  const queue: number[] = []
  let auto = !ctx.posterMode
  let autoClock = 0
  // Plays ONCE when first seen: open on the data page, then three turns, each spread's week pages
  // stamped as it settles, then rests on Week 4 and stops drawing. 'replay' runs it again.
  const SCRIPT = [0.6, 1.1, 0.9, 0.9]
  const LAST = SCRIPT.length // the spread the script ends on
  let scriptAt = 0
  let seen = 0, inView = false

  if (ctx.posterMode) {
    // Match frame 0 (closed cover) so the live 3D hand-off is invisible; reduced-motion /
    // Save-Data / no-WebGL visitors see the poster instead.
    setSpread(0)
  }
  function replay() {
    for (const sheet of art.sheets.values()) {
      if (sheet.marks.some(m => m.done)) { sheet.marks.forEach(m => { m.done = false }); sheet.redraw() }
    }
    queue.length = 0
    turn = null
    press = null
    tool.visible = toolShadow.visible = false
    setSpread(0)
    auto = true
    scriptAt = 0
    autoClock = 0
  }
  function setSpread(k: number) {
    spread = k
    leaves.forEach((l, i) => { l.p = i < k ? 1 : 0 })
    dirty = true
  }
  function go(dir: number) {
    if (!dir) return
    const k = spread + queue.reduce((a, d) => a + d, 0) + dir
    // The sample stops at Week 4: taps and keys never page past the script's last spread.
    if (k < 0 || k > LAST) return
    queue.push(dir)
  }
  function startNext() {
    if (turn || press || !queue.length) return
    const dir = queue.shift()!
    const k = spread + dir
    if (k < 0 || k > LAST) return
    const leaf = dir > 0 ? spread : spread - 1
    turn = { leaf, from: dir > 0 ? 0 : 1, to: dir > 0 ? 1 : 0, t: 0 }
    spread = k
  }

  // ── Shape ──
  function shape() {
    const n = leaves.length
    // A shut book is pressed flat under its cover; the pages only stand off each other once it opens.
    const loftR = 1 + (LOFT - 1) * smooth(leaves[0]!.p)
    for (let i = 0; i < n; i++) {
      const L = leaves[i]!
      // Stack heights at the hinge (packed) and out on the page (lofted).
      let kR = L.t / 2, kL = L.t / 2, hR = L.t / 2, hL = L.t / 2
      for (let j = i + 1; j < n; j++) { const q = leaves[j]!.t * (1 - leaves[j]!.p); kR += q; hR += q * (leaves[j]!.t === PAPER ? loftR : 1) }
      for (let j = 0; j < i; j++) { const q = leaves[j]!.t * leaves[j]!.p; kL += q; hL += q * (leaves[j]!.t === PAPER ? LOFT : 1) }
      // Only what shapes this leaf: a resting leaf ignores the other side's stack.
      const key = L.p <= 0 ? `R${hR},${kR}` : L.p >= 1 ? `L${hL},${kL}` : `${L.p},${hR},${kR},${hL},${kL}`
      if (key === L.key) continue
      L.key = key
      bendLeaf(L, kR, kL, hR, hL)
    }
    // Spine board between the cover hinges; thread on the innermost fold.
    const front = leaves[0]!, back = leaves[n - 1]!
    const top = front.Y[0]!, bottom = back.Y[0]!
    spine.scale.y = Math.max(1e-5, top - bottom + BOARD)
    spine.position.set(-BOARD / 2, (top + bottom) / 2, 0)
    const mid = PAGES / 2
    thread.position.y = Math.max(leaves[mid]!.Y[0]!, leaves[mid + 1]!.Y[0]!) + PAPER / 2 + 0.00012
    thread.visible = spread === mid + 1 && !turn
    // Centre the closed book; the open spread on the spine.
    const open = smooth(front.p)
    book.position[tall ? 'z' : 'x'] = -CW / 2 * (1 - open)
    // The texture's book rectangle is 1/SHADOW_PAD of the plane: match it to the book, nudged away from the key light.
    shadow.scale.set(CW * (1 + open) * SHADOW_PAD, 1, CH * SHADOW_PAD)
    shadow.position.set(CW / 2 * (1 - open) + 0.0012, -0.0002, 0.0018)
  }

  // ── Loop ──
  return {
    scene, camera,
    step(dt) {
      // Hold the first page until the book is well in view, so nobody arrives mid-way through.
      if (auto && spread === 0 && !turn && (seen += dt) >= 0.1) {
        seen = 0
        inView = !ctx.element || visibleShare(ctx.element) > 0.75
      }
      if (auto && inView && !turn && !press && !queue.length) {
        autoClock += dt
        if (autoClock >= SCRIPT[scriptAt]!) {
          autoClock = 0
          scriptAt++
          go(+1)
          if (scriptAt >= SCRIPT.length) auto = false
        }
      }
      startNext()
      if (turn) {
        const L = leaves[turn.leaf]!
        turn.t = Math.min(1, turn.t + dt / L.dur)
        L.p = turn.from + (turn.to - turn.from) * turn.t
        dirty = true
        if (turn.t >= 1) {
          turn = null
          if (!queue.length) { shape(); dirty = true; stampSpread() }
        }
      }
      stepPress(dt)
    },
    frame() {
      if (!dirty) return
      shape()
      dirty = false
    },
    // Nothing scripted, turning or stamping: the stage may stop drawing until something changes.
    idle: () => !auto && !turn && !press && !queue.length && !dirty,
    resize(w, h) {
      camera.aspect = w / h
      // Nearly straight on, as the book is shown on a page; a little tilt keeps the depth readable.
      const tilt = 1.43 // radians from the table (82 deg)
      const half = THREE.MathUtils.degToRad(camera.fov / 2)
      // Half the open book's size on screen, with a margin: wide side by side, tall one above the other.
      const [hw, hh] = tall ? [0.073, 0.1] : [0.1, 0.073]
      const dist = Math.max(hw / (Math.tan(half) * camera.aspect), hh / Math.tan(half))
      camera.position.set(0, Math.sin(tilt) * dist, Math.cos(tilt) * dist)
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
    },
    pointer(p) {
      if (p.kind !== 'tap') return
      auto = false
      go(tall ? (p.ndc.y < 0 ? +1 : -1) : (p.ndc.x > 0 ? +1 : -1))
    },
    action(name) {
      if (name === 'replay') { replay(); return 'Replaying the passport' }
      if (name !== 'next' && name !== 'prev') return null
      auto = false
      go(name === 'next' ? +1 : -1)
      // Say where the book will land (queued turns included).
      const k = spread + queue.reduce((a, d) => a + d, 0)
      return k <= 0 ? 'Closed: the cover' : k === 1 ? 'Opened: Makey’s data page' : k >= 4 ? 'Week 4' : `Weeks ${2 * k - 4} and ${2 * k - 3}`
    },
    dispose() {
      disposables.forEach(d => d.dispose())
      scene.environment?.dispose()
      scene.clear()
    },
  }
}
export default passport(false)
export const tall = passport(true)

/**
 * Makey's passport photo: the site's own Makey render (the `mwm-buddy` poster, head and chest, cropped to 35:45
 * as public/img/passport/makey-photo.webp).
 */
export function makeyPortrait(photo: HTMLImageElement) {
  // Printed straight on the paper (no photo-booth ground); the crop's bottom edge fades out, so the
  // cut through his legs never reads as a hard line.
  const c = document.createElement('canvas')
  c.width = photo.naturalWidth
  c.height = photo.naturalHeight
  const g = c.getContext('2d')!
  g.drawImage(photo, 0, 0)
  const fade = g.createLinearGradient(0, c.height * 0.72, 0, c.height)
  fade.addColorStop(0, '#000')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = fade
  g.fillRect(0, 0, c.width, c.height)
  return c
}

/** Share of the slot's area inside the viewport. */
function visibleShare(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0))
  const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0))
  return r.width * r.height ? (w * h) / (r.width * r.height) : 0
}

// ── Geometry ──────────────────────────────────────────────────────────────

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => x * x * (3 - 2 * x)

// ── Leaf maths (shared with passport-flip.ts) ──

const g = (s: number) => s < GUTTER ? (1 - s / GUTTER) ** 2 : 0
function rise(target: number) {
  // Solve the gutter angle a so the leaf climbs exactly `target` before it lies flat.
  let lo = -1.5, hi = 1.5
  for (let it = 0; it < 22; it++) {
    const a = (lo + hi) / 2
    let y = 0
    for (let k = 0; k < 16; k++) y += Math.sin(a * g((k + 0.5) / 16 * GUTTER)) * GUTTER / 16
    if (y < target) lo = a
    else hi = a
  }
  return (lo + hi) / 2
}

export function makeLeaf(w: number, h: number, t: number, curl: number, lag: number, dur: number, faces: Faces): Leaf {
  const n = (ROWS + 1) * (COLS + 1)
  const mesh = new THREE.Mesh(leafGeometry(w, h, faces.shade, faces.edge), [faces.front, faces.back])
  return { w, h, t, curl, lag, dur, p: 0, mesh, X: new Float32Array(n), Y: new Float32Array(n), F: new Float32Array(n), edge: perimeter(w, h), key: '' }
}

/** Bend a leaf for its progress: kR/kL are the packed stack heights at the hinge, hR/hL the lofted ones out on the page. */
export function bendLeaf(L: Leaf, kR: number, kL: number, hR: number, hL: number) {
  const ds = L.w / COLS
  for (let r = 0; r <= ROWS; r++) {
    // The grabbed corner (bottom, outer) leads the far one.
    const lag = L.lag * (r / ROWS)
    const pv = L.p <= 0 || L.p >= 1 ? L.p : clamp01((L.p - lag) / (1 - L.lag))
    const w = smooth(pv)
    const hinge = FAN * (kR + (kL - kR) * w)
    const aR = rise(hR - FAN * kR), aL = rise(hL - FAN * kL)
    // Lead on the lift, trail on the fall.
    const k = L.curl * Math.sin(Math.PI * L.p) * (1 - 1.9 * L.p)
    let x = 0, y = hinge
    const o = r * (COLS + 1)
    for (let c = 0; c <= COLS; c++) {
      const s = c * ds
      L.X[o + c] = x
      L.Y[o + c] = y
      L.F[o + c] = phi(s, aR, aL, w, k, L.w)
      const m = phi(s + ds / 2, aR, aL, w, k, L.w)
      x += Math.cos(m) * ds
      y += Math.sin(m) * ds
    }
  }
  writeLeaf(L)
}

function phi(s: number, aR: number, aL: number, w: number, k: number, lw: number) {
  const lo = aR * g(s), hi = Math.PI - aL * g(s)
  return Math.min(hi, Math.max(lo, lo + (hi - lo) * w + k * s / lw))
}

function sample(L: Leaf, u: number, v: number) {
  const cf = Math.min(COLS - 1e-6, Math.max(0, u / L.w * COLS)), rf = Math.min(ROWS - 1e-6, Math.max(0, v / L.h * ROWS))
  const c = Math.floor(cf), r = Math.floor(rf), fc = cf - c, fr = rf - r
  const i00 = r * (COLS + 1) + c, i01 = i00 + 1, i10 = i00 + COLS + 1, i11 = i10 + 1
  const bl = (A: Float32Array) => (A[i00]! * (1 - fc) + A[i01]! * fc) * (1 - fr) + (A[i10]! * (1 - fc) + A[i11]! * fc) * fr
  return [bl(L.X), bl(L.Y), bl(L.F)] as const
}

function writeLeaf(L: Leaf) {
  const geo = L.mesh.geometry
  const pos = geo.attributes.position as THREE.BufferAttribute
  let i = 0
  const put = (u: number, v: number, off: number) => {
    const [x, y, f] = sample(L, u, v)
    pos.setXYZ(i++, x - off * Math.sin(f), y + off * Math.cos(f), L.h / 2 - v)
  }
  for (const off of [L.t / 2, -L.t / 2]) {
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) put(c / COLS * L.w, r / ROWS * L.h, off)
  }
  for (const [u, v] of L.edge) { put(u, v, L.t / 2); put(u, v, -L.t / 2) }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
}

/** The cut edges: tail, rounded fore corners, fore edge, head. The spine side is the fold. */
function perimeter(w: number, h: number): [number, number][] {
  const pts: [number, number][] = []
  for (let k = 0; k <= 12; k++) pts.push([k / 12 * (w - CORNER), 0])
  for (let k = 1; k <= 6; k++) { const a = -Math.PI / 2 + k / 6 * Math.PI / 2; pts.push([w - CORNER + Math.cos(a) * CORNER, CORNER + Math.sin(a) * CORNER]) }
  for (let k = 1; k <= 12; k++) pts.push([w, CORNER + k / 12 * (h - 2 * CORNER)])
  for (let k = 1; k <= 6; k++) { const a = k / 6 * Math.PI / 2; pts.push([w - CORNER + Math.cos(a) * CORNER, h - CORNER + Math.sin(a) * CORNER]) }
  for (let k = 1; k <= 12; k++) pts.push([(1 - k / 12) * (w - CORNER), h])
  return pts
}

/**
 * Front grid (material 0), back grid (material 1), edge ribbon. The ribbon's triangles are indexed
 * right after the face that shares its material, so a leaf is two draw calls, not three.
 */
function leafGeometry(w: number, h: number, shade: [boolean, boolean], edgeOn: 'front' | 'back') {
  const n = (ROWS + 1) * (COLS + 1)
  const edgeN = perimeter(w, h).length
  const count = n * 2 + edgeN * 2
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
  const uv = new Float32Array(count * 2)
  const col = new Float32Array(count * 3).fill(1)
  const faces: number[][] = [[], []]
  for (let side = 0; side < 2; side++) {
    const index = faces[side]!
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLS; c++) {
        const i = side * n + r * (COLS + 1) + c
        const u = c / COLS
        uv[i * 2] = side === 0 ? u : 1 - u
        uv[i * 2 + 1] = r / ROWS
        // The crease: paper near the fold sees less of the room.
        if (shade[side]) {
          const s = u * w
          const ao = 0.72 + 0.28 * smooth(clamp01(s / (GUTTER * 1.6)))
          col.fill(ao, i * 3, i * 3 + 3)
        }
      }
    }
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const a = side * n + r * (COLS + 1) + c, b = a + 1, d = a + COLS + 1, e = d + 1
        if (side === 0) index.push(a, b, d, b, e, d)
        else index.push(a, d, b, b, d, e)
      }
    }
  }
  const e0 = n * 2
  const ribbon = faces[edgeOn === 'front' ? 0 : 1]!
  for (let k = 0; k < edgeN; k++) {
    const i = e0 + k * 2
    uv.set([0.92, 0.6, 0.92, 0.6], i * 2) // plain paper, clear of print
    col.fill(0.86, i * 3, i * 3 + 6)
    if (k < edgeN - 1) ribbon.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const [a, b] = faces as [number[], number[]]
  geo.setIndex([...a, ...b])
  geo.addGroup(0, a.length, 0)
  geo.addGroup(a.length, b.length, 1)
  return geo
}

// ── Light and shadow ─────────────────────────────────────────────────────

/** A studio for the foil to reflect: soft grey room, two softboxes overhead, a warm floor. */
export function studio() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  const sky = g.createLinearGradient(0, 0, 0, 256)
  sky.addColorStop(0, '#8d8a84')
  sky.addColorStop(0.5, '#5d5a55')
  sky.addColorStop(1, '#2e2b27')
  g.fillStyle = sky
  g.fillRect(0, 0, 512, 256)
  g.filter = 'blur(6px)'
  g.fillStyle = '#ffffff'
  g.fillRect(120, 20, 150, 70)
  g.fillRect(320, 30, 90, 80)
  g.fillRect(20, 50, 60, 40)
  g.fillStyle = '#fff4dc'
  g.fillRect(0, 100, 512, 10)
  const t = new THREE.CanvasTexture(c)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/**
 * The book's shadow on the page's own field. The canvas is transparent and the field is HTML behind it,
 * so a black shadow composites as grey mud on yellow: it is a dark warm ochre instead, in two layers
 * (a wide soft fall-off and a tight contact line), and stays close to the book.
 */
const SHADOW_PAD = 1.5 // room for the soft layer to fade to nothing inside the plane (a clipped blur reads as a box)
function softShadow() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const b = 256 / SHADOW_PAD, o = (256 - b) / 2
  g.fillStyle = '#4a3300'
  g.filter = 'blur(11px)'
  g.globalAlpha = 0.24
  g.fillRect(o, o + 4, b, b)
  g.filter = 'blur(2.5px)'
  g.globalAlpha = 0.5
  g.fillRect(o + 1, o + 1, b - 2, b - 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ── Artwork ──────────────────────────────────────────────────────────────

const PW = Math.round(88 * PX_MM), PH = Math.round(125 * PX_MM)
const INK = '#26306B', RED = '#B0161E', GREEN = '#1D6644'
const DISPLAY = "'Dela Gothic One', 'Arial Black', sans-serif"
const TEXT = 'Inter, system-ui, sans-serif'
const MONO = "'OCR B', Menlo, Consolas, monospace"
const GEAR = 'M28.2 5.77L29.45 1.61L34.55 1.61L35.8 5.77L41.82 7.39L44.99 4.4L49.41 6.95L48.41 11.19L52.81 15.59L57.05 14.59L59.6 19.01L56.61 22.18L58.23 28.2L62.39 29.45L62.39 34.55L58.23 35.8L56.61 41.82L59.6 44.99L57.05 49.41L52.81 48.41L48.41 52.81L49.41 57.05L44.99 59.6L41.82 56.61L35.8 58.23L34.55 62.39L29.45 62.39L28.2 58.23L22.18 56.61L19.01 59.6L14.59 57.05L15.59 52.81L11.19 48.41L6.95 49.41L4.4 44.99L7.39 41.82L5.77 35.8L1.61 34.55L1.61 29.45L5.77 28.2L7.39 22.18L4.4 19.01L6.95 14.59L11.19 15.59L15.59 11.19L14.59 6.95L19.01 4.4L22.18 7.39Z'
  + 'M32 9a23 23 0 1 1 0 46a23 23 0 1 1 0-46Z'
const M = 'M21.5 42V22h5l5.5 8.6L37.5 22h5v20h-4.6V30.2L32 39l-5.9-8.8V42Z'

type Ctx = CanvasRenderingContext2D
const mm = (v: number) => v * PX_MM

function canvas(w = PW, h = PH) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const
}

/** Rounded fore corners: spine on the left (front) or the right (back). */
function clipLeaf(g: Ctx, spine: 'left' | 'right') {
  const r = mm(CORNER * 1000)
  g.globalCompositeOperation = 'destination-in'
  g.beginPath()
  g.roundRect(0, 0, PW, PH, spine === 'left' ? [0, r, r, 0] : [r, 0, 0, r])
  g.fill()
  g.globalCompositeOperation = 'source-over'
}

function texture(c: HTMLCanvasElement, color = true) {
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export async function image(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

async function paintAll(env: THREE.Texture, tall: boolean) {
  if (document.fonts) {
    await Promise.all([`400 40px ${DISPLAY}`, `400 40px ${TEXT}`, `700 40px ${TEXT}`, '600 40px "Noto Sans Malayalam"']
      .map(f => document.fonts.load(f, 'MAKEY passport മേക്കർ').catch(() => [])))
  }
  const [guilloche, leather, photo] = await Promise.all([image('/img/passport/guilloche.svg'), image('/img/passport/leather-normal.jpg'), image('/img/passport/makey-photo.webp')])
  const all: { dispose(): void }[] = []
  const sheets = new Map<THREE.Material, Sheet>()
  // Tall pages are laid out landscape (LW x LH) and turned a quarter onto the portrait canvas, so
  // they read upright once the book is turned. Their hinge is at the top (front) or bottom (back).
  const LW = tall ? PH : PW, LH = tall ? PW : PH
  const upright = (g: Ctx) => { if (tall) { g.translate(0, PH); g.rotate(-Math.PI / 2) } }
  // Pages hinged at the top keep their first line out of the crease.
  const drop = (spine: 'left' | 'right') => tall && spine === 'left' ? 3 : 0
  const paper = (c: HTMLCanvasElement, roughness = 0.88) => {
    const map = texture(c)
    const m = new THREE.MeshStandardMaterial({ map, roughness, alphaTest: 0.5, vertexColors: true })
    all.push(map, m)
    return m
  }

  // Paper ground: warm stock, guilloché printed in a pale tint, a few fibres.
  const ground = (g: Ctx, tint: string, seed: number) => {
    g.fillStyle = '#FAF1DA' // warm cream: sits with the yellow field
    g.fillRect(0, 0, PW, PH)
    g.globalAlpha = 0.22
    g.drawImage(guilloche, 0, 0, PW, PH)
    g.globalCompositeOperation = 'source-atop'
    g.globalAlpha = 0.18
    g.fillStyle = tint
    g.fillRect(0, 0, PW, PH)
    g.globalCompositeOperation = 'source-over'
    g.globalAlpha = 1
    let s = seed
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    g.strokeStyle = 'rgba(60,50,30,0.06)'
    for (let k = 0; k < 160; k++) {
      const x = rnd() * PW, y = rnd() * PH, a = rnd() * 6.28
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9)
      g.stroke()
    }
  }
  const text = (g: Ctx, t: string, x: number, y: number, size: number, opts: { font?: string, weight?: number, color?: string, align?: CanvasTextAlign, track?: number } = {}) => {
    g.font = `${opts.weight ?? 600} ${mm(size)}px ${opts.font ?? TEXT}`
    g.fillStyle = opts.color ?? INK
    g.textAlign = opts.align ?? 'left'
    g.letterSpacing = `${(opts.track ?? 0) * mm(size)}px`
    g.fillText(t, x, y)
    g.letterSpacing = '0px'
  }
  const folio = (g: Ctx, n: number, spine: 'left' | 'right') => tall
    ? text(g, String(n), LW - mm(7), spine === 'left' ? LH - mm(5) : mm(9), 2.6, { align: 'right', weight: 700 })
    : text(g, String(n), spine === 'left' ? PW - mm(7) : mm(7), PH - mm(5), 2.6, { align: spine === 'left' ? 'right' : 'left', weight: 700 })
  const header = (g: Ctx, title: string, spine: 'left' | 'right') => {
    const x0 = tall ? mm(8) : spine === 'left' ? mm(9) : mm(6), y0 = mm(11 + drop(spine))
    text(g, title, x0, y0, 3.4, { font: DISPLAY, weight: 400, track: 0.08 })
    text(g, 'MAKE WITH MAKEY · MAKER FAIRE KOCHI', x0, y0 + mm(4.5), 1.9, { weight: 700, track: 0.12, color: '#5A628F' })
  }

  // A rubber stamp: ring of text, centre date, uneven ink.
  const stamp = (g: Ctx, cx: number, cy: number, r: number, ink: string, top: string, mid: string, tilt: number, seed: number) => {
    const [sc, s] = canvas(Math.ceil(r * 2.4), Math.ceil(r * 2.4))
    const c = sc.width / 2
    s.strokeStyle = s.fillStyle = ink
    s.lineWidth = r * 0.06
    s.beginPath(); s.arc(c, c, r, 0, 7); s.stroke()
    s.lineWidth = r * 0.025
    s.beginPath(); s.arc(c, c, r * 0.72, 0, 7); s.stroke()
    s.font = `800 ${r * 0.19}px ${TEXT}`
    s.textAlign = 'center'
    const chars = [...top]
    chars.forEach((ch, k) => {
      const a = -Math.PI / 2 + (k - (chars.length - 1) / 2) * 0.24
      s.save(); s.translate(c + Math.cos(a) * r * 0.82, c + Math.sin(a) * r * 0.82); s.rotate(a + Math.PI / 2); s.fillText(ch, 0, r * 0.06); s.restore()
    })
    s.font = `900 ${r * 0.34}px ${TEXT}`
    s.fillText(mid, c, c + r * 0.12)
    // Uneven pressure: knock out specks, fade one side.
    let q = seed
    const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647)
    s.globalCompositeOperation = 'destination-out'
    for (let k = 0; k < 900; k++) { s.globalAlpha = rnd() * 0.8; s.fillRect(rnd() * sc.width, rnd() * sc.height, 1 + rnd() * 2, 1 + rnd() * 2) }
    const fade = s.createLinearGradient(0, 0, sc.width, sc.height)
    fade.addColorStop(0, 'rgba(0,0,0,0.45)')
    fade.addColorStop(0.6, 'rgba(0,0,0,0)')
    s.globalAlpha = 1
    s.fillStyle = fade
    s.fillRect(0, 0, sc.width, sc.height)
    g.save()
    g.translate(cx, cy)
    g.rotate(tilt)
    g.globalAlpha = 0.86
    g.globalCompositeOperation = 'multiply'
    g.drawImage(sc, -c, -c)
    g.restore()
  }

  // A page redraws itself when a stamp lands, so the ink appears at the moment of impact.
  const page = (spine: 'left' | 'right', tint: string, seed: number, draw: (g: Ctx) => void, marks: Omit<Mark, 'done'>[] = []) => {
    const [c, g] = canvas()
    const m = paper(c)
    const list: Mark[] = marks.map(k => ({ ...k, done: false }))
    const redraw = () => {
      g.clearRect(0, 0, PW, PH)
      ground(g, tint, seed)
      g.save()
      upright(g)
      draw(g)
      for (const k of list) if (k.done) stamp(g, mm(k.x), mm(k.y), mm(k.r), k.ink, k.top, k.mid, k.tilt, k.seed)
      g.restore()
      clipLeaf(g, spine)
      m.map!.needsUpdate = true
    }
    redraw()
    sheets.set(m, { marks: list, redraw })
    return m
  }

  // The sample passport is Makey's own: his portrait, his details, his signature.
  const portrait = makeyPortrait(photo)
  const rows: [string, string][] = [['Type / Code', 'P · MWM'], ['Surname', 'MAKEY'], ['Given names', 'THE ROBOT'], ['Passport no.', 'MWM-27-00001'], ['Designation', 'MASCOT · MAKER'], ['Home district', 'ERNAKULAM'], ['Date of issue', '01 DEC 2026']]
  const field = (g: Ctx, [k, v]: [string, string], x: number, y: number) => {
    text(g, k, mm(x), mm(y), 1.8, { color: '#5A628F', weight: 600 })
    text(g, v, mm(x), mm(y + 3), 2.7, { weight: 700 })
  }
  const signature = (g: Ctx, x: number, y: number, w: number) => {
    text(g, 'Makey', mm(x + 3), mm(y), 6, { font: 'cursive', weight: 400 })
    g.strokeStyle = 'rgba(38,48,107,0.5)'
    g.lineWidth = mm(0.2)
    g.beginPath(); g.moveTo(mm(x), mm(y + 2)); g.lineTo(mm(x + w), mm(y + 2)); g.stroke()
    text(g, 'Holder’s signature', mm(x), mm(y + 5.5), 1.7, { color: '#5A628F', weight: 600 })
  }
  // MRZ: printed on the paper, not on a white box, stretched to the page's width.
  const mrz = (g: Ctx, y: number, size: number, step: number) => {
    const lines = mrzLines({ name: 'Makey', passportNumber: 'MWM-27-00001', handle: 'makey', issued: '2026-12-01', expires: '2027-02-06' })
    g.font = `500 ${mm(size)}px ${MONO}`
    g.fillStyle = '#1f2230'
    g.textAlign = 'left'
    const fitW = LW - mm(14)
    for (const [k, line] of lines.entries()) {
      g.save(); g.translate(mm(7), mm(y + k * step)); g.scale(fitW / g.measureText(line).width, 1); g.fillText(line, 0, 0); g.restore()
    }
  }
  const data = page('left', '#B9D6E6', 11, (g) => {
    header(g, 'PASSPORT', 'left')
    const y0 = drop('left')
    text(g, 'പാസ്‌പോർട്ട്', mm(tall ? 8 : 9), mm(21 + y0), 2.4, { font: '"Noto Sans Malayalam"', color: '#5A628F' })
    if (tall) {
      // Photo left; the fields in two columns; signature under the second; ghost image under the first.
      g.drawImage(portrait, mm(8), mm(27), mm(28), mm(36))
      rows.forEach((r, i) => field(g, r, i < 4 ? 42 : 84, 28 + (i % 4) * 6.5))
      signature(g, 84, 54, 34)
      g.globalAlpha = 0.2
      g.drawImage(portrait, mm(66), mm(55), mm(10), mm(13))
      g.globalAlpha = 1
      mrz(g, 75, 3.6, 5.6)
      return
    }
    g.drawImage(portrait, mm(9), mm(27), mm(30), mm(38.6))
    rows.forEach((r, i) => field(g, r, 43, 29.5 + i * 6))
    // Signature, then the photo's ghost image at the right, as real data pages carry.
    signature(g, 9, 82, 43)
    g.globalAlpha = 0.2
    g.drawImage(portrait, mm(62), mm(73), mm(14), mm(18))
    g.globalAlpha = 1
    mrz(g, 112, 3.05, 5.4)
  })
  // One page per week (0-4), each with an empty slot the week's stamp lands in. Week 0 is the
  // Hello Maker warm-up: it stamps the passport but earns no swag (shared/mwm/rewards.ts).
  const WEEK_INK = ['#8A4B12', RED, GREEN, '#57288A', '#145B78']
  // The stamp slot: under the title (portrait), or beside it (landscape).
  const [sx, sy] = tall ? [84, 47] : [46, 66]
  const weeks = DEFAULT_SPRINT.weeks.map((w, i) => {
    const spine = i % 2 ? 'left' : 'right'
    return page(spine, ['#EAD9BF', '#E8C9C3', '#D6E3C8', '#D9D0E8', '#C9DCE6'][i]!, 23 + i * 7, (g) => {
      header(g, 'VISAS', spine)
      const x0 = tall ? 8 : 9, y0 = drop(spine)
      text(g, `WEEK ${w.id}`, mm(x0), mm(27 + y0), 3, { weight: 800, track: 0.08 })
      text(g, w.opens ? w.short.toUpperCase() : 'GET IT STAMPED', mm(x0), mm(31.5 + y0), 2.1, { weight: 700, track: 0.1, color: '#5A628F' })
      // The slot: a dotted ring where the officer's stamp goes.
      g.setLineDash([mm(0.6), mm(1)])
      g.strokeStyle = 'rgba(38,48,107,0.35)'
      g.lineWidth = mm(0.25)
      g.beginPath(); g.arc(mm(sx), mm(sy), mm(17), 0, 7); g.stroke()
      g.setLineDash([])
      folio(g, 2 + i, spine)
    }, [{ x: sx, y: sy, r: 14, ink: WEEK_INK[w.id]!, top: w.id === 0 ? 'WEEK 0 · WARM-UP' : `WEEK ${w.id} · ACCEPTED`, mid: w.opens ? stampDate(w.opens).slice(0, 6) : `W${w.id}`, tilt: [0.08, -0.12, 0.18, -0.06, 0.12][i]!, seed: 7 + i * 12 }])
  })
  await nextTask()
  const blankFront = [0, 1].map(k => page('left', '#C9D3EA', 50 + k, (g) => { header(g, 'VISAS', 'left') }))
  const blankBack = [0, 1].map(k => page('right', '#C9D3EA', 60 + k, (g) => { header(g, 'VISAS', 'right') }))

  // Endpapers: printed in the board's blue, a full-bleed rosette field.
  const endpaper = (spine: 'left' | 'right') => {
    const [c, g] = canvas()
    g.fillStyle = '#E7E5F3'
    g.fillRect(0, 0, PW, PH)
    g.globalAlpha = 0.55
    g.drawImage(guilloche, 0, 0, PW, PH)
    g.globalAlpha = 1
    g.save()
    upright(g)
    const y = tall ? LH / 2 : LH - mm(14)
    text(g, 'This passport records a maker’s builds.', LW / 2, y, 2.2, { align: 'center', color: '#3B2CB0' })
    text(g, 'Keep it. Fill it.', LW / 2, y + mm(4), 2.2, { align: 'center', color: '#3B2CB0' })
    g.restore()
    clipLeaf(g, spine)
    return paper(c, 0.8)
  }
  const endFront = endpaper('right')
  const endBack = endpaper('left')

  // The boards are per-pixel bakes: yield around each so no single task blocks input on a phone.
  await nextTask()
  const coverFront = board(true, tall, leather, env, all)
  await nextTask()
  const coverBack = board(false, tall, leather, env, all)
  return { all, sheets, data, weeks, blankFront, blankBack, endFront, endBack, coverFront, coverBack }
}

/**
 * The board: coated blue with a leather grain, a hinge groove pressed near the spine, and gold foil
 * hot-stamped INTO it (a deboss in the normal map, metal + low roughness where the foil is).
 */
function board(front: boolean, tall: boolean, leather: HTMLImageElement, env: THREE.Texture, all: { dispose(): void }[]) {
  const CPW = Math.round((W + COVER_PAD) * 1000 * PX_MM), CPH = Math.round((H + COVER_PAD) * 1000 * PX_MM)
  const spine = front ? 'left' : 'right'
  // Foil mask, drawn once and used three times.
  const [mc, m] = canvas(CPW, CPH)
  m.fillStyle = '#000'
  m.fillRect(0, 0, CPW, CPH)
  m.fillStyle = m.strokeStyle = '#fff'
  // Laid out landscape when tall, turned a quarter like the pages.
  const LW = tall ? CPH : CPW, LH = tall ? CPW : CPH
  m.save()
  if (tall) { m.translate(0, CPH); m.rotate(-Math.PI / 2) }
  const crest = (x: number, y: number) => {
    const s = mm(30) / 64
    m.save(); m.translate(x, y); m.scale(s, s)
    m.fill(new Path2D(GEAR), 'evenodd'); m.fill(new Path2D(M))
    m.lineWidth = 1; m.setLineDash([1.4, 1.6]); m.beginPath(); m.arc(32, 32, 19.5, 0, 7); m.stroke(); m.setLineDash([])
    m.restore()
  }
  const chip = (cx: number, cy: number) => {
    m.lineWidth = mm(0.45)
    m.strokeRect(cx - mm(5), cy - mm(3.2), mm(10), mm(6.4))
    m.beginPath(); m.arc(cx, cy, mm(1.7), 0, 7); m.stroke()
    m.beginPath()
    for (const dy of [-0.7, 0.7]) {
      m.moveTo(cx - mm(5), cy + mm(dy)); m.lineTo(cx - mm(1.7), cy + mm(dy))
      m.moveTo(cx + mm(1.7), cy + mm(dy)); m.lineTo(cx + mm(5), cy + mm(dy))
    }
    m.stroke()
  }
  const line = (t: string, font: string, track: number, x: number, y: number) => {
    m.font = font
    m.letterSpacing = `${mm(track)}px`
    m.fillText(t, x, y)
    m.letterSpacing = '0px'
  }
  if (front && tall) {
    // Crest on the left, the title block beside it, the chip in the far corner.
    crest(mm(12), mm(27))
    m.textAlign = 'left'
    const x = mm(50)
    line('മേക്കർ പാസ്‌പോർട്ട്', `600 ${mm(3.2)}px "Noto Sans Malayalam"`, 0, x, mm(33))
    line('MAKER', `400 ${mm(8.2)}px ${DISPLAY}`, 0.5, x, mm(45))
    line('PASSPORT', `400 ${mm(8.2)}px ${DISPLAY}`, 0.5, x, mm(55))
    line('MAKE WITH MAKEY · MAKER FAIRE KOCHI 2027', `700 ${mm(2)}px ${TEXT}`, 0.25, x, mm(62))
    chip(LW - mm(16), LH - mm(12))
  }
  else if (front) {
    crest(LW / 2 - mm(15), mm(24))
    m.textAlign = 'center'
    line('മേക്കർ പാസ്‌പോർട്ട്', `600 ${mm(3.2)}px "Noto Sans Malayalam"`, 0, LW / 2, mm(66))
    line('MAKER', `400 ${mm(8.2)}px ${DISPLAY}`, 0.5, LW / 2, mm(78))
    line('PASSPORT', `400 ${mm(8.2)}px ${DISPLAY}`, 0.5, LW / 2, mm(88))
    line('MAKE WITH MAKEY · MAKER FAIRE KOCHI 2027', `700 ${mm(2.3)}px ${TEXT}`, 0.35, LW / 2, mm(95))
    chip(LW / 2, LH - mm(15))
  }
  else {
    m.textAlign = 'center'
    line('MAKERFAIRE.IN', `700 ${mm(2)}px ${TEXT}`, 0.4, LW / 2, tall ? mm(14) : LH - mm(12))
  }
  m.restore()
  const mask = m.getImageData(0, 0, CPW, CPH).data

  // Height: foil pressed in, plus the hinge groove 6 mm from the fold.
  const [hc, hgt] = canvas(CPW, CPH)
  hgt.fillStyle = '#fff'
  hgt.fillRect(0, 0, CPW, CPH)
  // The mask inverted (foil dark) and multiplied: foil sits lower than the board.
  hgt.filter = 'invert(1) blur(1.2px)'
  hgt.globalCompositeOperation = 'multiply'
  hgt.globalAlpha = 0.55
  hgt.drawImage(mc, 0, 0)
  hgt.globalAlpha = 1
  hgt.filter = 'blur(2px)'
  hgt.fillStyle = '#555'
  const gx = front ? mm(6) : CPW - mm(6)
  hgt.fillRect(gx - mm(0.5), 0, mm(1), CPH)
  hgt.filter = 'none'
  hgt.globalCompositeOperation = 'source-over'
  const height = hgt.getImageData(0, 0, CPW, CPH).data

  // Leather grain, tiled every 40 mm. The scan is very gentle
  // (sd 1.7/255 about its mean), so it is centred and amplified to read on screen.
  const [lc, lg] = canvas(leather.width, leather.height)
  lg.drawImage(leather, 0, 0)
  const grain = lg.getImageData(0, 0, leather.width, leather.height).data
  const tile = mm(40)

  const [nc, ng] = canvas(CPW, CPH)
  const nimg = ng.createImageData(CPW, CPH)
  const [cc, cg] = canvas(CPW, CPH)
  const cimg = cg.createImageData(CPW, CPH)
  const [oc, og] = canvas(CPW, CPH)
  const oimg = og.createImageData(CPW, CPH)
  const N = nimg.data, Cd = cimg.data, O = oimg.data
  const blue = [36, 24, 140], gold = [240, 200, 110]
  for (let y = 0; y < CPH; y++) {
    for (let x = 0; x < CPW; x++) {
      const i = (y * CPW + x) * 4
      const foil = mask[i]! / 255
      const lx = Math.floor((x % tile) / tile * leather.width), ly = Math.floor((y % tile) / tile * leather.height)
      const li = (ly * leather.width + lx) * 4
      const flat = foil * 0.85
      let nx = (grain[li]! - 121.4) / 127.5 * GRAIN * (1 - flat), ny = (grain[li + 1]! - 126.9) / 127.5 * GRAIN * (1 - flat)
      const h = (k: number) => height[k]! / 255
      const xm = Math.max(0, x - 1), xp = Math.min(CPW - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(CPH - 1, y + 1)
      const dx = h((y * CPW + xp) * 4) - h((y * CPW + xm) * 4)
      const dy = h((yp * CPW + x) * 4) - h((ym * CPW + x) * 4)
      nx += -dx * 2.2
      ny += dy * 2.2
      const len = Math.hypot(nx, ny, 1)
      N[i] = (nx / len * 0.5 + 0.5) * 255
      N[i + 1] = (ny / len * 0.5 + 0.5) * 255
      N[i + 2] = (1 / len * 0.5 + 0.5) * 255
      N[i + 3] = 255
      // Board darker toward the spine; foil gold.
      const toSpine = front ? x / CPW : 1 - x / CPW
      const shade = 0.82 + 0.18 * Math.min(1, toSpine * 6)
      for (let k = 0; k < 3; k++) Cd[i + k] = (blue[k]! * shade) * (1 - foil) + gold[k]! * foil
      Cd[i + 3] = 255
      O[i] = 255
      O[i + 1] = (0.7 - 0.48 * foil) * 255 // roughness
      O[i + 2] = foil * 255 // metalness
      O[i + 3] = 255
    }
  }
  ng.putImageData(nimg, 0, 0)
  cg.putImageData(cimg, 0, 0)
  og.putImageData(oimg, 0, 0)
  // Rounded fore corners in the colour map's alpha.
  cg.globalCompositeOperation = 'destination-in'
  cg.beginPath()
  const r = mm(CORNER * 1000)
  cg.roundRect(0, 0, CPW, CPH, spine === 'left' ? [0, r, r, 0] : [r, 0, 0, r])
  cg.fill()
  void hc; void lc
  const map = texture(cc), normalMap = texture(nc, false), orm = texture(oc, false)
  const mat = new THREE.MeshStandardMaterial({
    map, normalMap, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1,
    normalScale: new THREE.Vector2(1, 1), alphaTest: 0.5, vertexColors: true,
    // Its own env map, so the foil can catch more of the room than the paper does.
    envMap: env, envMapIntensity: 1.7,
  })
  all.push(map, normalMap, orm, mat)
  return mat
}
