import * as THREE from 'three'
import { fitOrtho } from '../../core/kit'
import { mwmKeepOut, type ScreenRect } from '../../core/signal'
import type { SceneFactory, SlotPointer } from '../../core/stage'
import { buildField } from '../../robots/arena/arena'
import { actPose } from '../../robots/makey/acts'
import { FACEPALM_LIMITS } from '../../robots/makey/facepalm'
import { ARM_L, copyPose, lerpPose, newPose, type MakeyPose } from '../../robots/makey/gait'
import { ARM } from '../../robots/makey/ik'
import { actor, blocking, cheer, cycle, ease, footsteps, studio, TAU, waveAngle, type Mark, type WalkPath } from './shared'
import { hammer, heroBattery, heroBoard, heroChassis, heroPartsTray, heroServo, heroWheel, heroWorkbench, HERO_TRAY_TOP, HERO_WORKTOP } from './props'

const BEAT = 4.2
const BUILD_TIME = 6 * BEAT
const TEST_TIME = 1.2
const CHEER = BUILD_TIME + TEST_TIME
const RESET = CHEER + 1.6
const PERIOD = 29.4
const PICK = 1.12, GRIP = 1.48, WALK = 1.70, ARRIVE = 2.96, RELEASE = 3.22, SEAT = 3.55
const POSTER_T = 3 * BEAT + 2.45
const FLOOR = { left: -0.45, right: 0.46, back: 0.075, front: 0.253 }
const TRAY_X = -0.249, TRAY_Z = 0.033, BENCH_X = 0.206, BENCH_Z = 0.012
const BENCH_YAW = -0.40
const GRASP = 0.015
const HAMMER_HEAD = 0.088
const mix = THREE.MathUtils.lerp
const clamp = THREE.MathUtils.clamp

type Floor = typeof FLOOR
type Point = { x: number, z: number }
type Coordinates = [number, number, number]
type Visit = { from: Mark, goal: Point, time: number, travel: number }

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

