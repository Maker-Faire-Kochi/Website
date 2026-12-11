import assert from 'node:assert/strict'
import * as THREE from 'three'
import { DT } from '../app/three/core/clock'
import { createMaterials } from '../app/three/core/kit'
import { readPalette } from '../app/three/core/palette'
import { mwmKeepOut, mwmSignal, type ScreenRect } from '../app/three/core/signal'
import type { SceneInstance, SlotPointer } from '../app/three/core/stage'
import { MakeyActs, actDuration, actPose, type MakeyAct } from '../app/three/robots/makey/acts'
import { FACEPALM_LIMITS } from '../app/three/robots/makey/facepalm'
import { newPose } from '../app/three/robots/makey/gait'
import { JOINTS, LEG, LIMITS } from '../app/three/robots/makey/ik'
import { SCENES, type SceneName } from '../app/three/scenes'
import { MWM_HERO_PERIOD } from '../app/three/scenes/mwm/hero'

const palette = readPalette()
let text = ''
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ({
  createRadialGradient: () => ({ addColorStop() {} }), fillRect() {},
  fillText(value: string) { text = value },
}) }) } })

const PERIODS = {
  'mwm-hero': MWM_HERO_PERIOD,
  'mwm-timeline': 16.2,
  'mwm-rules': 6.4,
  'mwm-rewards': 5.6,
  'mwm-builddays': 3.2,
  'mwm-guidelines': 4.8,
  'mwm-stamp': 2.4,
  'mwm-buddy': 5.6,
  'mwm-drop': 0,
  'mwm-drop-locked': 0,
} satisfies Partial<Record<SceneName, number>>

async function build(name: keyof typeof PERIODS, posterMode = false, week?: number, phone = false) {
  const materials = createMaterials(palette)
  const hero = name === 'mwm-hero'
  // The hero's desktop box: 1440x900 has a 1440x684 hero, the scene framed for its right 56%.
  const width = hero ? (phone ? 390 : 806) : 420
  const height = hero ? (phone ? 390 : 684) : 420
  const element = week === undefined ? undefined : { dataset: { week: String(week) } } as HTMLElement
  const instance = await (await SCENES[name]()).default({ materials, palette, width, height, coarse: phone, posterMode, element })
  instance.resize(width, height)
  instance.frame(0)
  const root = instance.scene.getObjectByName('makey')!
  const pelvis = root.getObjectByName('pelvis')!
  const neck = root.getObjectByName('neck')!
  assert(root && pelvis && neck)
  const legs = pelvis.children.filter(node => node.name === 'hipYaw').map((hip) => {
    const thigh = hip.getObjectByName('thigh')!, shin = thigh.getObjectByName('shin')!, foot = shin.getObjectByName('foot')!
    return { hip, thigh, shin, foot }
  })
  const arms = pelvis.children.filter(node => node.name === 'shoulder').map((shoulder) => {
    const elbow = shoulder.getObjectByName('elbow')!, wrist = elbow.getObjectByName('wrist')!
    return { shoulder, elbow, wrist }
  })
  const eyes = root.getObjectByName('makey-eyes') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  return { instance, root, pelvis, neck, legs, arms, eyes, dispose() { instance.dispose(); materials.dispose() } }
}

type Case = Awaited<ReturnType<typeof build>>
const steps = (seconds: number) => Math.round(seconds / DT)
const corner = new THREE.Vector3()
function within(x: number, lo: number, hi: number, where: string) {
  assert(Number.isFinite(x) && x >= lo - 1e-6 && x <= hi + 1e-6, `${where}: ${x} outside [${lo}, ${hi}]`)
}
function rigLimits({ legs, arms, neck }: Case, label: string) {
  for (const { hip, thigh, shin, foot } of legs) {
    const q = [hip.rotation.y, thigh.rotation.z, thigh.rotation.x, shin.rotation.x, foot.rotation.x, foot.rotation.z]
    JOINTS.forEach((joint, j) => within(q[j]!, ...LIMITS[joint], `${label} ${joint}`))
    for (const x of [-0.024, 0.024]) for (const z of [LEG.heel - 0.004, LEG.toe + 0.004]) {
      const y = corner.set(x, -LEG.ankleH, z).applyMatrix4(foot.matrixWorld).y
      within(y, -0.001, 0.2, `${label} sole (m)`)
    }
  }
  for (const [i, { shoulder, elbow, wrist }] of arms.entries()) {
    const q = [shoulder.rotation.x, shoulder.rotation.z, elbow.rotation.x, elbow.rotation.z, wrist.rotation.z]
    FACEPALM_LIMITS.forEach(([min, max], j) => within(q[j]! * (i && (j === 1 || j >= 3) ? -1 : 1), min, max, `${label} arm ${i} joint ${j}`))
  }
  within(neck.rotation.y, -1, 1, `${label} neck yaw`)
  within(neck.rotation.x, -0.45, 0.45, `${label} neck pitch`)
  within(neck.rotation.z, -0.25, 0.25, `${label} head tilt`)
}

