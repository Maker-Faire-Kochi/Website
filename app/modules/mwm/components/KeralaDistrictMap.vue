<script setup lang="ts">
import type { KeralaDistrict } from '~~/shared/mwm/places'

export interface DistrictCount {
  district: KeralaDistrict
  participants: number
  entries: number
}

const props = defineProps<
  | { districts: DistrictCount[], buildCities?: never }
  | { districts?: never, buildCities: Partial<Record<KeralaDistrict, string>> }
>()
const metric = ref<'participants' | 'entries'>('participants')
const counts = computed(() => new Map(props.districts?.map(row => [row.district, row[metric.value]])))
const band = (count: number) => count === 0 ? 'paper' : count < 5 ? 'yellow' : 'blue'

// Coast at left, Western Ghats at right. Adjacent polygons share their border points.
const districts = [
  { name: 'Kasaragod', points: '24,20 47,27 56,48 67,57 61,71 41,79 32,57', anchor: [54, 48], y: 35 },
  { name: 'Kannur', points: '41,79 61,71 67,57 92,72 103,96 113,108 95,122 77,115 59,131 47,105', anchor: [80, 96], y: 74 },
  { name: 'Wayanad', points: '95,122 113,108 103,96 128,101 153,124 149,150 121,160 105,147', anchor: [133, 126], y: 116 },
  { name: 'Kozhikode', points: '59,131 77,115 95,122 105,147 121,160 105,173 84,175 77,188 66,163', anchor: [90, 149], y: 151 },
  { name: 'Malappuram', points: '77,188 84,175 105,173 121,160 149,150 155,174 181,192 175,206 137,207 125,229 93,232', anchor: [133, 190], y: 186 },
  { name: 'Palakkad', points: '125,229 137,207 175,206 181,192 211,207 235,201 243,228 228,244 206,241 207,262 169,269 150,249 130,253', anchor: [201, 227], y: 226 },
  { name: 'Thrissur', points: '93,232 125,229 130,253 150,249 169,269 207,262 201,280 172,294 146,285 116,299 108,269', anchor: [151, 271], y: 264 },
  { name: 'Ernakulam', points: '116,299 146,285 172,294 201,280 196,312 210,327 185,344 161,337 144,353 132,345 127,322', anchor: [162, 318], y: 303 },
  { name: 'Idukki', points: '196,312 201,280 230,290 246,319 245,355 259,370 243,394 215,392 194,408 188,372 185,344 210,327', anchor: [231, 345], y: 342 },
  { name: 'Kottayam', points: '144,353 161,337 185,344 188,372 194,408 170,419 156,395 161,379', anchor: [175, 377], y: 379 },
  { name: 'Alappuzha', points: '132,345 144,353 161,379 156,395 170,419 160,441 151,447 143,420 138,389', anchor: [149, 418], y: 417 },
  { name: 'Pathanamthitta', points: '151,447 160,441 170,419 194,408 215,392 243,394 231,421 246,432 218,449 192,453 165,473', anchor: [202, 430], y: 455 },
  { name: 'Kollam', points: '165,473 192,453 218,449 246,432 258,449 250,481 224,491 209,511 184,512 173,489', anchor: [223, 476], y: 495 },
  { name: 'Thiruvananthapuram', points: '184,512 209,511 224,491 250,481 241,512 241,537 221,567 208,549 198,529', anchor: [222, 529], y: 538 },
] as const

const markers = computed(() => districts.filter(({ name }) => props.buildCities?.[name]))
</script>

