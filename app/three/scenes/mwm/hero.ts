import * as THREE from 'three'
import { addLights, disposeGeometries, fitOrtho } from '../../core/kit'
import { mwmKeepOut } from '../../core/signal'
import type { SceneFactory, SlotPointer } from '../../core/stage'
import { buildField } from '../../robots/arena/arena'
import { actPose } from '../../robots/makey/acts'
import { FACEPALM_LIMITS } from '../../robots/makey/facepalm'
import { ARM_L, copyPose, lerpPose, newPose, type MakeyPose } from '../../robots/makey/gait'
import { ARM } from '../../robots/makey/ik'
import { actor, blocking, cheer, cycle, ease, footsteps, TAU, waveAngle, type Mark, type WalkPath } from './shared'
import { hammer, heroBattery, heroBoard, heroChassis, heroPartsTray, heroServo, heroWheel, HERO_TRAY_TOP, HERO_WORKTOP } from './props'
import { BENCH, DRIVER_TIP, heroBench, heroWall, heroWorld, IRON_TIP, printerCarriage, PRINTER, screwdriver, solderingIron, WALL_Z } from './hero-world'

/**
 * The old Make with Makey landing's hero, now only at /lab/mwm-hero: Makey builds a little wheeled robot at his workbench in a
 * full workshop that runs past every edge of the hero (hero-world.ts). On desktop the slot is
 * full bleed with a focus box right of the copy: the subject is framed for the box,
 * the booth wall starts at the box's left edge (so the copy sits on plain yellow floor), and the
 * page's keep-out rects (mwmKeepOut) are walls on the floor for Makey and the parts.
 *
 * One loop (PERIOD), six build beats then the test:
 *   each beat (BEAT): walk to the tray, pick the part, carry it to the bench, seat it, then work it
 *     with the right tool: the mallet taps the chassis and both wheels home, the iron solders the
 *     board's header (a puff of flux smoke per dab), the screwdriver fastens the battery and the
 *     servo head;
 *   POWER: Makey presses the robot's switch, its LED starts blinking;
 *   DRIVE..HOME: it rolls along the bench (the wheels turn by the distance), stops, turns its servo
 *     head to the visitor and shakes it, and Makey cheers with it; then it rolls home;
 *   RESET: the parts go back to the tray and Makey walks back to start again.
 * Fixed clock, no randomness: the poster (POSTER_T, the iron mid-dab) is the first live frame.
 */
const BEAT = 5.0
const BUILD_TIME = 6 * BEAT
const POWER = BUILD_TIME
const DRIVE = POWER + 1.0
const WAVE = DRIVE + 1.3
const BACK = WAVE + 1.1
const HOME = BACK + 1.3
const CHEER = WAVE
const RESET = HOME + 0.2
const PERIOD = RESET + 2.0
const PICK = 1.12, GRIP = 1.48, WALK = 1.70, ARRIVE = 2.96, RELEASE = 3.22, SEAT = 3.55
export const MWM_HERO_PERIOD = PERIOD
const POSTER_T = 3 * BEAT + SEAT + 0.86
const FLOOR = { left: -0.36, right: 0.46, back: 0.075, front: 0.253 }
const TRAY_X = -0.20, TRAY_Z = 0.033
/** How far Makey (arms, carried parts) reaches sideways from his floor mark, m. */
const REACH_X = 0.10
/** The build's mount on the bench (bench-local x), its heading (front along the bench), the drive. */
const MOUNT_X = -0.10, BUILD_YAW = Math.PI / 2, DRIVE_DIST = 0.15, WHEEL_R = 0.039
/** The head's yaw (relative to the build) that faces the camera. */
const FACE_CAMERA = Math.atan2(0.55, 1.6) - BUILD_YAW
const GRASP = 0.015
const HAMMER_HEAD = 0.088
const EYE = new THREE.Vector3(0.55, 0.75, 1.6).normalize()
const mix = THREE.MathUtils.lerp
const clamp = THREE.MathUtils.clamp

