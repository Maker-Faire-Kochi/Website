<script setup lang="ts">
/** The page's map: the chart itself made small, the compass, the name of the stop you are at, and every stop to click (its name on hover and focus). */
import { Grid } from '../../px/grid'
import { type Chart, compass } from './chart'

const props = defineProps<{ chart: Chart | null, row: number, rows: number, tick: number, index: { id: string, title: string }[] }>()
const map = ref<HTMLCanvasElement>()
const W = 24, H = 136, TOP = 32
const k = computed(() => props.chart && props.tick >= 0 ? { x: (W - 6) / props.chart.w, y: (H - TOP - 6) / (props.chart.stops.at(-1)?.front ?? 1) } : { x: 1, y: 1 })
const X = (x: number) => Math.round(3 + x * k.value.x), Y = (y: number) => Math.round(TOP + y * k.value.y)
const here = computed(() => props.chart && props.tick >= 0 ? props.chart.here(props.row, props.rows) : 0)
const pins = computed(() => props.index.map((s, i) => { const q = props.tick >= 0 ? props.chart?.stops[i] : undefined; return { ...s, y: q ? Y((q.lands[0]!.y + q.front) / 2) : TOP + i * 14 } }))
const COLS: Record<string, string> = { grass: '#2fb56b', sand: '#f0c987', plank: '#d9935a', rock: '#cdd0f2' }
function paint() {
  const c = props.chart; if (!map.value || !c?.stops.length) return
  const g = new Grid(map.value); g.rect(0, 0, W, H, '#1767bb'); g.rect(0, 0, W, TOP - 4, '#0c1443')
  for (const l of c.legs) for (let s = 0; s < l.total; s += 34) { const [x, y] = l.at(s); g.rect(X(x), Y(y), 1, 1, '#fee107') }
  for (const s of c.stops) for (const l of s.lands) { const w = Math.max(2, Math.round(l.w * k.value.x)), y = Y(l.y + l.h / 2); g.rect(X(l.x) - 1, y - 3, w + 2, 7, '#0c1443'); g.rect(X(l.x), y - 2, w, 5, COLS[l.kind]!) }
  const m = c.me(props.row), next = c.stops[Math.min(c.stops.length - 1, m.stop + 1)]!, way = ((Math.round(Math.atan2(next.x - m.x, next.y - m.y > 0 ? -(next.y - m.y) : 1) / (Math.PI / 4)) % 8) + 8) % 8
  g.rect(X(m.x) - 3, Y(m.y) - 4, 7, 7, '#0c1443'); g.rect(X(m.x) - 2, Y(m.y) - 3, 5, 5, '#f31d23')
  compass(g, 11, 13, way)
}
onMounted(paint); watch(() => [props.chart, props.row, props.tick], paint, { flush: 'post' })
</script>

<template>
  <nav class="im-mini" :class="{ 'im-away': here === 0 }" aria-label="Map of this page">
    <div class="im-roll"><canvas ref="map" :width="W" :height="H" aria-hidden="true" />
      <a v-for="(p, i) in pins" :key="p.id" :href="'#' + p.id" :aria-current="here === i ? 'true' : undefined" :style="{ top: p.y * 2 + 'px' }"><span>{{ p.title }}</span></a></div>
    <p aria-hidden="true">{{ index[here]?.title }}</p>
  </nav>
</template>

<style scoped>
.im-mini { display: none; }
@media (min-width: 1200px) and (min-height: 600px) {
  .im-mini { display: block; position: fixed; z-index: 12; right: 8px; top: 64px; width: 54px; background: var(--navy); border: 3px solid var(--navy); }
  .im-mini.im-away { visibility: hidden; }
  .im-roll { position: relative; } canvas { display: block; width: 48px; height: 272px; image-rendering: pixelated; }
  .im-mini p { writing-mode: vertical-rl; margin: 0 auto; padding: 12px 0; color: var(--yel); font: 400 37.333px/48px 'Jersey 10', monospace; text-transform: uppercase; white-space: nowrap; }
  a { position: absolute; left: 0; width: 48px; height: 24px; margin-top: -12px; }
  a:hover, a[aria-current] { outline: 2px solid #fff; outline-offset: -2px; }
  a span { position: absolute; right: 56px; top: -3px; padding: 5px 8px; background: var(--yel); border: 3px solid var(--ink); color: var(--ink); font: 600 .9375rem/1 'Plex 8', monospace; white-space: nowrap; visibility: hidden; }
  a:hover span, a:focus-visible span { visibility: visible; }
}
</style>
