<script setup lang="ts">
import type { KeralaDistrict } from '~~/shared/mwm/places'
import { COASTLINE, DISTRICT_SHAPES, LAKES, RIVERS, clusterGrid, districtNear, dotInDistrict, parsePoints, type Cluster } from '~~/shared/mwm/districtShapes'
import { useMapCamera, type Box, type Camera, type HintKind } from '~/modules/mwm/composables/useMapCamera'
import MapMinimap from '~/modules/mwm/components/map/MapMinimap.vue'

/** What an approved event dot knows about its event (all from `toPublicEvent()`). */
export interface MapEventInfo {
  id: string
  title: string
  when: string
  datetime: string
  type: string
  venue: string
  mapsLink: string
}

/** One switchable set of dots. Each point is drawn at its seeded spot inside its district. */
export interface MapLayer {
  id: string
  label: string
  /** CSS class for the dot style: approved | pending | maker | build. */
  kind: 'approved' | 'pending' | 'maker' | 'build'
  points: { seed: string, district: KeralaDistrict, event?: MapEventInfo }[]
}

/** What the camera shows right now (sent throttled while it moves, and once it settles). */
export interface MapView {
  /** Ids of approved events whose dot is in view. */
  events: string[]
  counts: Record<MapLayer['kind'], number>
  districts: KeralaDistrict[]
}

const props = withDefaults(defineProps<{
  layers: MapLayer[]
  selected: KeralaDistrict | null
  loading?: boolean
  /** The event whose card is open: its dot is never clustered, and the camera flies to it. */
  activeEvent?: string | null
  /** The event hovered or focused in the list: its dot (or cluster) lights up. */
  hotEvent?: string | null
  /** Stage px along the bottom covered by the bottom sheet (0 when the list is docked). */
  cover?: number
}>(), { activeEvent: null, hotEvent: null, cover: 0 })
const emit = defineEmits<{
  select: [district: KeralaDistrict | null]
  open: [id: string | null]
  hover: [id: string | null]
  view: [view: MapView]
}>()

const { state: motion } = useMotion()
const still = () => motion.value !== 'running'

// ---------- geometry ----------
const WORLD: Box = { x0: 0, y0: 0, x1: 278, y1: 580 }
/** Roughly 0.96 km per map unit (Kasaragod to Parassala is ~525 km on the ground, ~547 units here). */
const KM_PER_UNIT = 0.96
const shapes = DISTRICT_SHAPES.map(({ name, points, anchor }, i) => {
  const poly = parsePoints(points)
  const xs = poly.map(p => p[0])
  const ys = poly.map(p => p[1])
  const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
  const radius = Math.max(...poly.map(([x, y]) => Math.hypot(x - anchor[0], y - anchor[1])))
  return { name: name as KeralaDistrict, points, anchor: anchor as readonly number[], box, radius, i }
})
const shapeOf = new Map(shapes.map(s => [s.name, s]))
const label = (d: KeralaDistrict) => d === 'Elsewhere' ? 'Outside Kerala' : d
/** Names for water, shown only when zoomed in close (level of detail). */
const WATER_LABELS = [
  { name: 'Vembanad', x: 147, y: 372, rotate: 78 },
  { name: 'Periyar', x: 205, y: 322, rotate: 32 },
  { name: 'Bharathapuzha', x: 160, y: 224, rotate: -8 },
  { name: 'Pamba', x: 196, y: 418, rotate: 10 },
  { name: 'Ashtamudi', x: 178, y: 495, rotate: 0 },
]

// ---------- data ----------
const counts = computed(() => {
  const byDistrict = new Map<KeralaDistrict, number>()
  for (const layer of props.layers) {
    for (const point of layer.points) byDistrict.set(point.district, (byDistrict.get(point.district) ?? 0) + 1)
  }
  return byDistrict
})
/** layer id -> district -> count, for the tooltips and the selected-district caption. */
const layerCounts = computed(() => new Map(props.layers.map((layer) => {
  const m = new Map<KeralaDistrict, number>()
  for (const p of layer.points) m.set(p.district, (m.get(p.district) ?? 0) + 1)
  return [layer.id, m]
})))
const band = (count: number) => count === 0 ? 'paper' : count < 5 ? 'light' : 'strong'

interface Dot { key: string, x: number, y: number, kind: MapLayer['kind'], layer: string, layerLabel: string, district: KeralaDistrict, event?: MapEventInfo }
const dots = computed<Dot[]>(() => props.loading
  ? []
  : props.layers.flatMap(layer => layer.points.flatMap((point, i) => {
      const spot = dotInDistrict(point.district, `${layer.id}:${point.seed}`)
      return spot
        ? [{ ...spot, key: `${layer.id}-${point.seed}-${i}`, kind: layer.kind, layer: layer.id, layerLabel: layer.label, district: point.district, event: point.event }]
        : []
    })))
const RADIUS = { approved: 4.6, pending: 4.2, build: 3.6, maker: 3 } as const
const LEGEND = { approved: 'Events', pending: 'In review', maker: 'Makers', build: 'Builds' } as const
const KINDS = ['approved', 'pending', 'maker', 'build'] as const

const trayDots = computed(() => props.layers.flatMap(layer => layer.points
  .filter(point => point.district === 'Elsewhere')
  .map((point, i) => ({ key: `${layer.id}-${point.seed}-${i}`, kind: layer.kind }))))

const caption = computed(() => {
  const d = props.selected
  if (!d) return null
  const parts = props.layers.map((layer) => {
    const n = layerCounts.value.get(layer.id)?.get(d) ?? 0
    return { id: layer.id, kind: layer.kind, text: `${n} ${short(layer.kind, n)}` }
  })
  return { name: label(d), parts }
})
function short(kind: MapLayer['kind'], n: number) {
  const one = n === 1
  return kind === 'approved' ? (one ? 'event' : 'events') : kind === 'pending' ? 'in review' : kind === 'maker' ? (one ? 'maker' : 'makers') : (one ? 'build' : 'builds')
}

const summary = computed(() => {
  const parts = props.layers.map(layer => `${layer.points.length} ${layer.label.toLowerCase()}`)
  return `Interactive map of Kerala showing ${parts.join(', ') || 'no layers'}.`
})

// ---------- clustering ----------
/**
 * Dots closer than CELL_PX on screen merge into a numbered bubble. The grid lives in world units and
 * depends only on the zoom STEP (half powers of two), so panning never re-clusters; a step change is
 * applied once the camera settles (or after a long gesture), then the dots slide out of their bubble.
 */
const CELL_PX = 56
const STEP_ALL = 6 // from ~6.7x every dot is drawn on its own
const rem = ref(1)
const step = ref(0)
const baseK = ref(0)
const stepOf = (z: number) => Math.max(0, Math.min(STEP_ALL, Math.round(Math.log2(z) * 2)))

