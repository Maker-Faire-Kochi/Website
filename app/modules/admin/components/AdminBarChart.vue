<script setup lang="ts">
import type { CountRow } from '../composables/useInterestAnalytics'
import AdminMotion from './AdminMotion.vue'
import AdminLoadingOverlay from './AdminLoadingOverlay.vue'

withDefaults(defineProps<{
  fig: string
  title: string
  rows: CountRow[]
  empty?: string
  /** Bar fill colour. */
  tone?: 'cyan' | 'blue' | 'ink'
  limit?: number
  scroll?: boolean
  loading?: boolean
}>(), { tone: 'cyan', limit: 12 })
</script>

<template>
  <AdminMotion class="a-panel admin-bar-panel" :motion-key="`chart-${fig}`" :active="!loading && rows.length > 0" :aria-busy="loading">
    <header class="a-head">
      <span class="a-fig">Fig. {{ fig }}</span>
      <h3 class="a-title">{{ title }}</h3>
    </header>
    <div class="admin-load-stack bars-body" :class="{ 'bars-body-scroll': scroll }">
      <div class="bars-content" :inert="loading" :tabindex="!loading && rows.length ? 0 : undefined" :aria-label="title" role="region">
        <p v-if="!rows.length" class="a-empty">{{ empty || 'No answers yet' }}</p>
        <ol v-else class="bars">
          <li v-for="(row, i) in rows.slice(0, limit)" :key="row.value" class="bar-row">
            <span class="bar-i">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="bar-label">{{ row.label }}</span>
            <span class="bar-count">{{ row.count }}<span class="pct"> · {{ row.pct }}%</span></span>
            <span class="track" aria-hidden="true">
              <span
                class="fill"
                :class="`fill-${tone}`"
                :style="{ width: `${Math.max(row.pct, row.count ? 1.5 : 0)}%`, '--bar-i': i }"
              />
            </span>
          </li>
        </ol>
      </div>
      <AdminLoadingOverlay :loading="!!loading">
        <div class="bars-placeholder">
          <LoadingSkeleton v-for="row in (scroll ? 8 : 5)" :key="row" :lines="2" />
        </div>
      </AdminLoadingOverlay>
    </div>
  </AdminMotion>
</template>

<style scoped>
.bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.7rem; }
.bars-body { block-size: 13rem; }
.bars-body-scroll { block-size: 21rem; }
.bars-content, .bars-placeholder { block-size: 100%; overflow: auto; padding-inline-end: 0.5rem; }
.bars-placeholder { display: grid; align-content: start; gap: 0.875rem; overflow: hidden; }
.bar-row {
  display: grid;
  grid-template-columns: 1.6rem minmax(0, 1fr) auto;
  column-gap: 0.5rem;
  row-gap: 0.3rem;
  font-family: var(--font-readout);
  font-size: 0.78rem;
}
.bar-i { color: var(--pn-label); }
.bar-label { line-height: 1.35; overflow-wrap: anywhere; }
.bar-count { font-weight: 500; font-variant-numeric: tabular-nums; }
.pct { font-weight: 400; color: var(--pn-label); }
.track { grid-column: 2 / -1; height: 6px; background: rgba(34, 34, 34, 0.06); }
.fill { display: block; height: 100%; transform-origin: left bottom; }
.fill-cyan { background: var(--color-cyan); }
.fill-blue { background: var(--field-blue); }
.fill-ink { background: var(--pn-ink); }
</style>

<style>
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .admin-bar-panel[data-admin-intro] .fill {
    animation: admin-bar-grow 450ms var(--ease-out, ease-out) min(180ms, calc(25ms * var(--bar-i))) backwards;
  }
}
@keyframes admin-bar-grow { from { transform: scaleX(0) scaleY(0.65); } }
</style>