function snapshot({ instance, eyes }: Case) {
  instance.scene.updateMatrixWorld(true)
  const state: number[] = eyes.material.color.toArray()
  instance.scene.traverse((node) => state.push(...node.matrixWorld.elements, Number(node.visible)))
  return state
}

function same(a: number[], b: number[], label: string) {
  assert.equal(a.length, b.length, label)
  for (let i = 0; i < a.length; i++) assert(Math.abs(a[i]! - b[i]!) <= 1e-6, `${label} component ${i}: ${a[i]} vs ${b[i]}`)
}

// Text reaching into the desktop focus box (a raised text size): a column down its left side, over
// the tray, and a strip along its top. Makey's floor must move right of them (asserted below).
const rects: ScreenRect[] = [
  { x0: 0.00, x1: 0.16, y0: 0.05, y1: 0.95 },
  { x0: 0.30, x1: 0.96, y0: 0.00, y1: 0.12 },
]
mwmKeepOut.rects = rects
mwmKeepOut.version++

const box = new THREE.Box3()
function screenBounds(thing: THREE.Object3D, camera: THREE.Camera) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  thing.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh)) return
    for (let i = 0; i < node.geometry.attributes.position.count; i++) {
      node.getVertexPosition(i, corner).applyMatrix4(node.matrixWorld).project(camera)
      const sx = (corner.x + 1) / 2, sy = (1 - corner.y) / 2
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy)
    }
  })
  return { x0, x1, y0, y1 }
}

function clear({ instance, root }: Case, blocks: ScreenRect[]) {
  assert(root.visible, 'keep-out fixture must leave space for Makey')
  instance.scene.updateMatrixWorld(true)
  for (const thing of [root, ...buildParts(instance)]) {
    const { x0, x1, y0, y1 } = screenBounds(thing, instance.camera)
    for (const r of blocks) {
      assert(x1 <= r.x0 || x0 >= r.x1 || y1 <= r.y0 || y0 >= r.y1,
        `${thing.name} crosses keep-out: ${JSON.stringify({ x0, x1, y0, y1, rect: r })}`)
    }
  }
}

const partNames = ['chassis', 'wheel-left', 'wheel-right', 'board', 'battery', 'servo-head']
function buildParts({ scene }: SceneInstance) {
  return partNames.map(name => scene.getObjectByName(name)!)
}

