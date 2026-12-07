<template>
  <section class="field field-paper preview" aria-labelledby="mwm-map-preview">
    <div class="wrap">
      <div class="hbox"><h2 id="mwm-map-preview" class="display-2">Maker map</h2></div>
      <p class="copy">See where makers are taking part and where published builds are coming from across Kerala and beyond.</p>
      <NuxtLink to="/makewithmakey/map" class="key key-red">Explore the map</NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.preview { padding-block: clamp(2rem, 4vw, 3.5rem); }
.wrap { display: grid; justify-items: start; gap: 0.75rem; }
.hbox { width: 100%; }
</style>
