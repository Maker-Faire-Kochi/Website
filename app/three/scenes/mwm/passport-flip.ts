import * as THREE from 'three'
import type { SceneFactory } from '../../core/stage'
import { passportScroll } from '../../core/signal'
import { bendLeaf, type Leaf, makeLeaf, studio } from './passport'
import { loadPassportArt, type Page } from './passport-flip-art'

/**
 * The maker passport as a scroll-driven booklet: it lies flat, seen from
 * straight above, hinged at the TOP edge like a notepad. Scroll lifts the stiff cover while the camera
 * moves in; every further step bends one soft page over, and that week's stamp lands as it settles.
 *
 * Step k (passportScroll.step, or autoplay): 0 shut, 1 the data page, 2..6 Weeks 0-4. Leaf i has turned
 * by clamp(step - i), so scrolling back plays the same movement in reverse.
 *
 * The pages are pictures (passport-flip-art.ts), painted once by `npm run bake:mwm-booklet`.
 *
 * The leaves are passport.ts's (arc-length bend, crease, stacks); only the art, the UVs and the drive
 * differ. Units: metres, true size (125 x 88 mm, landscape). In book space x runs from the spine to the
 * free edge, and the book is turned a quarter so x points down the screen.
 */

const W = 0.125, H = 0.088, R = 0.0035 // R matches the leaves' rounded corners
const PAD = 0.0022 // the board overhangs the pages
const T_PAGE = 0.00022, T_BOARD = 0.0015
const LOFT = 2 // open pages stand off each other a little
const BLANKS = 4 // spare leaves under Week 4, so the book keeps some thickness
const STEPS = 6
const FAR = 1.38 // camera distance on the shut book, as a multiple of the open framing
const LAMP = 5 // lights in the lamp

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => x * x * (3 - 2 * x)