type Floor = typeof FLOOR
type Point = { x: number, z: number }
type Coordinates = [number, number, number]
type Visit = { from: Mark, goal: Point, time: number, travel: number }
type Tool = 'hammer' | 'iron' | 'driver'

/** Per part: the tool that works it and the point it works (build-local; y above the worktop). */
const WORK: { tool: Tool, at: Coordinates }[] = [
  { tool: 'hammer', at: [0.012, 0.060, -0.030] },
  { tool: 'hammer', at: [-0.030, 0.060, 0.010] },
  { tool: 'hammer', at: [0.030, 0.060, 0.010] },
  { tool: 'iron', at: [-0.026, 0.058, 0.008] },
  { tool: 'driver', at: [-0.011, 0.075, -0.045] },
  { tool: 'driver', at: [-0.015, 0.124, -0.011] },
]
const PUFFS = 6

function cut(field: Floor, wall: Floor): Floor[] {
  if (wall.right <= field.left || wall.left >= field.right || wall.front <= field.back || wall.back >= field.front) return [field]
  return [
    { ...field, right: Math.min(field.right, wall.left) },
    { ...field, left: Math.max(field.left, wall.right) },
    { ...field, front: Math.min(field.front, wall.back) },
    { ...field, back: Math.max(field.back, wall.front) },
  ].filter(b => b.right - b.left >= 0.49 && b.front - b.back >= 0.080)
}

function blendMark(a: Mark, b: Mark, u: number, out: Mark) {
  out.x = mix(a.x, b.x, u)
  out.z = mix(a.z, b.z, u)
  out.yaw = a.yaw + waveAngle(b.yaw - a.yaw) * u
}

/** How far the robot has rolled along the bench at loop time t. */
const driven = (t: number) => DRIVE_DIST * (ease((t - DRIVE) / (WAVE - DRIVE)) - ease((t - BACK) / (HOME - BACK)))
/** The servo head: turns to the visitor when it stops, shakes, turns back. */
function headYaw(t: number) {
  const turn = ease((t - WAVE) / 0.3) - ease((t - BACK + 0.25) / 0.3)
  const shake = t > WAVE + 0.3 && t < BACK - 0.25 ? 0.38 * Math.sin(TAU * (t - WAVE - 0.3) / 0.55) : 0
  return turn * (FACE_CAMERA + shake)
}
/** A fixed sawtooth-free triangle wave, 0..1..0 over one unit. */
const tri = (u: number) => 1 - Math.abs(2 * (u - Math.floor(u)) - 1)

