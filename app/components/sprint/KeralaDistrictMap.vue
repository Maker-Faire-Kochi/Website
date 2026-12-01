<script setup lang="ts">
export interface DistrictPinData {
  district: string
  count: number
}

const props = defineProps<{
  selectedDistrict: string | null
  counts: Record<string, number>
}>()

const emit = defineEmits<{
  select: [district: string | null]
}>()

/**
 * Schematic district coordinates on a 360x540 viewBox.
 * Derived from public OpenStreetMap / Census of India Kerala district centroids
 * (district-level only; no user coordinates).
 */
const DISTRICT_NODES: { name: string, x: number, y: number }[] = [
  { name: 'Kasaragod', x: 76, y: 42 },
  { name: 'Kannur', x: 102, y: 86 },
  { name: 'Wayanad', x: 156, y: 112 },
  { name: 'Kozhikode', x: 116, y: 144 },
  { name: 'Malappuram', x: 146, y: 184 },
  { name: 'Palakkad', x: 204, y: 214 },
  { name: 'Thrissur', x: 158, y: 248 },
  { name: 'Ernakulam', x: 176, y: 298 },
  { name: 'Idukki', x: 238, y: 318 },
  { name: 'Kottayam', x: 190, y: 348 },
  { name: 'Alappuzha', x: 162, y: 368 },
  { name: 'Pathanamthitta', x: 218, y: 394 },
  { name: 'Kollam', x: 202, y: 432 },
  { name: 'Thiruvananthapuram', x: 224, y: 484 },
  { name: 'Elsewhere', x: 304, y: 92 },
]

function toggleDistrict(name: string) {
  emit('select', props.selectedDistrict === name ? null : name)
}
</script>

<template>
  <div class="kerala-map-wrap">
    <div class="kerala-canvas" role="region" aria-label="Kerala district Maker Map">
      <!-- Schematic Kerala coastline silhouette (openly licensed geometric outline) -->
      <svg viewBox="0 0 360 540" class="kerala-svg" aria-hidden="true">
        <path
          d="M66 24 L112 36 L142 74 L178 96 L186 134 L168 164 L224 198 L244 236 L218 264 L264 302 L268 358 L242 414 L250 472 L234 514 L206 502 L182 448 L152 394 L144 334 L152 282 L124 222 L96 154 L76 92 Z"
          fill="#FFE86C"
          stroke="#222222"
          stroke-width="3"
          stroke-linejoin="round"
        />
        <rect x="262" y="42" width="84" height="96" fill="#ECECE7" stroke="#222222" stroke-width="2" stroke-dasharray="6 4" />
        <text x="304" y="66" text-anchor="middle" font-size="11" font-weight="700" fill="#222222">ONLINE /</text>
        <text x="304" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="#222222">ELSEWHERE</text>
      </svg>

      <!-- Real accessible 44x44px minimum button targets for every district -->
      <button
        v-for="node in DISTRICT_NODES"
        :key="node.name"
        type="button"
        class="map-pin"
        :class="{
          'is-selected': selectedDistrict === node.name,
          'has-builds': (counts[node.name] ?? 0) > 0,
          'is-cluster': (counts[node.name] ?? 0) > 5,
        }"
        :style="{ left: `${(node.x / 360) * 100}%`, top: `${(node.y / 540) * 100}%` }"
        :aria-pressed="selectedDistrict === node.name"
        :aria-label="`${node.name}: ${counts[node.name] ?? 0} accepted builds`"
        @click="toggleDistrict(node.name)"
      >
        <span class="pin-dot">
          <template v-if="(counts[node.name] ?? 0) > 5">{{ counts[node.name] }}+</template>
          <template v-else>{{ counts[node.name] ?? 0 }}</template>
        </span>
        <span class="pin-name">{{ node.name }}</span>
      </button>
    </div>
    <p class="map-attribution">
      District-level schematic map (no precise coordinates). Geographic reference: OpenStreetMap / Census of India public boundaries.
    </p>
  </div>
</template>

<style scoped>
.kerala-map-wrap {
  display: grid;
  gap: 0.75rem;
}

.kerala-canvas {
  position: relative;
  width: 100%;
  max-width: 32rem;
  aspect-ratio: 360 / 540;
  border: 2px solid var(--pn-ink);
  background: var(--color-white);
  margin-inline: auto;
}

.kerala-svg {
  display: block;
  width: 100%;
  height: 100%;
}

.map-pin {
  position: absolute;
  transform: translate(-50%, -50%);
  min-width: 44px;
  min-height: 44px;
  padding: 2px 6px;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.pin-dot {
  min-width: 24px;
  height: 24px;
  padding: 0 5px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-readout);
  font-weight: 700;
  font-size: 0.75rem;
  background: var(--pn-enamel);
  color: var(--pn-ink);
  border: 2px solid var(--pn-ink);
}

.map-pin.has-builds .pin-dot {
  background: var(--field-blue);
  color: var(--field-yellow);
  border-color: var(--pn-ink);
}

.map-pin.is-cluster .pin-dot {
  background: var(--color-red-cta);
  color: var(--color-white);
}

.map-pin.is-selected .pin-dot {
  outline: 3px solid var(--focus-ring);
  outline-offset: 2px;
}

.pin-name {
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1;
  color: var(--pn-ink);
  background: rgba(246, 246, 243, 0.9);
  padding: 1px 3px;
  white-space: nowrap;
}

.map-attribution {
  font-size: 0.8125rem;
  color: var(--pn-label);
  text-align: center;
}
</style>