const flip: SceneFactory = async (ctx) => {
  const scene = new THREE.Scene()
  const env = studio()
  scene.environment = env
  scene.environmentIntensity = 0.55
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d8dc, 0.7))
  // One soft lamp above the top of the screen: a cluster of lights, each with its own shadow. Together the
  // shadows are crisp where a page touches and blur as it lifts, as under a real lamp.
  for (let i = 0; i < LAMP; i++) {
    const a = i * Math.PI / 2 + 0.6, r = i ? 0.075 : 0
    const l = new THREE.DirectionalLight(0xfff6ea, 1.95 / LAMP)
    l.position.set(-0.2 + Math.cos(a) * r, 1, -0.42 + Math.sin(a) * r).multiplyScalar(0.4)
    l.castShadow = true
    l.shadow.mapSize.set(512, 512) // coarse on purpose: with the radius it blends the lamp's five edges into one
    l.shadow.radius = 5
    l.shadow.bias = -0.0006
    l.shadow.normalBias = 0.0003
    Object.assign(l.shadow.camera, { left: -0.15, right: 0.15, top: 0.15, bottom: -0.15, near: 0.2, far: 0.6 })
    scene.add(l)
  }

  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 4)
  camera.up.set(0, 0, -1)
  const book = new THREE.Group()
  book.rotation.y = -Math.PI / 2
  scene.add(book)

  const art = await loadPassportArt()
  const disposables: { dispose(): void }[] = [env, ...art.all]

  // ── Leaves: cover, data page, Weeks 0-4, spares, back board ──
  const CW = H + PAD, CH = W + PAD
  const leaves: Leaf[] = []
  const add = (board: boolean, front: THREE.Material, back: THREE.Material) => {
    // Paper rolls over; the board stays straight and swings on its hinge.
    const L = board
      ? makeLeaf(CW, CH, T_BOARD, 0, 0, 1, { front, back, edge: 'front', shade: [false, true] })
      : makeLeaf(H, W, T_PAGE, 1.5, 0.14, 1, { front, back, edge: 'back', shade: [true, true] })
    // The art is landscape: across the page is u, from the free edge up to the fold is v.
    const uv = L.mesh.geometry.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i))
    book.add(L.mesh)
    disposables.push(L.mesh.geometry)
    leaves.push(L)
  }
  add(true, art.cover, art.endpaper)
  const pages = [art.data, ...art.weeks]
  // The reverse of each page faces the NEXT one across the fold: it carries that week's plate.
  pages.forEach((p, i) => add(false, p.material, art.plates[i] ?? art.blank))
  for (let i = 0; i < BLANKS; i++) add(false, art.blank, art.blank)
  add(true, art.board, art.board)

  const spineGeo = new THREE.BoxGeometry(T_BOARD, 1, CH)
  const spine = new THREE.Mesh(spineGeo, art.board)
  book.add(spine)
  disposables.push(spineGeo)

  // ── The table: it catches the real shadows, plus a soft contact shade where a board lies on it ──
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const tableMat = new THREE.ShadowMaterial({ color: 0x1c1c26, opacity: 0.34, depthWrite: false })
  tableMat.onBeforeCompile = (s) => {
    // Stock ShadowMaterial multiplies the lights' shadows (any one blocked = full dark): average them instead.
    s.fragmentShader = s.fragmentShader.replace('#include <shadowmask_pars_fragment>', THREE.ShaderChunk.shadowmask_pars_fragment
      .replace('float shadow = 1.0;', 'float shadow = 0.0;').replaceAll('shadow *=', 'shadow +=').replace('return shadow;', `return shadow / ${LAMP}.0;`))
  }
  const table = new THREE.Mesh(flat, tableMat)
  table.scale.setScalar(0.5)
  table.position.y = -0.0004
  table.receiveShadow = true
  const shadeTex = contactShade()
  const shade = () => {
    const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false }))
    m.scale.set(CW * SHADOW_PAD, 1, CH * SHADOW_PAD)
    m.position.y = -0.0005
    disposables.push(m.material)
    book.add(m)
    return m
  }
  shade().position.x = CW / 2
  const coverShade = shade() // comes in only as the opened cover nears the table
  coverShade.position.x = -CW / 2
  book.add(table)
  disposables.push(flat, tableMat, shadeTex)

  // ── Drive ──
  // `goal` is where the step wants to be; `pos` follows it, critically damped, so wheel notches do not jerk.
  const K = 150, C = 2 * Math.sqrt(K)
  let goal = 0, pos = 0, vel = 0
  let was = 0, shown = 0 // the step before, and the blend of the two that is drawn (steps are 5 ms, frames are not)
  let script = ctx.posterMode ? -1 : 0, clock = 0, manual = -1
  const stamping = new Map<Page, number>(), pressed = new Map<Page, number>()
  const PRESS = 0.24
  const driven = () => passportScroll.step >= 0
  const want = () => Math.min(STEPS, Math.max(0, driven() ? passportScroll.step : manual >= 0 ? manual : Math.max(0, script)))

  function layout() {
    leaves.forEach((L, i) => {
      L.p = clamp01(shown - i)
      // A page lying on the stack throws nothing worth drawing five times over; the boards always do.
      const turning = L.p > 0 && L.p < 1
      L.mesh.castShadow = L.t === T_BOARD || turning
      // Nothing is ever above a turning leaf, and its own soft shadow would only speckle its curve.
      L.mesh.receiveShadow = !turning
    })
    const open = smooth(leaves[0]!.p)
    const loft = 1 + (LOFT - 1) * open
    leaves.forEach((L, i) => {
      let kR = L.t / 2, kL = L.t / 2, hR = L.t / 2, hL = L.t / 2
      leaves.forEach((o, j) => {
        const l = o.t === T_PAGE ? loft : 1
        // Hinges sit at 0.45 of the stack (FAN in passport.ts); clear a thick board's face, or it cuts through the page.
        const q = o.t === T_PAGE ? 1 : 1.65
        if (j > i) { kR += o.t * (1 - o.p) * q; hR += o.t * (1 - o.p) * l }
        if (j < i) { kL += o.t * o.p * q; hL += o.t * o.p * l }
      })
      const k = `${L.p},${hR},${kR},${hL},${kL}`
      if (k === L.key) return
      L.key = k
      bendLeaf(L, kR, kL, hR, hL)
    })
    const a = leaves[0]!.Y[0]!, b = leaves.at(-1)!.Y[0]!
    spine.scale.y = Math.max(1e-5, a - b + T_BOARD)
    spine.position.set(-T_BOARD / 2, (a + b) / 2, 0)

    // The shut book sits in the middle; opening slides the fold there and brings the camera in.
    book.position.z = -CW / 2 * (1 - open)
    camera.position.set(0, near * (FAR + (1 - FAR) * open), 0)
    camera.lookAt(0, 0, 0)

    coverShade.material.opacity = clamp01((leaves[0]!.p - 0.65) / 0.35) ** 2
  }

  function stampLanded() {
    const k = Math.round(pos)
    const p = pages[k - 1]
    if (!p?.stamp || p.stamp.done || Math.abs(pos - k) > 0.06) return
    p.stamp.done = true
    stamping.set(p, 0)
  }

  const running = () => !driven() && manual < 0 && script >= 0 && script < STEPS
  let near = 0.36
  layout()

  return {
    scene, camera,
    step(dt) {
      if (running() && (clock += dt) >= (script ? 2 : 0.8)) { clock = 0; script++ }
      // Scroll sets the pace itself; autoplay and taps turn a page in about a second.
      const d = want() - goal
      goal += driven() ? d : Math.sign(d) * Math.min(Math.abs(d), dt / 0.95)
      was = pos
      vel += (K * (goal - pos) - C * vel) * dt
      pos += vel * dt
      // Leaves ease to a stop, so this close to the end the move left is far under a pixel; resting early sharpens the print sooner.
      if (Math.abs(goal - pos) < 1.5e-3 && Math.abs(vel) < 0.02) { was = pos = goal; vel = 0 }
      stampLanded()
      for (const [p, t] of stamping) {
        const n = Math.min(1, t + dt / PRESS)
        if (n >= 1) stamping.delete(p)
        else stamping.set(p, n)
        pressed.set(p, n)
      }
    },
    frame(alpha) {
      shown = was + (pos - was) * alpha
      // A page repaint is a whole canvas: once per drawn frame, not once per step.
      for (const [p, t] of pressed) p.redraw(t)
      pressed.clear()
      layout()
    },
    // Reads the wanted step itself: an idle scene gets no steps, so it must notice a new scroll here.
    idle: () => !stamping.size && !pressed.size && !running() && pos === want() && vel === 0,
    resize(w, h) {
      camera.aspect = w / h
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      // The open spread (125 x 176 mm) with a small margin.
      near = Math.max(0.0665 / (half * camera.aspect), 0.094 / half)
      layout()
      camera.updateProjectionMatrix()
    },
    pointer(p) {
      if (p.kind !== 'tap' || driven()) return
      manual = Math.min(STEPS, Math.max(0, Math.round(want()) + (p.ndc.y < 0 ? 1 : -1)))
    },
    action(name) {
      if (name !== 'replay') return null
      for (const p of pages) if (p.stamp?.done) { p.stamp.done = false; p.redraw(1) }
      stamping.clear()
      goal = pos = was = shown = vel = clock = script = 0
      manual = -1
      return 'Replaying the passport'
    },
    dispose() {
      disposables.forEach(d => d.dispose())
      scene.clear()
    },
  }
}
export default flip

// ── Shadows ──────────────────────────────────────────────────────────────

const SHADOW_PAD = 1.4 // room for the blur to fade out inside the plane
function contactShade() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const b = 256 / SHADOW_PAD, o = (256 - b) / 2
  g.fillStyle = '#26262c'
  g.filter = 'blur(10px)'; g.globalAlpha = 0.34; g.fillRect(o, o, b, b)
  g.filter = 'blur(2.5px)'; g.globalAlpha = 0.45; g.fillRect(o + 1, o + 1, b - 2, b - 2)
  return tex(c)
}

function tex(c: HTMLCanvasElement, color = true) {
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
