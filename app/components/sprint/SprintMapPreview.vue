<script setup lang="ts">
const { data } = await useFetch<{ totalAccepted: number, districts: { district: string, count: number }[] }>('/api/sprint/map', {
  default: () => ({ totalAccepted: 0, districts: [] }),
})

const totalAccepted = computed(() => data.value?.totalAccepted ?? 0)
const activeDistricts = computed(() => data.value?.districts ?? [])
</script>

<template>
  <section id="map" class="field field-paper" aria-labelledby="map-title">
    <div class="wrap map-grid">
      <div class="map-copy">
        <p class="label map-eyebrow">05 · Maker Map</p>
        <h2 id="map-title" class="display-2">Accepted builds across Kerala &amp; beyond.</h2>
        <p class="copy map-desc">
          Only accepted builds with explicit public-listing consent appear on the Maker Map, shown at city and district level only.
        </p>

        <div class="map-count-box">
          <span class="map-count-num">{{ totalAccepted }}</span>
          <span class="label map-count-label">Accepted &amp; publicly listed builds</span>
        </div>

        <p v-if="totalAccepted === 0" class="map-empty">
          No builds have been accepted yet.
        </p>
        <ul v-else class="map-district-list">
          <li v-for="d in activeDistricts.slice(0, 6)" :key="d.district" class="map-district-chip">
            {{ d.district }} · {{ d.count }}
          </li>
        </ul>

        <div class="map-actions">
          <NuxtLink to="/makewithmakey/map" class="key key-red">Explore Maker Map</NuxtLink>
        </div>
      </div>

      <div class="map-preview-frame">
        <div class="map-preview-card">
          <p class="label map-preview-label">Kerala District Pins</p>
          <p class="map-preview-note">
            Interactive SVG district map with keyboard navigation, week filters, and accessible list view.
          </p>
          <NuxtLink to="/makewithmakey/map" class="key">Open full map &amp; directory</NuxtLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.map-grid {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 2.5rem clamp(2rem, 5vw, 5rem);
  align-items: center;
}

.map-eyebrow {
  color: var(--color-cyan-text);
}

#map-title {
  margin-top: 0.75rem;
}

.map-desc {
  margin-top: 1.1rem;
}

.map-count-box {
  margin-top: 1.75rem;
  padding: 1.25rem 0;
  border-top: 2px solid var(--pn-ink);
  border-bottom: 2px solid var(--pn-ink);
  display: flex;
  align-items: baseline;
  gap: 1.25rem;
}

.map-count-num {
  font-family: var(--font-panel);
  font-size: clamp(2.5rem, 4vw, 3.5rem);
  line-height: 1;
  color: var(--field-blue);
}

.map-count-label {
  color: var(--pn-label);
}

.map-empty {
  margin-top: 1.1rem;
  font-weight: 600;
  color: var(--pn-label);
}

.map-district-list {
  margin: 1.25rem 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.map-district-chip {
  padding: 0.35rem 0.75rem;
  border: 1.5px solid var(--pn-ink);
  font-size: 0.875rem;
  font-weight: 600;
}

.map-actions {
  margin-top: 1.75rem;
}

.map-preview-card {
  padding: 2rem;
  border: 2px solid var(--pn-ink);
  background: var(--bg-grouped);
  display: grid;
  gap: 1rem;
}

.map-preview-label {
  color: var(--field-blue);
}

.map-preview-note {
  font-size: 0.98rem;
  line-height: 1.55;
  color: var(--pn-label);
}

@media (max-width: 900px) {
  .map-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