type Item = Cluster<Dot>
const items = computed<Item[]>(() => {
  const all = dots.value
  const active = props.activeEvent
  if (!baseK.value || step.value >= STEP_ALL) return all.map(d => ({ key: d.key, x: d.x, y: d.y, members: [d] }))
  const cell = CELL_PX * rem.value / (baseK.value * 2 ** (step.value / 2))
  const loose = active ? all.filter(d => d.event?.id === active) : []
  const grouped = clusterGrid(loose.length ? all.filter(d => d.event?.id !== active) : all, cell)
  return [...grouped, ...loose.map(d => ({ key: d.key, x: d.x, y: d.y, members: [d] }))]
})
// Events draw on top and are the only focusable single dots; bubbles sit above everything.
const ORDER = { maker: 0, build: 1, pending: 2, approved: 3 } as const
const plainItems = computed(() => items.value.filter(i => i.members.length === 1 && !i.members[0]!.event)
  .sort((a, b) => ORDER[a.members[0]!.kind] - ORDER[b.members[0]!.kind]))
const eventItems = computed(() => items.value.filter(i => i.members.length === 1 && i.members[0]!.event))
const clusterItems = computed(() => items.value.filter(i => i.members.length > 1))
const itemByKey = computed(() => new Map(items.value.map(i => [i.key, i])))
const itemOfEvent = computed(() => {
  const m = new Map<string, string>()
  for (const it of items.value) for (const d of it.members) if (d.event) m.set(d.event.id, it.key)
  return m
})

/** A bubble: radius (screen px), the ring split by layer, and its words for screen readers. */
function bubble(c: Item) {
  const n = c.members.length
  const r = 12 + Math.min(9, Math.log2(n) * 2.4)
  const by = { approved: 0, pending: 0, maker: 0, build: 0 }
  for (const d of c.members) by[d.kind]++
  let at = 0
  const ring = KINDS.filter(k => by[k]).map((k) => {
    const len = by[k] / n * 100
    const seg = { kind: k, dash: `${Math.max(0.01, len - (by[k] === n ? 0 : 1.5)).toFixed(2)} ${(100 - len + (by[k] === n ? 0 : 1.5)).toFixed(2)}`, offset: (-at).toFixed(2) }
    at += len
    return seg
  })
  const words = KINDS.filter(k => by[k]).map(k => `${by[k]} ${short(k, by[k])}`).join(', ')
  const districts = [...new Set(c.members.map(d => label(d.district)))]
  return { n, r, ring, words, where: districts.length > 2 ? `${districts.slice(0, 2).join(', ')} and more` : districts.join(' and ') }
}
const bubbles = computed(() => new Map(clusterItems.value.map(c => [c.key, bubble(c)])))
const isDim = (it: Item) => !!props.selected && it.members.every(d => d.district !== props.selected)

// Dots slide out of the bubble they were in (and merging bubbles grow in) when the step changes.
let prevPos = new Map<string, { x: number, y: number }>()
watch(items, (list) => {
  const animate = !still() && prevPos.size > 0 && list.length < 2000
  const next = new Map<string, { x: number, y: number }>()
  const moves: { key: string, dx: number, dy: number, grow: boolean }[] = []
  for (const it of list) {
    let sx = 0
    let sy = 0
    let n = 0
    for (const m of it.members) {
      const p = prevPos.get(m.key)
      if (p) {
        sx += p.x
        sy += p.y
        n++
      }
      next.set(m.key, { x: it.x, y: it.y })
    }
    if (!animate || !n) continue
    const dx = sx / n - it.x
    const dy = sy / n - it.y
    const grow = it.members.length > 1 && !prevPos.has(it.key) && it.members.some(m => prevPos.get(m.key)?.x !== prevPos.get(it.members[0]!.key)?.x)
    if (Math.hypot(dx, dy) > 0.3 || grow) moves.push({ key: it.key, dx, dy, grow })
  }
  prevPos = next
  const root = camLayer.value
  if (!root || !moves.length) return
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'
  for (const m of moves.slice(0, 600)) {
    root.querySelector(`[data-key="${CSS.escape(m.key)}"] > .mover`)?.animate(
      [{ transform: `translate(${m.dx.toFixed(2)}px, ${m.dy.toFixed(2)}px) scale(${m.grow ? 0.6 : 1})`, opacity: 0.4 }, { transform: 'translate(0px, 0px) scale(1)', opacity: 1 }],
      { duration: 460, easing: ease },
    )
  }
  markAll()
}, { flush: 'post' })

// ---------- camera ----------
const stage = ref<HTMLElement | null>(null)
const camLayer = ref<SVGGElement | null>(null)
const readout = ref<HTMLElement | null>(null)
const scaleBar = ref<HTMLElement | null>(null)
const scaleText = ref<HTMLElement | null>(null)
const tipEl = ref<HTMLElement | null>(null)
const minimap = ref<InstanceType<typeof MapMinimap> | null>(null)
let lastInv = 0
let lastDot = 0
let lastBub = 0
let lastZoomText = ''
let lastScale = ''
let wantStep = 0
let wantK = 0
let wantSince = 0
let lastViewAt = 0

const camera = useMapCamera({
  stage,
  layer: camLayer,
  world: WORLD,
  pad: 14,
  maxZoom: 8,
  still,
  onFrame,
  onHint: showHint,
  onDoubleTap(sx, sy) {
    if (performance.now() - lastSelectAt < 500) return
    camera.zoomBy(2, sx, sy)
  },
})
const { zoomed, atMin, atMax, labels, moving } = camera
/** Water names: a second level of detail, closer in than the district names. */
const detail = ref(false)