<template>
  <div v-if="buildCities" class="build-outline" data-reveal="effect">
    <svg viewBox="0 0 278 580" aria-hidden="true">
      <polygon v-for="{ name, points } in districts" :key="name" :points="points" class="paper" />
      <polygon v-for="{ name, points } in markers" :key="`fill-${name}`" :points="points" class="blue build-district" />
      <g v-for="{ name, anchor, y } in markers" :key="name">
        <polyline :points="`${anchor.join(',')} 265,${y} 278,${y}`" pathLength="1" class="build-leader" />
        <circle :cx="anchor[0]" :cy="anchor[1]" r="5" class="build-pulse" />
        <circle :cx="anchor[0]" :cy="anchor[1]" r="5" class="build-marker" />
      </g>
    </svg>
    <ul class="build-labels" aria-label="Kerala build-day cities" role="list">
      <li v-for="{ name, y } in markers" :key="name" :style="{ insetBlockStart: `${y / 580 * 100}%` }">
        <strong>{{ buildCities[name] }}</strong>
        <span>{{ name }}</span>
      </li>
    </ul>
  </div>
  <div v-else class="map-panel">
    <label class="metric">Colour districts by
      <select v-model="metric">
        <option value="participants">Participants</option>
        <option value="entries">Accepted builds</option>
      </select>
    </label>
    <div class="legend" aria-label="Map colour bands">
      <span><i class="swatch paper" /> 0</span>
      <span><i class="swatch yellow" /> 1–4</span>
      <span><i class="swatch blue" /> 5+</span>
    </div>
    <svg viewBox="0 0 422 580" aria-hidden="true">
      <polygon v-for="district in districts" :key="district.name"
        :points="district.points" :class="band(counts.get(district.name) ?? 0)" />
      <g v-for="{ name, anchor, y } in districts" :key="name">
        <polyline :points="`${anchor.join(',')} 268,${y} 281,${y}`" />
        <text x="287" :y="y + 4" font-size="12">{{ name }}</text>
        <text x="287" :y="y + 18" font-size="11">{{ counts.get(name) ?? 0 }}</text>
      </g>
      <rect x="141" y="16" width="103" height="40" :class="band(counts.get('Elsewhere') ?? 0)" />
      <text x="192.5" y="33" text-anchor="middle" font-size="12"
        :class="{ 'label-on-blue': (counts.get('Elsewhere') ?? 0) >= 5 }">
        <tspan>Elsewhere</tspan><tspan x="192.5" dy="14">{{ counts.get('Elsewhere') ?? 0 }}</tspan>
      </text>
    </svg>
  </div>
</template>

<style scoped>
.map-panel { display: grid; gap: 0.75rem; }
.metric, .legend { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem 0.75rem; }
.metric select {
  min-height: 2.75rem; max-width: 100%; padding: 0.35rem 0.5rem; border: 0.0625rem solid var(--pn-ink);
  border-radius: 0; font: inherit; color: var(--pn-ink); background: var(--pn-enamel);
}
.legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
.swatch { width: 1rem; height: 1rem; border: 0.0625rem solid var(--pn-ink); }
svg { width: min(100%, 30rem); height: auto; display: block; }
svg :is(polygon, rect) { stroke: var(--pn-ink); stroke-linejoin: round; }
svg polyline { fill: none; stroke: var(--pn-label-deep); }
svg text { fill: var(--pn-ink); font-family: var(--font-readout); font-weight: 600; }
svg .label-on-blue { fill: var(--on-blue); }
.paper { fill: var(--pn-enamel); background: var(--pn-enamel); }
.yellow { fill: var(--field-yellow); background: var(--field-yellow); }
.blue { fill: var(--field-blue); background: var(--field-blue); }

.build-outline {
  display: grid;
  grid-template-columns: min(10rem, 52%) minmax(0, 1fr);
  align-items: stretch;
  width: min(100%, 23rem);
}
.build-outline svg { width: 100%; }
.build-outline svg :is(polygon, polyline, circle) { vector-effect: non-scaling-stroke; }
.build-outline svg :is(polyline, circle) { stroke: var(--pn-ink); }
.build-marker { fill: var(--field-yellow); }
.build-outline .build-pulse {
  fill: none;
  stroke: var(--field-yellow);
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
}
.build-labels { position: relative; margin: 0; padding: 0; list-style: none; }
.build-labels li {
  position: absolute;
  inset-inline: 0;
  display: grid;
  padding-inline-start: 0.5rem;
  line-height: 1.25;
  transform: translateY(-50%);
  overflow-wrap: anywhere;
}
.build-labels strong { color: var(--field-blue); }
.build-labels span { font-size: 0.875rem; }
</style>
