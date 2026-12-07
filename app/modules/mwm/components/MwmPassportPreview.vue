<template>
  <section class="field field-blue preview" aria-labelledby="mwm-passport-preview">
    <div class="wrap">
      <div class="hbox"><h2 id="mwm-passport-preview" class="display-2">Maker passport</h2></div>
      <p class="copy">Collect a stamp for each week you complete. Your passport keeps your accepted builds and rewards together.</p>
      <NuxtLink to="/makewithmakey/passport" class="key key-red">Open your passport</NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.preview { padding-block: clamp(2rem, 4vw, 3.5rem); }
.wrap { display: grid; justify-items: start; gap: 0.75rem; }
.hbox { width: 100%; }
</style>