const center = new THREE.Vector3(), carry = new THREE.Vector3()
function checkBuild({ instance }: Case) {
  const { scene } = instance
  const grip = scene.getObjectByName('hero-grip')!
  const assembled = scene.getObjectByName('hero-build')!
  const tray = scene.getObjectByName('hero-parts-tray')!
  const benchTop = scene.getObjectByName('hero-workbench:wood')!
  const led = scene.getObjectByName('bot-led')!
  const iron = scene.getObjectByName('soldering-iron')!
  const smoke = scene.getObjectByName('solder-smoke')!
  const head = scene.getObjectByName('servo-head')!
  let farthest = 0, faced = false
  const parts = buildParts(instance)
  const stages: number[] = []
  const carried = new Set<THREE.Object3D>()
  const boardLight = new Set<boolean>(), testLight = new Set<boolean>()
  const testSpin = new Set<number>()
  scene.updateMatrixWorld(true)
  const surface = new THREE.Box3().setFromObject(benchTop)
  assert.equal(parts[3]!.parent, assembled, 'the poster opens with the board seated')
  assert(iron.visible && smoke.visible, 'the poster opens mid-solder: iron on the board, flux smoke rising')
  const home = assembled.position.x
  return {
    frame() {
      scene.updateMatrixWorld(true)
      const installed = parts.filter(part => part.parent === assembled)
      if (stages.at(-1) !== installed.length) stages.push(installed.length)
      assert.deepEqual(installed, parts.slice(0, installed.length), 'assembled parts form a prefix')
      for (const part of parts) {
        if (part.parent === grip) {
          carried.add(part)
          assert(part.getWorldPosition(carry).distanceTo(grip.getWorldPosition(center)) <= 0.005,
            `${part.name} left Makey’s grip by more than 5 mm`)
        }
        if (part.parent !== tray) {
          box.setFromObject(part, true)
          const overlaps = Math.min(box.max.x, surface.max.x) - Math.max(box.min.x, surface.min.x) > 1e-6
            && Math.min(box.max.z, surface.max.z) - Math.max(box.min.z, surface.min.z) > 1e-6
          if (overlaps) assert(box.min.y >= surface.max.y - 1e-6,
            `${part.name} under the worktop by ${surface.max.y - box.min.y} m`)
        }
      }
      if (installed.length === 4) boardLight.add(led.visible)
      farthest = Math.max(farthest, assembled.position.x - home)
      faced ||= Math.abs(head.rotation.y) > 1
      if (installed.length === 6 && installed[0]!.scale.x > 0.99) {
        testLight.add(led.visible)
        testSpin.add(installed[1]!.rotation.z)
      }
    },
    done() {
      assert.deepEqual(stages, [4, 5, 6, 0, 1, 2, 3, 4], 'poster (board) → battery → head → reset → chassis → wheels → board')
      assert.equal(carried.size, parts.length, 'Makey carries all six parts')
      assert.equal(boardLight.size, 2, 'the LED blinks as soon as the board is installed')
      assert.equal(testLight.size, 2, 'the LED blinks on the finished bot')
      assert(testSpin.size > 10, 'the wheels spin during the test')
      assert(farthest > 0.1, `the finished robot drives along the bench (${farthest.toFixed(3)} m)`)
      assert(Math.abs(assembled.position.x - home) < 1e-9, 'and comes home before the reset')
      assert(faced, 'its servo head turns to the visitor')
    },
  }
}

for (const [name, period] of Object.entries(PERIODS) as [keyof typeof PERIODS, number][]) {
  const still = await build(name, true)
  const live = await build(name)
  const initial = snapshot(live)
  const buildCheck = name === 'mwm-hero' ? checkBuild(live) : null
  if (buildCheck) assert(live.instance.scene.getObjectByName('hero-world')!.position.x > 0.02, 'text in the box moves the rig clear of it')
  if (buildCheck) {
    const { y0, y1 } = screenBounds(live.root, live.instance.camera)
    within(y1 - y0, 0.34, 0.42, 'Makey’s height in the 1440×900 desktop focus box')
  }
  let calls = 0, tris = 0
  live.instance.scene.traverse((node) => {
    if (node instanceof THREE.Mesh) tris += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3
    if (node instanceof THREE.Mesh || node instanceof THREE.LineSegments || node instanceof THREE.Sprite) calls++
  })
  // The hero's limit counts every drawable, the two tools not in hand included (the stage draws <= 70 at a time).
  assert(calls <= (name === 'mwm-hero' ? 90 : 70) && tris <= 80000, `${name}: ${calls} drawables, ${tris} triangles`)
  same(initial, snapshot(still), `${name} poster and first live frame`)
  still.instance.step(DT)
  still.instance.frame(1)
  same(initial, snapshot(still), `${name} poster stays fixed`)
  still.dispose()
  // At least 30 s, and the hero's whole (longer) loop.
  for (let i = 1; i <= steps(Math.max(30, period)); i++) {
    live.instance.step(DT)
    if (buildCheck) {
      live.instance.frame(0.5)
      buildCheck.frame()
    }
    live.instance.frame(1)
    rigLimits(live, name)
    if (buildCheck) {
      clear(live, rects)
      buildCheck.frame()
    }
    if ((period && i === steps(period)) || (!period && name.endsWith('locked') && i === steps(30))) {
      live.instance.frame(1)
      same(initial, snapshot(live), `${name} loop closure`)
    }
  }
  buildCheck?.done()
  if (name === 'mwm-drop-locked') assert.equal(live.instance.action?.('replay'), null)
  live.dispose()
  console.log(`PASS ${name}: grounding, joints, 30 s, poster equality`)
}

function drive(s: SceneInstance, seconds: number, sample?: (i: number) => void) {
  for (let i = 1; i <= steps(seconds); i++) {
    s.step(DT)
    s.frame(1)
    sample?.(i)
  }
}