function onFrame(cam: Camera, z: number) {
  const g = camLayer.value!
  const inv = 1 / cam.k
  // Dots stay a constant size on screen, a little smaller when zoomed out so dense districts don't blot.
  const dotScale = rem.value * (0.72 + 0.4 * Math.min(1, Math.log(z) / Math.log(4))) / cam.k
  const bubScale = rem.value / cam.k
  if (Math.abs(inv - lastInv) / inv > 0.004) {
    g.style.setProperty('--inv', inv.toFixed(5))
    lastInv = inv
  }
  if (Math.abs(dotScale - lastDot) / dotScale > 0.004) {
    g.style.setProperty('--dot-s', dotScale.toFixed(5))
    lastDot = dotScale
  }
  if (Math.abs(bubScale - lastBub) / bubScale > 0.004) {
    g.style.setProperty('--bub-s', bubScale.toFixed(5))
    lastBub = bubScale
  }
  if (detail.value !== z >= 3) detail.value = z >= 3
  const zText = `${z < 9.95 ? z.toFixed(1) : Math.round(z)}×`
  if (zText !== lastZoomText && readout.value) readout.value.textContent = lastZoomText = zText
  // A scale bar of a round distance, no longer than ~6rem.
  const kmPerPx = KM_PER_UNIT / cam.k
  const maxPx = 96 * rem.value
  const km = [1, 2, 5, 10, 20, 25, 50, 100, 200].filter(v => v / kmPerPx <= maxPx).pop() ?? 1
  const px = km / kmPerPx
  const sText = `${km} km`
  if (scaleBar.value) scaleBar.value.style.width = `${px.toFixed(1)}px`
  if (sText !== lastScale && scaleText.value) scaleText.value.textContent = lastScale = sText
  minimap.value?.setView(camera.viewRect())
  placeTip()

  // Clusters: note the wanted step; apply when settled, or once a long gesture has held a new step.
  const now = performance.now()
  const s = stepOf(z)
  const k0 = cam.k / z
  if (s !== wantStep || Math.abs(k0 - wantK) > 1e-6) {
    wantStep = s
    wantK = k0
    wantSince = now
  }
  if (!moving.value || now - wantSince > 350) applyStep()
  // The list follows the camera, throttled.
  if (now - lastViewAt > 220) computeView()
}
function applyStep() {
  if (step.value !== wantStep) step.value = wantStep
  if (baseK.value !== wantK) baseK.value = wantK
}
watch(moving, (m) => {
  if (m) return
  applyStep()
  computeView()
})

/** With the sheet half up, the key would crowd the little map that is left: it steps aside. */
const stageH = ref(0)
const crowded = computed(() => stageH.value > 0 && props.cover > stageH.value * 0.4)
function remeasure() {
  stageH.value = stage.value?.clientHeight ?? 0
  rem.value = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1
  lastDot = 0
  lastBub = 0
}

// ---------- what's in view ----------
let lastSig = ''
function computeView() {
  lastViewAt = performance.now()
  if (!camera.size.w) return
  const r = camera.viewRect()
  // The part under the bottom sheet does not count as in view.
  const y1 = r.y1 - props.cover / camera.cam.k
  const c = { approved: 0, pending: 0, maker: 0, build: 0 }
  const events: string[] = []
  const districts = new Set<KeralaDistrict>()
  for (const d of dots.value) {
    if (d.x < r.x0 || d.x > r.x1 || d.y < r.y0 || d.y > y1) continue
    c[d.kind]++
    districts.add(d.district)
    if (d.event) events.push(d.event.id)
  }
  const sig = `${events.join(',')}|${KINDS.map(k => c[k]).join(',')}|${[...districts].join(',')}`
  if (sig === lastSig) return
  lastSig = sig
  emit('view', { events, counts: c, districts: [...districts] })
  announceSoon(c.approved)
}
watch([dots, () => props.cover], () => nextTick(() => {
  lastSig = ''
  computeView()
}))

/** The polite live region speaks the count only after the camera has rested a moment. */
const spoken = ref('')
let speakTimer: ReturnType<typeof setTimeout> | undefined
function announceSoon(n: number) {
  clearTimeout(speakTimer)
  speakTimer = setTimeout(() => {
    if (props.loading) return
    spoken.value = `${n} ${n === 1 ? 'event' : 'events'} in view`
  }, 1200)
}

// ---------- highlighting (DOM classes, so no dot re-renders) ----------
function mark(cls: string, id: string | null | undefined) {
  const root = camLayer.value
  if (!root) return
  for (const el of root.querySelectorAll(`.${cls}`)) el.classList.remove(cls)
  const key = id ? itemOfEvent.value.get(id) : undefined
  if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.classList.add(cls)
}
function markAll() {
  mark('is-hot', props.hotEvent)
  mark('is-active', props.activeEvent)
}
watch(() => props.hotEvent, id => mark('is-hot', id))

// ---------- selection & flights ----------
let lastSelectAt = 0
const captionEl = ref<HTMLElement | null>(null)
const corner = ref<HTMLElement | null>(null)
/** Fly so the district lands in the part of the stage the caption, the key and the sheet don't cover. */
function fly(district: KeralaDistrict | null) {
  const s = district ? shapeOf.get(district) : null
  const top = s && captionEl.value?.offsetParent ? captionEl.value.offsetTop + captionEl.value.offsetHeight : 0
  const bottom = s ? Math.max(props.cover, corner.value ? camera.size.h - corner.value.offsetTop : 0) : 0
  camera.flyTo(s ? s.box : null, 18, { top, bottom })
}
watch(() => props.selected, async (d) => {
  closeTip()
  await nextTick()
  fly(d)
  if (d && d !== 'Elsewhere') ripple(d)
})

/** Fly to the open event's dot (once its dot exists: data may still be loading). */
function flyToEvent(id: string) {
  const d = dots.value.find(x => x.event?.id === id)
  if (!d) return false
  camera.centerOn(d.x, d.y, Math.max(camera.zoom(), 3), props.cover)
  return true
}
let pendingFly: string | null = null
watch(() => props.activeEvent, (id) => {
  closeTip()
  pendingFly = id && !flyToEvent(id) ? id : null
  nextTick(() => mark('is-active', id))
})
watch(dots, () => {
  if (pendingFly && flyToEvent(pendingFly)) pendingFly = null
})