const create: SceneFactory = (ctx) => {
  const scene = new THREE.Scene()
  addLights(scene)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 25)
  const m = ctx.materials
  const field = buildField()
  scene.add(field.mesh)

  // The world rides on the rig's layout offset; the bench and tray are placed with it.
  const world = heroWorld(m)
  let wall = heroWall(m, -6), wallLeft = -6
  const carriage = printerCarriage(m)
  world.add(wall, carriage)
  const bench = heroBench(m), tray = heroPartsTray(m)
  const build = new THREE.Group()
  build.name = 'hero-build'
  build.rotation.y = BUILD_YAW
  build.position.x = MOUNT_X
  bench.add(build)
  scene.add(world, bench, tray)

  const bot = actor(scene, ctx)
  const stand = blocking(2727)
  const wrist = bot.sk.arms[0]!.wrist
  const grip = new THREE.Group()
  grip.name = 'hero-grip'
  grip.position.y = -GRASP
  wrist.add(grip)
  const tools: Record<Tool, THREE.Group> = { hammer: hammer(m), iron: solderingIron(m), driver: screwdriver(m) }
  for (const tool of Object.values(tools)) {
    tool.position.y = -GRASP
    tool.visible = false
    wrist.add(tool)
  }
  const hotMat = new THREE.MeshBasicMaterial({ color: ctx.palette.red, toneMapped: false })
  const hot = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 10, 6), hotMat)
  hot.name = 'iron-tip'
  hot.position.y = IRON_TIP
  tools.iron.add(hot)
  const puffMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false })
  const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), puffMat, PUFFS)
  puffs.name = 'solder-smoke'
  puffs.frustumCulled = false
  scene.add(puffs)

  const partLayout: { mesh: THREE.Group, tray: Coordinates, mount: Coordinates, wheel?: boolean }[] = [
    { mesh: heroChassis(m), tray: [-0.105, 0.040, 0], mount: [0, 0.041, 0] },
    { mesh: heroWheel(m), tray: [0.011, 0.018, -0.051], mount: [-0.090, 0.040, 0.008], wheel: true },
    { mesh: heroWheel(m), tray: [0.107, 0.018, -0.051], mount: [0.090, 0.040, 0.008], wheel: true },
    { mesh: heroBoard(m), tray: [0.001, 0.0045, 0.041], mount: [0, 0.053, 0.016] },
    { mesh: heroBattery(m), tray: [0.063, 0.013, 0.046], mount: [0, 0.060, -0.034] },
    { mesh: heroServo(m), tray: [0.131, 0.024, 0.023], mount: [0, 0.100, -0.011] },
  ]
  const parts = partLayout.map(({ mesh, tray, mount, wheel }) => {
    const onTray = new THREE.Vector3(tray[0], tray[1] + HERO_TRAY_TOP, tray[2])
    const installed = new THREE.Vector3(mount[0], mount[1] + HERO_WORKTOP, mount[2])
    if (wheel) mesh.name = mount[0] < 0 ? 'wheel-left' : 'wheel-right'
    return { mesh, onTray, installed, wheel, pickup: { x: 0, z: 0, yaw: 1.16 }, source: new THREE.Vector3() }
  })
  const ledMat = new THREE.MeshBasicMaterial({ color: ctx.palette.cyan, toneMapped: false })
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.007, 12, 8), ledMat)
  led.name = 'bot-led'
  led.position.set(0.025, 0.012, 0.017)
  parts[3]!.mesh.add(led)

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const backWall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  const hit = new THREE.Vector3(), topLeft = new THREE.Vector3(), bottomRight = new THREE.Vector3()
  const floorAt = (x: number, y: number, out: THREE.Vector3) => {
    ray.setFromCamera(ndc.set(2 * x - 1, 1 - 2 * y), camera)
    return ray.ray.intersectPlane(ground, out)
  }
  let floor = FLOOR
  let hasRoom = true
  let version = -1, viewKey = '', time = POSTER_T, prev = time
  let paused = false
  let visit: Visit | null = null
  let target: Point | null = null
  let rest: { x: number, y: number, ndc: SlotPointer['ndc'], age: number } | null = null
  const mark: Mark = { x: 0, z: 0, yaw: 0 }
  const park: Mark = { x: 0, z: 0, yaw: 0.24 }
  const station: Mark = { x: 0, z: 0, yaw: 1.03 }
  const fromPose = newPose()
  const fromLab = ctx.posterMode && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('mwmKeepout') : null
  const captureRects = fromLab ? fromLab.split(';').map(s => s.split(',').map(Number))
    .filter(values => values.length === 4 && values.every(Number.isFinite))
    .map(([x0, x1, y0, y1]) => ({ x0: x0!, x1: x1!, y0: y0!, y1: y1! })) : null

  /** The focus box's left edge in slot fractions (0 when the scene has the whole slot). */
  const boxLeft = () => camera.view?.enabled ? -camera.view.offsetX / Math.max(1, camera.view.width) : 0
  const currentView = () => camera.view?.enabled ? `${camera.view.offsetX}:${camera.view.offsetY}:${camera.view.width}:${camera.view.height}:${camera.view.fullWidth}` : ''

  function layout() {
    version = mwmKeepOut.version
    viewKey = currentView()
    aimCamera()
    const fx = boxLeft()
    const eye = camera.getWorldDirection(hit)
    const rise = -eye.y
    // Text left of the focus box is already clear: the frame keeps the whole rig inside the box.
    const safe = (captureRects ?? mwmKeepOut.rects).filter(r => r.x1 > fx + 0.001).reduce((zones, r) => {
      floorAt(r.x0, r.y0, topLeft)
      floorAt(r.x1, r.y1, bottomRight)
      // Inflate the projected rectangle by Makey's reach around his floor mark (FLOOR holds marks).
      const keep = { left: topLeft.x - REACH_X, right: bottomRight.x + REACH_X,
        back: topLeft.z - 0.060 / rise, front: bottomRight.z + 0.350 / rise }
      return zones.flatMap(zone => cut(zone, keep))
    }, [FLOOR])
    const area = (b: Floor) => (b.right - b.left) * (b.front - b.back)
    const next = safe.reduce<Floor | null>((best, b) => !best || area(b) > area(best) ? b : best, null)
    hasRoom = Boolean(next)
    if (next) {
      floor = next
      const x = clamp(0, floor.left + 0.36, floor.right - 0.085)
      const z = clamp(0, floor.back - 0.087, floor.front - 0.167)
      world.position.set(x, 0, z)
      bench.position.set(x + BENCH.x, 0, z)
      tray.position.set(x + TRAY_X, 0, z + TRAY_Z)
      Object.assign(park, { x: x - 0.158, z: z + 0.163 })
      Object.assign(station, { x: x + 0.060, z: z + 0.121 })
      for (const part of parts) {
        part.source.copy(part.onTray).add(tray.position)
        part.pickup.x = part.source.x - 0.047
        part.pickup.z = clamp(part.source.z + 0.113, z + 0.087, z + 0.167)
      }
    }
    // The booth wall starts at the focus box's left edge, so whatever stands left of the box
    // (the copy) is on plain floor; a scene with the whole slot runs the wall past the left edge.
    let left = -6
    if (fx > 0) {
      backWall.constant = -(WALL_Z + world.position.z)
      ray.setFromCamera(ndc.set(2 * (fx + 0.006) - 1, 0), camera)
      if (ray.ray.intersectPlane(backWall, hit)) left = Math.min(hit.x - world.position.x, -0.40)
    }
    if (Math.abs(left - wallLeft) > 1e-4) {
      disposeGeometries(wall)
      wall.removeFromParent()
      wall = heroWall(m, left)
      wallLeft = left
      world.add(wall)
    }
    visit = target = rest = null
    prev = time
    bot.sk.root.visible = bot.shadow.visible = bench.visible = tray.visible = hasRoom
    sample()
    bot.reset()
    draw(time)
  }

  const right = new THREE.Vector3(), upward = new THREE.Vector3()
  let boxW = ctx.width, boxH = ctx.height
  /**
   * Frame the work for the box (camera-plane units: x right, y up): the tray to the bench's end,
   * the floor in front to the bin shelf. With a focus box (desktop) the whole rig stays inside it,
   * with room to spare on the left, and a wide box gives its extra width to the room on the right.
   * With the whole slot (phones, tablets) a square or tall frame lets the tray run off the left
   * edge, so Makey stays big.
   */
  function aimCamera() {
    const aspect = boxW / Math.max(1, boxH)
    const tight = boxLeft() === 0 && aspect < 1.1
    const left = tight ? -0.32 : -0.50
    const span = (tight ? 0.46 : 0.58) - left
    const height = Math.max(tight ? 0.6 : 0.70, span / aspect)
    const cx = left + height * aspect / 2
    const cy = Math.min(-0.13 + height / 2, 0.24)
    right.set(EYE.z, 0, -EYE.x).normalize()
    upward.crossVectors(EYE, right)
    const look = right.multiplyScalar(cx).addScaledVector(upward, cy)
    camera.position.copy(look).addScaledVector(EYE, 4)
    camera.lookAt(look)
    camera.updateMatrixWorld()
    fitOrtho(camera, boxW, boxH, height)
  }

  function resize(w: number, h: number) {
    boxW = w
    boxH = h
    layout()
  }

  const route: WalkPath = (t, out) => {
    t = cycle(t, PERIOD)
    if (t < BUILD_TIME) {
      const i = Math.floor(t / BEAT), beat = t - i * BEAT
      const pickup = parts[i]!.pickup
      if (beat < WALK) {
        const u = ease(beat / PICK)
        blendMark(i ? station : park, pickup, u, out)
        out.yaw = mix(out.yaw, -0.70, Math.sin(Math.PI * u))
      }
      else {
        const u = ease((beat - WALK) / (ARRIVE - WALK))
        blendMark(pickup, station, u, out)
        out.yaw = mix(out.yaw, 0.42, Math.sin(Math.PI * u))
      }
    }
    else blendMark(station, park, ease((t - RESET) / (PERIOD - RESET - 0.1)), out)
  }
  const walk = footsteps(route)
  const guide: WalkPath = (t, out) => {
    const v = visit!
    const u = ease(t / v.travel) - ease((t - v.travel - 1.7) / v.travel)
    out.x = mix(v.from.x, v.goal.x, u)
    out.z = mix(v.from.z, v.goal.z, u)
    out.yaw = mix(v.from.yaw, clamp(Math.atan2(v.goal.x - v.from.x, Math.abs(v.goal.z - v.from.z) + 0.11), -1, 1), u)
  }
  const greetWalk = footsteps(guide)
  const gaitWeight = (age: number, duration: number) => ease(age / 0.22) * ease((duration - age) / 0.22)

  const strikeDirection = new THREE.Vector3(0.86, -0.25, -0.10).normalize()
  const up = new THREE.Vector3(0, 1, 0), swingAxis = new THREE.Vector3(0, 0, 1)
  const work = new THREE.Vector3(), toolTarget = new THREE.Vector3(), toolDirection = new THREE.Vector3()
  const shoulder = new THREE.Vector3()
  const hammerContact = (beat: number) => {
    const u = (beat - SEAT) % 0.8
    return ease((u - 0.10) / 0.16) * (1 - ease((u - 0.34) / 0.21))
  }
  /** The iron dabs: down on the joint, hold, lift (1 per 0.72 s). */
  const ironContact = (beat: number) => {
    const u = (beat - SEAT - 0.1) % 0.72
    return beat < SEAT + 0.1 ? 0 : ease(u / 0.14) * (1 - ease((u - 0.46) / 0.16))
  }
  /** Where part i is worked, in world space, and the tool's working direction there. */
  function workPoint(i: number, out: THREE.Vector3, dir: THREE.Vector3) {
    const [x, y, z] = WORK[i]!.at
    build.localToWorld(out.set(x, HERO_WORKTOP + y, z))
    if (WORK[i]!.tool === 'hammer') return dir.copy(strikeDirection)
    // Iron and screwdriver point from Makey's shoulder to the work, tipped down.
    shoulder.set(station.x, 0.215, station.z)
    dir.subVectors(out, shoulder).normalize()
    dir.y -= WORK[i]!.tool === 'driver' ? 1.1 : 0.55
    return dir.normalize()
  }

  const shoulderTarget = new THREE.Vector3(), bodyAngles = new THREE.Euler(0, 0, 0, 'YXZ')
  const bodyRotation = new THREE.Quaternion()
  function reach(p: MakeyPose, at: THREE.Vector3, weight: number) {
    p.y -= Math.max(0, p.y + ARM.shoulderY - at.y - 0.082) * weight
    bodyRotation.setFromEuler(bodyAngles.set(p.pitch, p.yaw, p.roll)).invert()
    const d = shoulderTarget.set(at.x - p.x, at.y - p.y, at.z - p.z).applyQuaternion(bodyRotation)
    d.x -= ARM.shoulderX
    d.y -= ARM.shoulderY
    // Shoulder roll and pitch place the two-link arm in the plane of the target.
    const fore = ARM.fore + GRASP
    const elbow = -Math.acos(clamp((d.lengthSq() - ARM.upper ** 2 - fore ** 2) / (2 * ARM.upper * fore), -1, 1))
    const down = ARM.upper + fore * Math.cos(elbow)
    const roll = Math.asin(clamp(d.x / down, 0, 1))
    const pitch = Math.atan2(-d.z, -d.y) - Math.atan2(fore * Math.sin(elbow), down * Math.cos(roll))
    for (const [i, angle] of [pitch, roll, elbow, 0, 0].entries()) {
      const [min, max] = FACEPALM_LIMITS[i]!
      p.q[ARM_L + i] = mix(p.q[ARM_L + i]!, clamp(angle, min, max), weight)
    }
    p.neckPitch = mix(p.neckPitch, -0.24, weight)
  }

  function holdPart(p: MakeyPose, beat: number) {
    const carry = ease((beat - GRIP) / 0.22) * (1 - ease((beat - RELEASE) / (SEAT - RELEASE)))
    if (carry) actPose('unbox', 1.32, p, carry)
  }

  function sample() {
    const p = bot.cur
    if (visit) {
      const { time: age, travel } = visit
      guide(age, mark)
      stand(p, mark.x, mark.z, mark.yaw)
      greetWalk(age, p, gaitWeight(age, travel) + gaitWeight(age - travel - 1.7, travel))
      if (time < BUILD_TIME) holdPart(p, time % BEAT)
      if (age >= travel && age <= travel + 1.7) {
        const look = Math.sin(Math.PI * (age - travel) / 1.7)
        p.neckYaw = -p.yaw * look
        p.neckPitch = 0.13 * look
        actPose('wave', age - travel, p, 1, -1)
      }
      lerpPose(fromPose, p, Math.min(ease(age / 0.24), ease((2 * travel + 1.7 - age) / 0.24)), p)
      return
    }
    route(time, mark)
    stand(p, mark.x, mark.z, mark.yaw, TAU * time / PERIOD)
    if (time < BUILD_TIME) {
      const i = Math.floor(time / BEAT), beat = time - i * BEAT
      walk(time, p, gaitWeight(beat, PICK) + gaitWeight(beat - WALK, ARRIVE - WALK))
      holdPart(p, beat)
      const pickup = ease((beat - PICK) / (GRIP - PICK)) * (1 - ease((beat - GRIP) / (WALK - GRIP)))
      if (pickup) reach(p, parts[i]!.source, pickup)
      if (beat >= SEAT) {
        const weight = gaitWeight(beat - SEAT, BEAT - SEAT)
        const tool = WORK[i]!.tool
        workPoint(i, work, toolDirection)
        if (tool === 'hammer') {
          actPose('hammer', 0.1 + beat - SEAT, p, weight)
          toolTarget.copy(work).addScaledVector(toolDirection, -HAMMER_HEAD)
          toolTarget.y += 0.025 * (1 - hammerContact(beat))
        }
        else {
          const tip = tool === 'iron' ? IRON_TIP : DRIVER_TIP
          toolTarget.copy(work).addScaledVector(toolDirection, -tip)
          toolTarget.y += tool === 'iron' ? 0.012 * (1 - ironContact(beat)) : 0.002 * Math.sin(TAU * (beat - SEAT) / 0.5)
        }
        reach(p, toolTarget, weight)
      }
    }
    else if (time < DRIVE) actPose('point', time - POWER, p, gaitWeight(time - POWER, DRIVE - POWER))
    else if (time >= CHEER && time < CHEER + 1.6) cheer(time - CHEER, p)
    else if (time >= RESET) walk(time, p, gaitWeight(time - RESET, PERIOD - RESET - 0.1))
    // Makey watches the robot roll.
    if (time >= DRIVE && time < RESET) p.neckYaw = mix(p.neckYaw, -0.5 * driven(time) / DRIVE_DIST, 0.8)
  }

  const installed = new THREE.Vector3(), hand = new THREE.Vector3()
  const handRotation = new THREE.Quaternion(), level = new THREE.Quaternion(), spin = new THREE.Quaternion()
  const puffMatrix = new THREE.Matrix4(), puffAt = new THREE.Vector3(), puffScale = new THREE.Vector3(), noTurn = new THREE.Quaternion()
  function aim(tool: THREE.Object3D, dir: THREE.Vector3, twist: number) {
    level.setFromUnitVectors(up, dir)
    spin.setFromAxisAngle(up, twist)
    tool.quaternion.copy(wrist.getWorldQuaternion(handRotation).invert()).multiply(level).multiply(spin)
  }
  function draw(t: number) {
    const active = Math.floor(t / BEAT), beat = t % BEAT
    const reset = t >= RESET
    const packed = t >= RESET + 0.32
    const scale = reset ? (packed ? ease((t - RESET - 0.32) / 0.42) : 1 - ease((t - RESET) / 0.32)) : 1
    const rolled = driven(t)
    build.position.x = MOUNT_X + rolled
    for (const [i, { mesh, onTray, installed: onBench, wheel }] of parts.entries()) {
      mesh.scale.setScalar(scale)
      mesh.visible = hasRoom
      if (!packed && (i < active || (i === active && beat >= SEAT))) {
        if (mesh.parent !== build) build.add(mesh)
        mesh.position.copy(onBench)
        mesh.rotation.set(0, wheel ? Math.PI / 2 : i === 5 ? headYaw(t) : 0, wheel ? rolled / WHEEL_R : 0, 'YXZ')
      }
      else if (i === active && beat >= GRIP && beat < RELEASE) {
        if (mesh.parent !== grip) grip.add(mesh)
        mesh.position.set(0, 0, 0)
        // Keep the part level as the wrist tilts under it.
        mesh.quaternion.copy(grip.getWorldQuaternion(handRotation).invert())
        if (wheel) {
          level.setFromEuler(bodyAngles.set(-Math.PI / 2 * (1 - ease((beat - GRIP) / 0.22)), 0, 0))
          mesh.quaternion.multiply(level)
        }
      }
      else if (i === active && beat >= RELEASE && beat < SEAT) {
        if (mesh.parent !== scene) scene.add(mesh)
        const u = ease((beat - RELEASE) / (SEAT - RELEASE))
        build.localToWorld(installed.copy(onBench))
        grip.getWorldPosition(hand)
        mesh.rotation.set(0, 0, 0)
        level.setFromEuler(bodyAngles.set(0, BUILD_YAW + (wheel ? Math.PI / 2 : 0), 0))
        mesh.quaternion.slerp(level, u)
        mesh.position.lerpVectors(hand, installed, u)
        // Approach the mount from above, including the wheel's full swept radius.
        const bottom = wheel ? 0.040 : i === 0 ? 0.039 : 0.023
        mesh.position.y = Math.max(mesh.position.y, HERO_WORKTOP + bottom + 0.001 * (1 - u))
      }
      else {
        if (mesh.parent !== tray) tray.add(mesh)
        mesh.position.copy(onTray)
        mesh.rotation.set(wheel ? -Math.PI / 2 : 0, 0, 0)
      }
    }
    led.visible = parts[3]!.mesh.parent === build && (t < BUILD_TIME ? Math.floor(t * 4) % 3 !== 0 : Math.floor(t * 9) % 2 === 0)

    const working = hasRoom && !visit && t < BUILD_TIME && beat >= SEAT + 0.085 && beat < BEAT - 0.11
    const kind = WORK[Math.min(active, 5)]!.tool
    for (const [name, tool] of Object.entries(tools) as [Tool, THREE.Group][]) {
      tool.visible = working && name === kind
      if (!tool.visible) tool.quaternion.identity()
    }
    let smoke = 0
    if (working) {
      workPoint(active, work, toolDirection)
      if (kind === 'hammer') {
        toolDirection.applyAxisAngle(swingAxis, 0.95 * (1 - hammerContact(beat)))
        aim(tools.hammer, toolDirection, 0)
      }
      else aim(tools[kind], toolDirection, kind === 'driver' ? TAU * 1.6 * (beat - SEAT) : 0)
      if (kind === 'iron') {
        // Flux smoke: a puff leaves the joint with each dab, rises and swells.
        for (let k = 0; k < PUFFS; k++) {
          const age = beat - (SEAT + 0.2 + k * 0.19)
          if (age < 0 || age > 0.75) continue
          const s = 0.0035 + 0.011 * age
          puffAt.set(work.x + 0.012 * Math.sin(1.9 * k + 4 * age), work.y + 0.01 + 0.075 * age, work.z + 0.008 * Math.cos(2.3 * k))
          puffs.setMatrixAt(smoke++, puffMatrix.compose(puffAt, noTurn, puffScale.setScalar(s)))
        }
      }
    }
    puffs.count = smoke
    puffs.visible = smoke > 0
    puffs.instanceMatrix.needsUpdate = true
    // The printer runs on its own: rastering over today's print.
    carriage.position.set(PRINTER.x - 0.02 + 0.04 * tri(24 * t / PERIOD), PRINTER.rail, PRINTER.z - 0.003 + 0.02 * (tri(2 * t / PERIOD) - 0.5))
  }

  function select(point: Point) {
    if (!hasRoom || paused || ctx.posterMode) return
    target = {
      x: THREE.MathUtils.clamp(point.x, floor.left, floor.right),
      z: THREE.MathUtils.clamp(point.z, Math.min(floor.front, tray.position.z + 0.116), floor.front),
    }
  }

  function pointer(p: SlotPointer) {
    if (ctx.posterMode || paused) return
    const fx = (p.ndc.x + 1) / 2, fy = (1 - p.ndc.y) / 2
    const inSlot = fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1
    const overText = mwmKeepOut.rects.some(r => fx >= r.x0 && fx <= r.x1 && fy >= r.y0 && fy <= r.y1)
    if (!inSlot || overText || fx < boxLeft() || p.kind === 'leave' || p.kind === 'down' || p.buttons) { rest = null; return }
    if (p.kind === 'tap') {
      rest = null
      ray.setFromCamera(ndc.set(p.ndc.x, p.ndc.y), camera)
      if (ray.ray.intersectPlane(ground, hit)) select(hit)
    }
    else if (p.kind === 'move' && !ctx.coarse && (!rest || Math.hypot(p.x - rest.x, p.y - rest.y) > 3)) {
      rest = { x: p.x, y: p.y, ndc: p.ndc, age: 0 }
    }
  }

  /** The keep-out rects or the focus box moved (the stage sets the view offset after resize). */
  const stale = () => (mwmKeepOut.version !== version && !captureRects) || currentView() !== viewKey

  resize(ctx.width, ctx.height)
  return {
    scene, camera, resize, pointer,
    frame(alpha) {
      if (stale()) layout()
      bot.frame(alpha)
      const t = prev > time ? cycle(mix(prev, time + PERIOD, alpha), PERIOD) : mix(prev, time, alpha)
      draw(t)
    },
    step(dt) {
      if (stale()) layout()
      if (ctx.posterMode || paused || !hasRoom) return
      bot.advance()
      prev = time
      if (rest && rest.age < 1.2 && (rest.age += dt) >= 1.2) {
        ray.setFromCamera(ndc.set(rest.ndc.x, rest.ndc.y), camera)
        if (ray.ray.intersectPlane(ground, hit)) select(hit)
      }
      const beat = time % BEAT
      const seating = time < BUILD_TIME && beat >= RELEASE - dt && beat < SEAT
      if (!visit && target && !seating) {
        copyPose(bot.cur, fromPose)
        visit = { from: { x: fromPose.x, z: fromPose.z, yaw: fromPose.yaw }, goal: target, time: 0,
          travel: Math.max(0.45, Math.hypot(target.x - fromPose.x, target.z - fromPose.z) / 0.105) }
        target = null
      }
      if (visit) {
        visit.time += dt
        if (visit.time >= 2 * visit.travel + 1.7) visit = null
      }
      else time = cycle(time + dt, PERIOD)
      sample()
    },
    setPaused(value) {
      paused = value
      prev = time
      bot.reset()
      draw(time)
      rest = target = null
    },
    action(name) {
      if (name !== 'greet' || paused || ctx.posterMode || !hasRoom) return null
      select({ x: (floor.left + floor.right) / 2, z: mix(floor.back, floor.front, 0.78) })
      return 'Makey will come over to wave.'
    },
    dispose() {
      scene.add(...Object.values(tools), ...parts.map(({ mesh }) => mesh))
      field.dispose()
      ledMat.dispose()
      hotMat.dispose()
      puffMat.dispose()
      puffs.geometry.dispose()
      puffs.dispose()
      bot.dispose()
    },
  }
}
export default create