const hero = await build('mwm-hero')
const untouched = await build('mwm-hero')
const pointer: SlotPointer = { kind: 'move', x: 620, y: 460, ndc: { x: -0.139, y: -0.533 } }
for (let i = 0; i < steps(1.2); i++) {
  hero.instance.pointer?.({ ...pointer, x: pointer.x + (i % 2) * 5 })
  drive(hero.instance, DT)
  drive(untouched.instance, DT)
}
same(snapshot(hero), snapshot(untouched), 'pointer moves alone do not change the hero')
hero.instance.pointer?.(pointer)
drive(hero.instance, 1.19)
drive(untouched.instance, 1.19)
same(snapshot(hero), snapshot(untouched), 'pointer rest has not elapsed')
drive(hero.instance, 1, i => { if (i % 8 === 0) clear(hero, rects) })
drive(untouched.instance, 1)
assert.notDeepEqual(snapshot(hero), snapshot(untouched), '1.2 s rest engages Makey')
untouched.instance.pointer?.({ ...pointer, kind: 'tap' })
const beforeTap = snapshot(untouched)
drive(untouched.instance, 0.25)
assert.notDeepEqual(snapshot(untouched), beforeTap, 'tap starts a visit without waiting for rest')
assert(untouched.instance.action?.('greet'), 'keyboard route is available')
drive(untouched.instance, 8, i => { if (i % 8 === 0) clear(untouched, rects) })
const beforePause = snapshot(hero)
hero.instance.setPaused?.(true)
assert.equal(hero.instance.action?.('greet'), null)
drive(hero.instance, 0.4)
same(beforePause, snapshot(hero), 'Pause freezes the hero, including the carried part')
hero.dispose()
untouched.dispose()

// The landing as it is at 1440x900: the slot is the whole 1440x684 hero, the scene framed for the
// focus box right of the copy (the stage's view offset), the copy published as a keep-out rect left
// of the box. The rig keeps its own place (so the poster, rendered with no rects, is the first live
// frame), the booth wall starts at the box, and Makey and the parts never cross the copy all loop.
{
  const landing = { x0: 0.042, x1: 0.412, y0: 0.112, y1: 0.888 }
  mwmKeepOut.rects = []
  mwmKeepOut.version++
  const live = await build('mwm-hero')
  const world = live.instance.scene.getObjectByName('hero-world')!
  const at = world.position.x
  ;(live.instance.camera as THREE.OrthographicCamera).setViewOffset(806, 684, -0.44 * 1440, 0, 1440, 684)
  mwmKeepOut.rects = [landing]
  mwmKeepOut.version++
  live.instance.frame(0)
  assert.equal(world.position.x, at, 'the copy left of the focus box does not move the rig')
  const wall = live.instance.scene.getObjectByName('hero-wall')!
  live.instance.scene.updateMatrixWorld(true)
  const wallLeft = screenBounds(wall, live.instance.camera).x0
  assert(wallLeft > landing.x1 && wallLeft < 0.46, `the booth wall starts at the focus box (${wallLeft.toFixed(3)})`)
  drive(live.instance, PERIODS['mwm-hero'], i => { if (i % 8 === 0) clear(live, [landing]) })
  live.dispose()
}

mwmKeepOut.rects = []
mwmKeepOut.version++
const phone = await build('mwm-hero', false, undefined, true)
const phoneStill = await build('mwm-hero', true, undefined, true)
same(snapshot(phone), snapshot(phoneStill), 'phone poster and first live frame')
const phoneBuild = checkBuild(phone)
const { y0: phoneTop, y1: phoneBottom } = screenBounds(phone.root, phone.instance.camera)
within(phoneBottom - phoneTop, 0.40, 0.50, 'Makey’s height in the phone square')
drive(phone.instance, PERIODS['mwm-hero'], () => { clear(phone, []); phoneBuild.frame() })
phoneBuild.done()
phone.dispose()
phoneStill.dispose()

const buddy = await build('mwm-buddy')
const partner = await build('mwm-buddy')
const changes = {
  wave: () => buddy.arms[0]!.shoulder.rotation.z > 1,
  typing: () => buddy.neck.rotation.x > 0.20,
  celebrate: () => buddy.arms.every(({ shoulder }) => Math.abs(shoulder.rotation.z) > 1),
  oops: () => buddy.arms[0]!.shoulder.rotation.z > 2.3,
  idle: () => buddy.arms.every(({ shoulder }) => Math.abs(shoulder.rotation.z) < 0.2) && Math.abs(buddy.neck.rotation.x) < 0.12,
} satisfies Record<typeof mwmSignal.mood, () => boolean>
for (const mood of ['wave', 'typing', 'celebrate', 'oops', 'idle'] as const) {
  mwmSignal.mood = mood
  mwmSignal.version++
  let reacted = false
  drive(buddy.instance, 0.5, () => { reacted ||= changes[mood]() })
  assert(reacted, `buddy responds to ${mood} within 0.5 s`)
  drive(partner.instance, 0.5)
  same(snapshot(buddy), snapshot(partner), `both buddies receive ${mood}`)
}
buddy.dispose()
partner.dispose()