const create: SceneFactory = (ctx) => {
  const { scene, camera } = studio(ctx)
  const m = ctx.materials
  const field = buildField()
  scene.add(field.mesh)
  const bench = heroWorkbench(m), tray = heroPartsTray(m)
  const build = new THREE.Group()
  build.name = 'hero-build'
  build.rotation.y = BENCH_YAW
  bench.add(build)
  scene.add(bench, tray)

  const bot = actor(scene, ctx)
  const stand = blocking(2727)
  const wrist = bot.sk.arms[0]!.wrist
  const grip = new THREE.Group()
  grip.name = 'hero-grip'
  grip.position.y = -GRASP
  wrist.add(grip)
  const tool = hammer(m)
  tool.position.y = -GRASP
  wrist.add(tool)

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
  const hit = new THREE.Vector3(), topLeft = new THREE.Vector3(), bottomRight = new THREE.Vector3()
  const floorAt = (x: number, y: number, out: THREE.Vector3) => {
    ray.setFromCamera(ndc.set(2 * x - 1, 1 - 2 * y), camera)
    return ray.ray.intersectPlane(ground, out)
  }
  let floor = FLOOR
  let hasRoom = true
  let version = -1, time = POSTER_T, prev = time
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

  function layout() {
    version = mwmKeepOut.version
    const eye = camera.getWorldDirection(hit)
    const rise = -eye.y
    const safe = (captureRects ?? mwmKeepOut.rects).reduce((zones, r) => {
      floorAt(r.x0, r.y0, topLeft)
      floorAt(r.x1, r.y1, bottomRight)
      // Inflate the projected rectangle for the moving rig around its floor mark.
      const wall = { left: topLeft.x - 0.177, right: bottomRight.x + 0.177,
        back: topLeft.z - 0.060 / rise, front: bottomRight.z + 0.350 / rise }
      return zones.flatMap(zone => cut(zone, wall))
    }, [FLOOR])
    const area = (b: Floor) => (b.right - b.left) * (b.front - b.back)
    const next = safe.reduce<Floor | null>((best, b) => !best || area(b) > area(best) ? b : best, null)
    hasRoom = Boolean(next)
    if (next) {
      floor = next
      const x = clamp(0, floor.left + 0.405, floor.right - 0.085)
      const z = clamp(0, floor.back - 0.087, floor.front - 0.167)
      bench.position.set(x + BENCH_X, 0, z + BENCH_Z)
      tray.position.set(x + TRAY_X, 0, z + TRAY_Z)
      Object.assign(park, { x: x - 0.158, z: z + 0.163 })
      Object.assign(station, { x: x + 0.060, z: z + 0.121 })
      for (const part of parts) {
        part.source.copy(part.onTray).add(tray.position)
        part.pickup.x = part.source.x - 0.047
        part.pickup.z = clamp(part.source.z + 0.113, z + 0.087, z + 0.167)
      }
    }
    visit = target = rest = null
    prev = time
    bot.sk.root.visible = bot.shadow.visible = bench.visible = tray.visible = hasRoom
    sample()
    bot.reset()
    draw(time)
  }

  function resize(w: number, h: number) {
    const wide = w / h > 1.6
    const aim = wide ? 0.250 : 0.125
    camera.position.set(0, aim + 1, 1.65)
    camera.lookAt(0, aim, 0)
    camera.updateMatrixWorld()
    fitOrtho(camera, w, h, Math.max(wide ? 0.746 : 0.99, 1.06 * h / w))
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
  const hammerTarget = new THREE.Vector3(), swingDirection = new THREE.Vector3()
  const contact = (beat: number) => ease((beat - SEAT - 0.10) / 0.16) * (1 - ease((beat - SEAT - 0.34) / 0.21))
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
        actPose('hammer', 0.1 + beat - SEAT, p, weight)
        const fastenerY = i < 3 ? 0.060 : i < 5 ? 0.073 : 0.133
        const fastenerZ = i < 3 ? 0.038 : i < 5 ? 0.025 : -0.010
        build.localToWorld(hammerTarget.set(0.012, HERO_WORKTOP + fastenerY, fastenerZ))
        hammerTarget.addScaledVector(strikeDirection, -HAMMER_HEAD)
        hammerTarget.y += 0.025 * (1 - contact(beat))
        reach(p, hammerTarget, weight)
      }
    }
    else if (time < CHEER) actPose('nod', time - BUILD_TIME, p, gaitWeight(time - BUILD_TIME, TEST_TIME))
    else if (time < RESET) cheer(time - CHEER, p)
    else walk(time, p, gaitWeight(time - RESET, PERIOD - RESET - 0.1))
  }

  const installed = new THREE.Vector3(), hand = new THREE.Vector3()
  const handRotation = new THREE.Quaternion(), level = new THREE.Quaternion()
  function draw(t: number) {
    const active = Math.floor(t / BEAT), beat = t % BEAT
    const reset = t >= RESET
    const packed = t >= RESET + 0.32
    const scale = reset ? (packed ? ease((t - RESET - 0.32) / 0.42) : 1 - ease((t - RESET) / 0.32)) : 1
    const test = ease((t - BUILD_TIME) / TEST_TIME)
    for (const [i, { mesh, onTray, installed: onBench, wheel }] of parts.entries()) {
      mesh.scale.setScalar(scale)
      mesh.visible = hasRoom
      if (!packed && (i < active || (i === active && beat >= SEAT))) {
        if (mesh.parent !== build) build.add(mesh)
        mesh.position.copy(onBench)
        mesh.rotation.set(0, wheel ? Math.PI / 2 : 0, wheel ? TAU * 2 * test : 0, 'YXZ')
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
        level.setFromEuler(bodyAngles.set(0, BENCH_YAW + (wheel ? Math.PI / 2 : 0), 0))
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
    tool.visible = hasRoom && !visit && t < BUILD_TIME && beat >= SEAT + 0.085 && beat < BEAT - 0.11
    if (tool.visible) {
      swingDirection.copy(strikeDirection).applyAxisAngle(swingAxis, 0.95 * (1 - contact(beat)))
      level.setFromUnitVectors(up, swingDirection)
      tool.quaternion.copy(wrist.getWorldQuaternion(handRotation).invert()).multiply(level)
    }
    else tool.quaternion.identity()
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
    if (!inSlot || overText || p.kind === 'leave' || p.kind === 'down' || p.buttons) { rest = null; return }
    if (p.kind === 'tap') {
      rest = null
      ray.setFromCamera(ndc.set(p.ndc.x, p.ndc.y), camera)
      if (ray.ray.intersectPlane(ground, hit)) select(hit)
    }
    else if (p.kind === 'move' && !ctx.coarse && (!rest || Math.hypot(p.x - rest.x, p.y - rest.y) > 3)) {
      rest = { x: p.x, y: p.y, ndc: p.ndc, age: 0 }
    }
  }

  resize(ctx.width, ctx.height)
  return {
    scene, camera, resize, pointer,
    frame(alpha) {
      if (mwmKeepOut.version !== version && !captureRects) layout()
      bot.frame(alpha)
      const t = prev > time ? cycle(mix(prev, time + PERIOD, alpha), PERIOD) : mix(prev, time, alpha)
      draw(t)
    },
    step(dt) {
      if (mwmKeepOut.version !== version && !captureRects) layout()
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
      scene.add(tool, ...parts.map(({ mesh }) => mesh))
      field.dispose()
      ledMat.dispose()
      bot.dispose()
    },
  }
}
export default create