function zoomCluster(c: Item) {
  closeTip()
  const xs = c.members.map(d => d.x)
  const ys = c.members.map(d => d.y)
  const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
  // Fit the group, but go no deeper than ~3 zoom steps at once (a click should split it, not dive to max).
  const pad = 10
  const h = Math.max(1, camera.size.h - props.cover)
  const fitZ = Math.min(camera.size.w / (box.x1 - box.x0 + 2 * pad), h / (box.y1 - box.y0 + 2 * pad)) / camera.baseK()
  const z = Math.max(camera.zoom() * 1.6, Math.min(fitZ, camera.zoom() * 2.83))
  camera.centerOn((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, z, props.cover)
}

function onMapClick(e: MouseEvent) {
  const t = e.target as Element
  const ev = t.closest<SVGGElement>('[data-event]')
  if (ev) {
    emit('open', ev.dataset.event!)
    return
  }
  const cl = t.closest<SVGGElement>('[data-cluster]')
  if (cl) {
    const c = itemByKey.value.get(cl.dataset.key!)
    if (c) zoomCluster(c)
    return
  }
  const el = t.closest('[data-district]')
  const d = el?.getAttribute('data-district') as KeralaDistrict | null
  if (d) {
    if (d !== props.selected) {
      lastSelectAt = performance.now()
      emit('select', d)
    }
    return
  }
  if (t.closest('[data-map-ui]')) return
  // A tap on the sea leaves the district.
  if (props.selected) emit('select', null)
}

const rippleRing = ref<SVGGElement | null>(null)
const ringAt = ref<{ x: number, y: number, r: number } | null>(null)
function ripple(d: KeralaDistrict) {
  if (still()) return
  const s = shapeOf.get(d)
  if (!s) return
  ringAt.value = { x: s.anchor[0]!, y: s.anchor[1]!, r: s.radius }
  nextTick(() => {
    const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'
    rippleRing.value?.querySelector('circle')?.animate(
      [{ transform: 'scale(0.08)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0 }],
      { duration: 1100, delay: 220, easing: ease, fill: 'both' },
    )
  })
}

// ---------- hint & notices ----------
const hint = ref<HintKind | null>(null)
let hintTimer: ReturnType<typeof setTimeout> | undefined
const isMac = ref(false)
function showHint(kind: HintKind) {
  hint.value = kind
  clearTimeout(hintTimer)
  hintTimer = setTimeout(() => {
    hint.value = null
  }, 1400)
}
const notice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined
function say(text: string) {
  notice.value = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice.value = ''
  }, 4200)
}

// ---------- near me (the position stays in this tab: never stored, never sent) ----------
const locating = ref(false)
const canLocate = ref(false)
function nearMe() {
  if (locating.value || !navigator.geolocation) return
  locating.value = true
  say('Finding your district…')
  navigator.geolocation.getCurrentPosition((pos) => {
    locating.value = false
    const d = districtNear(pos.coords.latitude, pos.coords.longitude)
    if (!d) {
      say('You seem to be outside Kerala. Showing all of Kerala.')
      if (props.selected) emit('select', null)
      else camera.flyTo(null)
      return
    }
    say(`You are in or near ${d}.`)
    if (d === props.selected) fly(d)
    else {
      lastSelectAt = performance.now()
      emit('select', d)
    }
  }, (err) => {
    locating.value = false
    say(err.code === err.PERMISSION_DENIED
      ? 'Location is off for this site. Pick your district from the list instead.'
      : 'Could not find your location. Pick your district from the list instead.')
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 })
}

// ---------- hover tip ----------
interface Tip { x: number, y: number, title?: string, meta?: string, text: string }
const tip = ref<Tip | null>(null)
let tipSize = { w: 0, h: 0 }
let hideTimer: ReturnType<typeof setTimeout> | undefined

function openTipFor(it: Item) {
  clearTimeout(hideTimer)
  const d = it.members[0]!
  if (it.members.length > 1) {
    const b = bubbles.value.get(it.key)!
    tip.value = { x: it.x, y: it.y, title: `${b.n} here`, text: `${b.words}. ${b.where}. Click to zoom in.` }
  }
  else if (d.event) {
    tip.value = { x: it.x, y: it.y, meta: `${d.event.type} · ${d.event.when}`, title: d.event.title, text: `${d.event.venue} · click for details` }
  }
  else {
    const n = layerCounts.value.get(d.layer)?.get(d.district) ?? 0
    tip.value = { x: it.x, y: it.y, text: `${label(d.district)}: ${n} ${d.layerLabel.toLowerCase()}` }
  }
  nextTick(measureTip)
}
function measureTip() {
  const el = tipEl.value
  if (!el) return
  tipSize = { w: el.offsetWidth, h: el.offsetHeight }
  placeTip()
}
function placeTip() {
  const el = tipEl.value
  const t = tip.value
  if (!el || !t) return
  const p = camera.toScreen(t.x, t.y)
  const gap = 16 * rem.value
  const below = p.y - tipSize.h - gap < 8
  const left = Math.min(Math.max(8, p.x - tipSize.w / 2), camera.size.w - tipSize.w - 8)
  const top = below ? p.y + gap : p.y - tipSize.h - gap
  el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`
}
function scheduleHide() {
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => {
    tip.value = null
  }, 120)
}
function closeTip() {
  clearTimeout(hideTimer)
  tip.value = null
}

// Hover (mouse and pen only) is delegated: one listener for all dots, not one per dot.
function onOver(e: PointerEvent) {
  if (e.pointerType === 'touch' || moving.value) return
  const el = (e.target as Element).closest<SVGGElement>('[data-key]')
  if (!el) return
  const it = itemByKey.value.get(el.dataset.key!)
  if (!it) return
  openTipFor(it)
  if (el.dataset.event) emit('hover', el.dataset.event)
}
function onOut(e: PointerEvent) {
  if (e.pointerType === 'touch') return
  const from = (e.target as Element).closest('[data-key]')
  const to = (e.relatedTarget as Element | null)?.closest?.('[data-key]')
  if (from && from !== to) {
    scheduleHide()
    if ((from as SVGGElement).dataset.event) emit('hover', null)
  }
}
function onItemFocus(it: Item) {
  camera.reveal(it.x, it.y)
  openTipFor(it)
  const id = it.members[0]!.event?.id
  if (it.members.length === 1 && id) emit('hover', id)
}
function onItemBlur() {
  scheduleHide()
  emit('hover', null)
}
function onStageKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  if (tip.value) {
    e.preventDefault()
    closeTip()
  }
  else if (props.activeEvent) {
    e.preventDefault()
    emit('open', null)
  }
  else if (props.selected && e.target === stage.value) {
    e.preventDefault()
    emit('select', null)
  }
}

// ---------- controls ----------
function resetView() {
  closeTip()
  if (props.selected) emit('select', null)
  else camera.flyTo(null)
}
function jump(x: number, y: number) {
  camera.centerOn(x, y, Math.max(camera.zoom(), 2), props.cover)
}

/** The first dots spring in north to south; later (re-clustered) dots appear without the cascade. */
const intro = ref(true)
watch(() => props.loading, (l) => {
  if (!l) setTimeout(() => (intro.value = false), 1800)
})

onMounted(() => {
  remeasure()
  isMac.value = /Mac/.test(navigator.platform)
  canLocate.value = 'geolocation' in navigator
  window.addEventListener('resize', remeasure)
  if (!props.loading) setTimeout(() => (intro.value = false), 1800)
  // A shared link with ?district= opens on that district: a short flight in, after the cascade starts.
  if (props.selected) {
    const d = props.selected
    if (still()) fly(d)
    else setTimeout(() => props.selected === d && (fly(d), d !== 'Elsewhere' && ripple(d)), 350)
  }
  if (props.activeEvent) pendingFly = flyToEvent(props.activeEvent) ? null : props.activeEvent
})
onBeforeUnmount(() => {
  clearTimeout(hintTimer)
  clearTimeout(hideTimer)
  clearTimeout(speakTimer)
  clearTimeout(noticeTimer)
  window.removeEventListener('resize', remeasure)
})
defineExpose({ resetView })
</script>

<template>
  <div class="events-dot-map" :class="{ 'has-selection': selected, 'is-loading': loading, 'is-intro': intro, 'is-crowded': crowded }"
    :style="{ '--cover': `${cover}px` }">
    <div ref="stage" class="stage" tabindex="0" role="region" aria-roledescription="map"
      :aria-label="summary" aria-describedby="events-map-help"
      :class="{ 'is-zoomed': zoomed, 'is-moving': moving, 'show-labels': labels, 'show-detail': detail }"
      @keydown="onStageKey" @pointerover="onOver" @pointerout="onOut">
      <p id="events-map-help" class="visually-hidden">
        Plus and minus zoom, arrow keys move the map, Escape closes the open event or shows all districts.
        Tab reaches each event dot and each numbered group; Enter on a group zooms into it.
        The list of events in view and the table of districts are next to the map.
      </p>
      <svg class="map" @click="onMapClick">
        <g ref="camLayer" class="cam">
          <!-- Sea: soundings-style contour hairlines echo the coast. -->
          <g class="sea" aria-hidden="true">
            <path :d="COASTLINE" class="contour" transform="translate(-6 1)" />
            <path :d="COASTLINE" class="contour far" transform="translate(-13 2)" />
            <text class="sea-label" x="26" y="360" transform="rotate(-72 26 360)">Arabian Sea</text>
          </g>
          <g class="districts" aria-hidden="true">
            <polygon v-for="s in shapes" :key="s.name" :points="s.points" :data-district="s.name"
              class="district" :class="[loading ? 'ghost' : band(counts.get(s.name) ?? 0), { 'is-selected': selected === s.name, 'is-dim': selected && selected !== s.name }]"
              :style="{ '--i': s.i }" />
          </g>
          <g class="water" aria-hidden="true">
            <path v-for="r in RIVERS" :key="r.name" :d="r.d" class="river" />
            <path v-for="l in LAKES" :key="l.name" :d="l.d" class="lake" />
            <path :d="COASTLINE" class="coast" />
            <g v-for="w in WATER_LABELS" :key="w.name" class="water-label" :transform="`translate(${w.x} ${w.y}) rotate(${w.rotate})`">
              <text>{{ w.name }}</text>
            </g>
          </g>
          <!-- Labels sit under the dots, so a name never hides a dot. -->
          <g class="labels" aria-hidden="true">
            <g v-for="s in shapes" :key="s.name" class="label" :class="{ 'is-selected': selected === s.name }"
              :transform="`translate(${s.anchor[0]} ${s.anchor[1]})`">
              <text>{{ s.name }}</text>
            </g>
          </g>
          <g v-if="ringAt" ref="rippleRing" class="ripple" :transform="`translate(${ringAt.x} ${ringAt.y})`" aria-hidden="true">
            <circle :r="ringAt.r" />
          </g>
          <g class="dots" aria-hidden="true">
            <g v-for="it in plainItems" :key="it.key" class="pt" :class="[it.members[0]!.kind, { 'is-dim': isDim(it) }]"
              :transform="`translate(${it.x} ${it.y})`" :data-key="it.key" :style="{ '--y': it.y }">
              <g class="mover">
                <circle class="hit" r="7" />
                <circle class="dot" :r="RADIUS[it.members[0]!.kind]" />
              </g>
            </g>
          </g>
          <g class="event-dots">
            <g v-for="it in eventItems" :key="it.key" class="pt approved is-event" :class="{ 'is-dim': isDim(it) }"
              :transform="`translate(${it.x} ${it.y})`" :data-key="it.key" :data-event="it.members[0]!.event!.id"
              :style="{ '--y': it.y }" tabindex="0" role="button"
              :aria-label="`${it.members[0]!.event!.title}, ${it.members[0]!.event!.type}, ${it.members[0]!.event!.when}, ${it.members[0]!.district}. Press Enter for details.`"
              @focus="onItemFocus(it)" @blur="onItemBlur"
              @keydown.enter.prevent="emit('open', it.members[0]!.event!.id)" @keydown.space.prevent="emit('open', it.members[0]!.event!.id)">
              <g class="mover">
                <circle class="pulse" :r="RADIUS.approved" />
                <circle class="hit" r="10" />
                <circle class="halo" :r="RADIUS.approved + 4.5" />
                <circle class="focus" :r="RADIUS.approved + 4" />
                <circle class="dot" :r="RADIUS.approved" />
              </g>
            </g>
          </g>
          <g class="clusters">
            <g v-for="c in clusterItems" :key="c.key" class="pt cluster" :class="{ 'is-dim': isDim(c) }"
              :transform="`translate(${c.x.toFixed(2)} ${c.y.toFixed(2)})`" :data-key="c.key" data-cluster
              :style="{ '--y': c.y }" tabindex="0" role="button"
              :aria-label="`Group of ${bubbles.get(c.key)!.n}: ${bubbles.get(c.key)!.words}, in ${bubbles.get(c.key)!.where}. Press Enter to zoom in.`"
              @focus="onItemFocus(c)" @blur="onItemBlur"
              @keydown.enter.prevent="zoomCluster(c)" @keydown.space.prevent="zoomCluster(c)">
              <g class="mover">
                <g class="bub">
                  <circle class="hit" :r="Math.max(22, bubbles.get(c.key)!.r + 4)" />
                  <circle class="halo" :r="bubbles.get(c.key)!.r + 6" />
                  <circle class="focus" :r="bubbles.get(c.key)!.r + 6.5" />
                  <circle class="bubble" :r="bubbles.get(c.key)!.r" />
                  <circle v-for="seg in bubbles.get(c.key)!.ring" :key="seg.kind" class="seg" :class="seg.kind"
                    :r="bubbles.get(c.key)!.r - 2.2" pathLength="100" :stroke-dasharray="seg.dash" :stroke-dashoffset="seg.offset" />
                  <text class="count" :class="{ long: bubbles.get(c.key)!.n > 99 }">{{ bubbles.get(c.key)!.n }}</text>
                </g>
              </g>
            </g>
          </g>
        </g>
      </svg>

      <!-- On-map UI. data-map-ui keeps the camera's drag and double-click off these. -->
      <div v-if="caption" ref="captionEl" class="caption" data-map-ui>
        <p class="caption-name" :style="{ '--chars': caption.name.length }">{{ caption.name }}</p>
        <p class="caption-counts">
          <span v-for="part in caption.parts" :key="part.id"><i class="swatch" :class="part.kind" aria-hidden="true" />{{ part.text }}</span>
        </p>
        <button type="button" class="caption-close" aria-label="Show all districts" @click="emit('select', null)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>
        </button>
      </div>

      <div class="top-right" data-map-ui>
        <MapMinimap ref="minimap" :world="WORLD" class="mini" :class="{ 'is-shown': zoomed }" @jump="jump" />
      </div>

      <div class="controls" data-map-ui>
        <button type="button" class="ctl" aria-label="Zoom in" :disabled="atMax" @click="camera.zoomBy(2)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v11M2.5 8h11" /></svg>
        </button>
        <button type="button" class="ctl" aria-label="Zoom out" :disabled="atMin" @click="camera.zoomBy(0.5)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8h11" /></svg>
        </button>
        <button type="button" class="ctl" aria-label="Show all of Kerala" :disabled="atMin && !selected" @click="resetView">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" /></svg>
        </button>
        <button v-if="canLocate" type="button" class="ctl" :aria-label="locating ? 'Finding your district' : 'Show my district (uses your location once, on this device only)'"
          :aria-busy="locating" :disabled="locating" @click="nearMe">
          <svg viewBox="0 0 16 16" aria-hidden="true" :class="{ spin: locating }"><circle cx="8" cy="8" r="4.2" /><path d="M8 1v3M8 12v3M1 8h3M12 8h3" /></svg>
        </button>
      </div>

      <!-- Bottom-left is the Arabian Sea: the quietest corner for the tray and the key. -->
      <div ref="corner" class="corner">
        <button type="button" class="tray" :class="{ 'is-selected': selected === 'Elsewhere' }" data-map-ui
          :aria-pressed="selected === 'Elsewhere'" @click="emit('select', selected === 'Elsewhere' ? null : 'Elsewhere')">
          <span>Outside Kerala</span>
          <strong>{{ loading ? '…' : trayDots.length }}</strong>
          <span v-if="trayDots.length" class="tray-dots" aria-hidden="true">
            <i v-for="d in trayDots.slice(0, 12)" :key="d.key" class="swatch" :class="d.kind" />
          </span>
        </button>
        <div class="key-card" data-map-ui aria-hidden="true">
          <ul class="legend">
            <li v-for="layer in layers" :key="layer.id"><i class="swatch" :class="layer.kind" />{{ LEGEND[layer.kind] }}</li>
            <li class="legend-group"><i class="swatch group" />Group</li>
            <li class="legend-water"><i class="swatch river" />Rivers, lakes</li>
          </ul>
          <div class="scale">
            <span ref="readout" class="zoom-readout">1.0×</span>
            <span class="scale-rule"><span ref="scaleBar" class="scale-bar" /><span ref="scaleText" class="scale-text" /></span>
          </div>
        </div>
      </div>

      <Transition name="map-hint">
        <p v-if="hint" class="hint" aria-hidden="true">
          {{ hint === 'wheel' ? `${isMac ? '⌘' : 'Ctrl'} + scroll to zoom` : 'Use two fingers to move the map' }}
        </p>
      </Transition>
      <Transition name="map-hint">
        <p v-if="notice" class="notice" aria-hidden="true">{{ notice }}</p>
      </Transition>

      <div v-if="tip" ref="tipEl" class="tip" aria-hidden="true">
        <p v-if="tip.meta" class="tip-meta">{{ tip.meta }}</p>
        <p v-if="tip.title" class="tip-title">{{ tip.title }}</p>
        <p class="tip-text">{{ tip.text }}</p>
      </div>
    </div>
    <p class="visually-hidden" role="status">{{ notice || spoken }}</p>
  </div>
</template>

<style scoped>
.events-dot-map { position: relative; min-width: 0; }

/* ---------- the stage: a blue campaign field with a drafting-dot grain ---------- */
.stage {
  position: relative;
  height: var(--map-h, min(70svh, 34rem));
  min-height: 18rem;
  overflow: hidden;
  border: 0.1875rem solid var(--pn-ink);
  box-shadow: 0.4rem 0.4rem 0 var(--pn-ink);
  background:
    radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.10), transparent 70%),
    radial-gradient(circle at 0.75rem 0.75rem, rgba(216, 212, 255, 0.22) 0.0625rem, transparent 0.1rem) 0 0 / 1.5rem 1.5rem,
    var(--field-blue);
  /* One finger scrolls the page past an un-zoomed map; zoomed in, every finger belongs to the map. */
  touch-action: pan-x pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  cursor: grab;
  contain: layout paint;
  container-type: inline-size;
}
.stage.is-zoomed { touch-action: none; }
.stage.is-moving { cursor: grabbing; }
.stage:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.25rem; }
/* Under the bottom sheet the shell clips, so the drop shadow would be cut off: the border carries it. */
@media (max-width: 59.999rem) {
  .stage { box-shadow: none; }
  .stage:focus-visible { outline-offset: -0.4375rem; }
}

.map { position: absolute; inset: 0; width: 100%; height: 100%; display: block; overflow: visible; }
.cam { transform-origin: 0 0; }
.is-moving .cam { will-change: transform; }

/* ---------- sea and water: hairlines, never louder than the districts ---------- */
.sea-label {
  font: 600 0.6875rem/1 var(--font-readout);
  letter-spacing: 0.4em;
  text-transform: uppercase;
  fill: var(--on-blue-label);
  scale: var(--inv, 1);
  transform-box: fill-box;
  transform-origin: center;
  pointer-events: none;
}
.contour { fill: none; stroke: var(--on-blue-label); stroke-width: 0.0625rem; stroke-dasharray: 0.125rem 0.375rem; stroke-linecap: round; opacity: 0.55; vector-effect: non-scaling-stroke; }
.contour.far { opacity: 0.3; }
.water { pointer-events: none; }
.river { fill: none; stroke: var(--field-blue); stroke-width: 0.0625rem; stroke-linecap: round; opacity: 0.55; vector-effect: non-scaling-stroke; }
.lake { fill: color-mix(in srgb, var(--field-blue) 22%, var(--color-white)); stroke: var(--field-blue); stroke-width: 0.0625rem; vector-effect: non-scaling-stroke; }
.coast { fill: none; stroke: var(--pn-ink); stroke-width: 0.125rem; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
.water-label text {
  font: italic 500 0.6875rem/1 var(--font-readout);
  letter-spacing: 0.06em;
  fill: var(--field-blue);
  text-anchor: middle;
  dominant-baseline: central;
  paint-order: stroke;
  stroke: var(--pn-enamel);
  stroke-width: 0.2rem;
  stroke-linejoin: round;
  scale: var(--inv, 1);
  transform-origin: 0 0;
}
.water-label { opacity: 0; transition: opacity 220ms ease-out; }
.show-detail .water-label { opacity: 1; }

/* ---------- districts ---------- */
.district {
  stroke: var(--pn-ink);
  stroke-width: 0.075rem;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
  cursor: pointer;
  transition: opacity 240ms ease-out, fill 240ms ease-out;
}
.district.is-dim { opacity: 0.42; }
.district.is-selected { stroke-width: 0.1875rem; }
@media (hover: hover) {
  .district:hover { fill: color-mix(in srgb, var(--field-yellow) 70%, var(--color-white)); }
  .district.strong:hover { fill: color-mix(in srgb, var(--field-yellow) 82%, var(--pn-ink)); }
}
.paper { fill: var(--pn-enamel); }
.light { fill: color-mix(in srgb, var(--field-yellow) 45%, var(--pn-enamel)); }
.strong { fill: var(--field-yellow); }
.ghost { fill: color-mix(in srgb, var(--field-blue) 30%, var(--pn-enamel)); stroke: var(--field-blue); cursor: progress; }

.ripple circle {
  fill: none;
  stroke: var(--pn-ink);
  stroke-width: 0.125rem;
  vector-effect: non-scaling-stroke;
  opacity: 0;
  pointer-events: none;
}

/* ---------- dots: counter-scaled with --dot-s so they keep their size on screen ---------- */
.pt { transition: opacity 240ms ease-out; }
.pt.is-dim { opacity: 0.18; }
.pt:not(.cluster) circle { scale: var(--dot-s, 1); transform-origin: 0 0; }
.dots .pt { pointer-events: none; }
.hit { fill: transparent; }
@media (hover: hover) {
  .dots .pt .hit { pointer-events: all; }
}
:is(.event-dots, .clusters) .pt { cursor: pointer; outline: none; }
:is(.event-dots, .clusters) .hit { pointer-events: all; }
.focus { fill: none; stroke: var(--focus-ring); stroke-width: 2.5; opacity: 0; }
.halo { fill: var(--color-white); stroke: var(--pn-ink); stroke-width: 1.5; opacity: 0; transition: opacity 160ms ease-out; }
:is(.event-dots, .clusters) .pt:focus-visible .focus { opacity: 1; }
:is(.event-dots, .clusters) .pt:focus-visible .halo { opacity: 0.95; stroke: none; }
.pt.is-hot .halo, .pt.is-active .halo { opacity: 1; }
.pt.is-active .halo { fill: var(--field-yellow); }
.pt.is-hot, .pt.is-active { opacity: 1; }
.dot { stroke: var(--pn-enamel); }
.approved .dot { fill: var(--field-blue); stroke-width: 1.2; }
.pending .dot { fill: var(--pn-enamel); stroke: var(--field-blue); stroke-width: 1.8; }
.maker .dot { fill: var(--color-red-cta); stroke-width: 0.8; }
.build .dot { fill: var(--pn-ink); stroke-width: 1; }
.pulse { fill: none; stroke: var(--field-blue); stroke-width: 1.5; opacity: 0; pointer-events: none; }

/* ---------- groups: a numbered bubble whose ring is split by layer ---------- */
.bub { scale: var(--bub-s, 1); transform-origin: 0 0; }
.bubble { fill: var(--field-yellow); stroke: var(--pn-ink); stroke-width: 1.5; }
.seg { fill: none; stroke-width: 3; rotate: -90deg; transform-origin: 0 0; }
.seg.approved { stroke: var(--field-blue); }
.seg.pending { stroke: #8F86F0; }
.seg.maker { stroke: var(--color-red-cta); }
.seg.build { stroke: var(--pn-ink); }
.count {
  font: 400 0.75rem/1 var(--font-panel);
  fill: var(--pn-ink);
  text-anchor: middle;
  dominant-baseline: central;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.count.long { font-size: 0.625rem; }
@media (hover: hover) {
  .cluster:hover .halo { opacity: 1; }
}

/* ---------- labels ---------- */
.label text {
  font: 600 0.75rem/1 var(--font-readout);
  fill: var(--pn-ink);
  text-anchor: middle;
  dominant-baseline: central;
  paint-order: stroke;
  stroke: var(--pn-enamel);
  stroke-width: 0.25rem;
  stroke-linejoin: round;
  scale: var(--inv, 1);
  transform-origin: 0 0;
  pointer-events: none;
}
.label { opacity: 0; transition: opacity 220ms ease-out; }
.show-labels .label, .label.is-selected { opacity: 1; }
.has-selection .show-labels .label:not(.is-selected) { opacity: 0.55; }
.label.is-selected text { font-weight: 800; }

/* ---------- on-map UI ---------- */
.caption, .controls, .tip, .hint, .notice, .top-right { position: absolute; z-index: 1; }
.caption {
  top: 0.75rem;
  left: 0.75rem;
  max-width: min(22rem, calc(100% - 1.5rem));
  display: grid;
  gap: 0.35rem;
  padding: 0.75rem 3.25rem 0.75rem 0.875rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--pn-enamel);
  box-shadow: 0.25rem 0.25rem 0 var(--pn-ink);
}
/* Docked list: the panel already names the district. */
@media (min-width: 60rem) {
  .caption { display: none; }
}
.caption p { margin: 0; }
.caption-name {
  font-family: var(--font-panel);
  font-weight: 400;
  /* Long names (Thiruvananthapuram) shrink to the stage instead of breaking mid-word. */
  font-size: min(1.5rem, calc((100cqi - 6rem) / (var(--chars, 10) * 0.74)));
  line-height: var(--lh-display);
  color: var(--field-blue);
  overflow-wrap: anywhere;
}
.caption-counts { display: flex; flex-wrap: wrap; gap: 0.15rem 0.75rem; font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
.caption-counts span { display: inline-flex; align-items: center; gap: 0.3rem; }
.caption-close { position: absolute; top: 0.5rem; right: 0.5rem; margin: 0; }
.caption-close {
  display: inline-grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  color: var(--pn-ink);
  cursor: pointer;
}
:is(.caption-close, .ctl) svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: square; }

/* The overview inset: wide stages only, and only once zoomed in (at the fit view it would show the map twice). */
.top-right { top: 0.75rem; right: 0.75rem; }
.mini { display: none; }
@container (min-width: 36rem) {
  .mini { display: block; opacity: 0; visibility: hidden; transition: opacity 200ms ease-out, visibility 0s 200ms; }
  .mini.is-shown { opacity: 1; visibility: visible; transition: opacity 200ms ease-out; }
}

.corner {
  position: absolute;
  z-index: 1;
  left: 0.75rem;
  bottom: calc(0.75rem + min(var(--cover, 0px), 55%));
  max-width: calc(100% - 5rem);
  display: grid;
  justify-items: start;
  gap: 0.5rem;
}
.tray {
  display: grid;
  grid-template-columns: auto auto;
  align-items: center;
  gap: 0.2rem 0.5rem;
  max-width: 9rem;
  min-height: 2.75rem;
  padding: 0.45rem 0.65rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--pn-enamel);
  color: var(--pn-ink);
  font: 600 0.75rem/1.2 var(--font-readout);
  text-align: left;
  cursor: pointer;
}
.tray strong { font-variant-numeric: tabular-nums; }
.tray.is-selected { background: var(--field-yellow); box-shadow: 0.25rem 0.25rem 0 var(--pn-ink); }
.tray-dots { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 0.2rem; }

.controls {
  right: 0.75rem;
  bottom: calc(0.75rem + min(var(--cover, 0px), 55%));
  display: grid;
  box-shadow: 0.25rem 0.25rem 0 var(--pn-ink);
}
.ctl {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 0.125rem solid var(--pn-ink);
  background: var(--pn-enamel);
  color: var(--pn-ink);
  cursor: pointer;
  transition: background-color 120ms linear, transform 80ms var(--ease-out);
}
.ctl + .ctl { border-top-width: 0; }
.ctl:hover:not(:disabled) { background: var(--field-yellow); }
.ctl:active:not(:disabled) { transform: translateY(1px); }
.ctl:disabled { color: color-mix(in srgb, var(--pn-ink) 35%, var(--pn-enamel)); cursor: default; }
.ctl[aria-busy='true'] { color: var(--pn-ink); cursor: progress; }
.ctl svg { width: 1.125rem; height: 1.125rem; }
:is(.ctl, .tray, .caption-close):focus-visible {
  outline: 0.1875rem solid var(--focus-ring);
  outline-offset: 0.125rem;
  position: relative;
  z-index: 1;
  /* Focus rings on the blue field: the dark cyan ring is light-ground only, so add a white halo. */
  box-shadow: 0 0 0 0.375rem var(--color-white);
}

.is-crowded .key-card { display: none; }
.key-card {
  display: grid;
  gap: 0.4rem;
  padding: 0.5rem 0.65rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--pn-enamel);
  font-size: 0.75rem;
  pointer-events: none;
}
.legend { display: grid; grid-template-columns: repeat(2, auto); gap: 0.2rem 0.75rem; margin: 0; padding: 0; list-style: none; }
.legend li { display: flex; align-items: center; gap: 0.4rem; }
/* Short stages (phones with the sheet up): the key keeps only what the dots mean. */
@container (max-width: 30rem) {
  .legend-water, .legend-group { display: none !important; }
}
.scale { display: flex; align-items: center; gap: 0.6rem; font-variant-numeric: tabular-nums; }
.zoom-readout { min-width: 2.4em; font-weight: 700; }
.scale-rule { display: inline-flex; align-items: center; gap: 0.35rem; }
.scale-bar { display: block; height: 0.375rem; border: 0.125rem solid var(--pn-ink); border-top: 0; }
.scale-text { color: var(--pn-label); white-space: nowrap; }

.swatch { display: inline-block; flex: none; width: 0.625rem; height: 0.625rem; border-radius: 50%; font-style: normal; }
.swatch.approved { background: var(--field-blue); }
.swatch.pending { background: var(--pn-enamel); box-shadow: inset 0 0 0 0.125rem var(--field-blue); }
.swatch.maker { background: var(--color-red-cta); }
.swatch.build { background: var(--pn-ink); }
.swatch.group { width: 0.875rem; height: 0.875rem; background: var(--field-yellow); box-shadow: inset 0 0 0 0.0625rem var(--pn-ink), inset 0 0 0 0.1875rem var(--field-blue); }
.swatch.river { width: 0.875rem; height: 0.375rem; border-radius: 0; border-bottom: 0.0625rem solid var(--field-blue); background: color-mix(in srgb, var(--field-blue) 16%, var(--pn-enamel)); }

.hint, .notice {
  left: 50%;
  margin: 0;
  padding: 0.75rem 1rem;
  translate: -50% 0;
  width: max-content;
  max-width: calc(100% - 2rem);
  border: 0.125rem solid var(--pn-ink);
  background: var(--pn-ink);
  color: var(--color-white);
  font-weight: 700;
  text-align: center;
  pointer-events: none;
  z-index: 2;
}
.hint { top: 50%; translate: -50% -50%; }
.notice { top: 0.75rem; font-weight: 600; background: var(--pn-enamel); color: var(--pn-ink); box-shadow: 0.25rem 0.25rem 0 var(--pn-ink); }
.has-selection .notice { top: auto; bottom: calc(4rem + min(var(--cover, 0px), 55%)); }

.tip {
  left: 0;
  top: 0;
  z-index: 3;
  display: grid;
  gap: 0.2rem;
  width: max-content;
  max-width: min(17rem, calc(100% - 1rem));
  padding: 0.55rem 0.75rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  color: var(--pn-ink);
  box-shadow: 0.25rem 0.25rem 0 var(--pn-ink);
  pointer-events: none;
}
.tip p { margin: 0; }
.tip-meta { font-size: 0.75rem; color: var(--pn-label); }
.tip-title { font-weight: 700; line-height: 1.25; }
.tip-text { font-size: 0.8125rem; }
</style>

<style>
/* Motion: everything below runs only while motion is on (Pause and reduced motion keep it still). */
@media (prefers-reduced-motion: no-preference) {
  /* The first dots spring in, north to south (delay follows the map y). Later groups just appear. */
  html[data-motion='running'] .events-dot-map.is-intro .pt :is(.dot, .bubble, .seg, .count) {
    /* Ease-out only; the small settle lives in the keyframes, not in an overshooting curve. */
    animation: events-dot-pop 640ms var(--ease-out) both;
    animation-delay: calc(120ms + var(--y, 0) * 1.5ms);
  }
  html[data-motion='running'] .events-dot-map .event-dots .pt .pulse {
    animation: events-dot-pulse 2.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    animation-delay: calc(1.2s + var(--y, 0) * 4ms);
  }
  html[data-motion='running'] .events-dot-map .pt.is-dim .pulse { animation: none; }
  /* Loading: a wave of shade runs down the districts. */
  html[data-motion='running'] .events-dot-map .district.ghost {
    animation: events-map-wave 1.6s ease-in-out infinite;
    animation-delay: calc(var(--i, 0) * 90ms);
  }
  html[data-motion='running'] .events-dot-map .ctl .spin { animation: events-map-spin 900ms linear infinite; }
  html[data-motion='running'] .map-hint-enter-active,
  html[data-motion='running'] .map-hint-leave-active { transition: opacity 180ms ease-out, scale 180ms ease-out; }
  html[data-motion='running'] .map-hint-enter-from,
  html[data-motion='running'] .map-hint-leave-to { opacity: 0; scale: 0.96; }
}
html:not([data-motion='running']) .events-dot-map :is(.district, .pt, .label, .water-label, .halo, .mini) { transition: none; }

@keyframes events-dot-pop {
  from { transform: scale(0); opacity: 0; }
  12% { opacity: 1; }
  60% { transform: scale(1.12); }
  to { transform: scale(1); opacity: 1; }
}
@keyframes events-dot-pulse {
  0% { transform: scale(1); opacity: 0.75; }
  70%, 100% { transform: scale(3.2); opacity: 0; }
}
@keyframes events-map-wave {
  0%, 100% { fill: color-mix(in srgb, var(--field-blue) 30%, var(--pn-enamel)); }
  50% { fill: color-mix(in srgb, var(--field-yellow) 70%, var(--pn-enamel)); }
}
@keyframes events-map-spin { to { rotate: 360deg; } }
</style>