const crate = await build('mwm-drop', false, 3)
assert.equal(text, '3', 'slot-local numeral')
const lid = crate.instance.scene.getObjectByName('lid')!
const contained = crate.instance.scene.getObjectByName('drop-part-0')!
assert(lid.rotation.x < 0 && !contained.visible, 'poster starts partway through opening')
drive(crate.instance, 4)
assert(lid.rotation.x < -1.8 && contained.visible, 'lid opens and parts emerge')
const open = snapshot(crate)
drive(crate.instance, 4)
same(open, snapshot(crate), 'drop stays settled after playing once')
assert(crate.instance.action?.('replay'), 'replay action accepted')
drive(crate.instance, 0.62)
assert(Math.abs(lid.rotation.x) < 1e-6 && !contained.visible, 'replay starts with a closed crate')
drive(crate.instance, 4)
same(open, snapshot(crate), 'replay returns to the same settled frame')
crate.instance.setPaused?.(true)
assert.equal(crate.instance.action?.('replay'), null)
drive(crate.instance, 1)
same(open, snapshot(crate), 'Pause keeps the crate still')
crate.dispose()

const p = newPose()
const idle = newPose()
for (const act of ['point', 'hammer', 'read', 'holdUp', 'nod', 'cheer', 'scratch', 'unbox', 'wave', 'oops'] as const satisfies readonly MakeyAct[]) {
  for (let i = 0; i <= steps(actDuration(act)); i++) {
    const result = actPose(act, i * DT, newPose())
    assert.deepEqual(result, actPose(act, i * DT, newPose()), `${act} is deterministic`)
    assert.deepEqual(result.feet, idle.feet, `${act} preserves gait feet`)
  }
}
const player = new MakeyActs()
player.queue('wave')
player.queue('nod')
for (let i = 0; i < steps(actDuration('wave') + 0.1); i++) player.step(DT, newPose())
assert.equal(player.active, 'nod', 'player consumes its queue in order')
player.play('oops', 3.2)
player.step(DT, p)
assert(p.q[12]! < 0.15, 'interrupt starts with a blend from the previous shoulder pose')

// The passport stamp: the book rests on the bench (never sunk into it), the pad meets the page
// at the strike, and the ink shows only from the press to the end of the loop.
{
  const stamp = await build('mwm-stamp')
  const book = stamp.instance.scene.getObjectByName('open-passport')!
  const ink = stamp.instance.scene.getObjectByName('stamp-mark')!
  const pad = stamp.instance.scene.getObjectByName('rubber-stamp')!
  assert(book && ink && pad, 'stamp props exist')
  assert(book.position.y >= 0.127 - 1e-4, `passport rests on the bench top (base ${book.position.y.toFixed(4)})`)
  const stack = stamp.instance.scene.getObjectByName('form-stack')
  const support = stack ? 0.127 + new THREE.Box3().setFromObject(stack).getSize(new THREE.Vector3()).y : 0.127
  assert(Math.abs(book.position.y - support) < 1e-3, `passport rests on its support (gap ${((book.position.y - support) * 1000).toFixed(2)} mm)`)
  const seen: boolean[] = []
  let lowest = Infinity
  const face = new THREE.Vector3()
  for (let i = 0; i < steps(2.4); i++) {
    stamp.instance.step(DT)
    stamp.instance.frame(1)
    pad.updateMatrixWorld(true)
    lowest = Math.min(lowest, face.set(0, 0.095, 0).applyMatrix4(pad.matrixWorld).y)
    seen.push(ink.visible)
  }
  const pageTop = book.position.y + 0.0105
  assert(Math.abs(lowest - pageTop) < 0.003, `pad meets the page (${(lowest - pageTop) * 1000} mm)`)
  assert(seen.includes(true) && seen.includes(false), `ink appears and clears within one loop`)
  stamp.dispose()
  console.log('PASS mwm-stamp: passport on the bench, pad meets the page, ink only after the press')
}

Reflect.deleteProperty(globalThis, 'document')
console.log('PASS hero keep-outs, pointer intent, all buddy moods, crate numeral and single-play/replay, pure acts and queue')
