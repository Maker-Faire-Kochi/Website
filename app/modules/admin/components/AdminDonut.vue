<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CountRow } from '../composables/useInterestAnalytics'
import AdminMotion from './AdminMotion.vue'
import AdminLoadingOverlay from './AdminLoadingOverlay.vue'

const props = defineProps<{ fig: string, title: string, rows: CountRow[], loading?: boolean }>()

const PALETTE = ['var(--pn-ink)', 'var(--field-blue)', 'var(--color-cyan)', '#8C8C8C', 'var(--field-yellow)', 'var(--pn-label)', '#A8A0FC']
const R = 52
const C = 2 * Math.PI * R

const total = computed(() => props.rows.reduce((a, r) => a + r.count, 0))
const segs = computed(() => {
  let acc = 0
  return props.rows.map((r, i) => {
    const len = total.value ? (r.count / total.value) * C : 0
    const seg = { ...r, color: PALETTE[i % PALETTE.length], dash: `${Math.max(0, len - 2)} ${C}`, offset: -acc }
    acc += len
    return seg
  })
})
const hover = ref<string | null>(null)
const centre = computed(() => {
  const h = props.rows.find(r => r.value === hover.value)
  return h ? { n: h.count, l: `${h.pct}%` } : { n: total.value, l: 'Total' }
})
</script>

<template>
  <AdminMotion class="a-panel admin-donut-panel" :motion-key="`chart-${fig}`" :active="!loading && total > 0" :aria-busy="loading">
    <header class="a-head">
      <span class="a-fig">Fig. {{ fig }}</span>
      <h3 class="a-title">{{ title }}</h3>
    </header>
    <div class="admin-load-stack donut-body">
      <div :inert="loading">
        <p v-if="!rows.length" class="a-empty">No answers yet</p>
        <div v-else class="donut">
          <svg viewBox="-70 -70 140 140" class="donut-svg" role="img" :aria-label="title">
            <circle :r="R" class="donut-track" />
            <circle
              v-for="s in segs"
              :key="s.value"
              :r="R"
              class="donut-seg"
              :class="{ dim: hover && hover !== s.value }"
              :stroke="s.color"
              :stroke-dasharray="s.dash"
              :stroke-dashoffset="s.offset"
              :style="{ '--segment-gap': C }"
              transform="rotate(-90)"
              @pointerenter="hover = s.value"
              @pointerleave="hover = null"
            />
            <text y="2" text-anchor="middle" class="donut-n">{{ centre.n }}</text>
            <text y="18" text-anchor="middle" class="donut-l">{{ centre.l }}</text>
          </svg>
          <ul class="donut-legend" tabindex="0" :aria-label="title">
            <li
              v-for="s in segs"
              :key="s.value"
              :class="{ dim: hover && hover !== s.value }"
              @pointerenter="hover = s.value"
              @pointerleave="hover = null"
            >
              <i :style="{ background: s.color }" />
              <span class="lg-label">{{ s.label }}</span>
              <span class="lg-n">{{ s.count }}</span>
            </li>
          </ul>
        </div>
      </div>
      <AdminLoadingOverlay :loading="!!loading">
        <div class="donut">
          <LoadingSkeleton shape="circle" class="donut-placeholder-circle" :width="9" />
          <LoadingSkeleton class="donut-legend" :lines="4" />
        </div>
      </AdminLoadingOverlay>
    </div>
  </AdminMotion>
</template>

<style scoped>
.donut { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.25rem; align-items: center; }
.donut-body { block-size: 9rem; }
.donut-body .admin-loading-overlay { align-content: start; }
.donut-placeholder-circle { flex: 0 0 9rem; }
@container (max-width: 22.25rem) {
  .donut-body { block-size: 15rem; }
  .donut-body .donut-legend { max-block-size: 4.75rem; }
}
.donut-svg { flex: 0 0 9rem; width: 9rem; height: auto; overflow: visible; }
.donut-legend { flex: 1 1 12rem; min-width: 0; }
.donut-track { fill: none; stroke: rgba(34, 34, 34, 0.06); stroke-width: 16; }
.donut-seg { fill: none; stroke-width: 16; cursor: default; }
.donut-seg.dim { opacity: 0.25; }
.donut-n { font-family: var(--font-panel); font-weight: 400; font-size: 26px; fill: var(--pn-ink); }
.donut-l { font-family: var(--font-readout); font-size: 9px; letter-spacing: 0.08em; text-transform: uppercase; fill: var(--pn-label); }
.donut-legend { max-block-size: 9rem; overflow: auto; list-style: none; margin: 0; padding: 0; display: grid; gap: 0.35rem; }
.donut-legend li {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto;
  gap: 0.6rem;
  align-items: center;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid rgba(34, 34, 34, 0.1);
  font-family: var(--font-readout);
  font-size: 0.78rem;
}
.donut-legend li.dim { opacity: 0.35; }
.donut-legend i { width: 10px; height: 10px; }
.lg-label { line-height: 1.35; overflow-wrap: anywhere; }
.lg-n { font-variant-numeric: tabular-nums; font-weight: 500; }
</style>

<style>
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .admin-donut-panel[data-admin-intro] .donut-seg {
    animation: admin-donut-sweep 560ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .admin-donut-panel :is(.donut-seg, .donut-legend li) {
    transition: opacity 160ms var(--ease-out, ease-out);
  }
}
@keyframes admin-donut-sweep { from { stroke-dasharray: 0 var(--segment-gap); } }
</style>
