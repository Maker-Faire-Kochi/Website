<script setup lang="ts">
import type { CountRow } from '../composables/useInterestAnalytics'
import AdminMotion from './AdminMotion.vue'
import AdminLoadingOverlay from './AdminLoadingOverlay.vue'

defineProps<{ fig: string, title: string, rows: CountRow[], loading?: boolean }>()

const COLORS: Record<string, string> = { new: 'var(--field-yellow)', reviewed: '#8C8C8C', contacted: 'var(--field-blue)', archived: 'var(--pn-ink)' }
</script>

<template>
  <AdminMotion class="a-panel admin-pipeline-panel" :motion-key="`chart-${fig}`" :active="!loading && rows.some(row => row.count > 0)" :aria-busy="loading">
    <header class="a-head">
      <span class="a-fig">Fig. {{ fig }}</span>
      <h3 class="a-title">{{ title }}</h3>
    </header>
    <div class="admin-load-stack">
      <div :inert="loading">
        <div class="pipe" role="img" :aria-label="rows.map(r => `${r.label} ${r.count}`).join(', ')">
          <span
            v-for="(r, i) in rows"
            :key="r.value"
            class="pipe-seg"
            :style="{ flexGrow: r.count || 0.0001, background: COLORS[r.value], '--stage-i': i }"
            :title="`${r.label}: ${r.count}`"
          />
        </div>
        <ol class="pipe-steps">
          <li v-for="r in rows" :key="r.value">
            <span class="pipe-label"><i :style="{ background: COLORS[r.value] }" />{{ r.label }}</span>
            <div class="pipe-tally">
              <strong class="pipe-n">{{ r.count }}</strong>
              <span class="pipe-pct">{{ r.pct }}%</span>
            </div>
          </li>
        </ol>
      </div>
      <AdminLoadingOverlay :loading="!!loading" />
    </div>
  </AdminMotion>
</template>

<style scoped>
.pipe { display: flex; gap: 0.125rem; height: 1.125rem; margin-bottom: 1rem; border: 1px solid var(--admin-rule); }
.pipe-seg { flex-basis: 0; min-width: 0; transform-origin: left; }
.pipe-steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr)); gap: 0.75rem; }
.pipe-steps li {
  display: grid;
  gap: 0.375rem;
  container-type: inline-size;
  padding-top: 0.5rem;
  border-top: 1px solid var(--pn-ink);
  font-family: var(--font-readout);
  font-size: 0.72rem;
}
.pipe-steps i { flex: none; width: 0.625rem; height: 0.625rem; border: 1px solid var(--pn-ink); }
.pipe-label { display: flex; align-items: center; gap: 0.375rem; font-weight: 650; }
.pipe-tally { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0.375rem; }
.pipe-n { font: 400 min(1.9rem, 21cqi) / var(--lh-display) var(--font-panel); }
.pipe-pct { color: var(--pn-label); }
</style>

<style>
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .admin-pipeline-panel[data-admin-intro] .pipe-seg {
    animation: admin-pipeline-fill 380ms var(--ease-out, ease-out) min(240ms, calc(75ms * var(--stage-i))) backwards;
  }
}
@keyframes admin-pipeline-fill { from { transform: scaleX(0); } }
</style>
