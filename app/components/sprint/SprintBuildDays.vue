<script setup lang="ts">
import {
  BUILD_DAY_FACILITIES,
  BUILD_DAY_LOCATIONS,
  BUILD_DAY_VENUE_STATUS,
  BUILD_DAYS,
} from '~~/shared/sprint/constants'
</script>

<template>
  <section id="build-days" class="field field-blue" aria-labelledby="build-days-title">
    <div class="wrap build-grid">
      <div>
        <p class="label bd-eyebrow">06 · Build Days</p>
        <h2 id="build-days-title" class="display-2">Four Saturdays in person.</h2>
        <p class="copy bd-copy">
          The sprint is online from anywhere. If you want to build offline with others, join our four optional Saturday build days at TinkerSpace, Kochi &amp; Calicut.
        </p>

        <div class="bd-actions">
          <NuxtLink to="/makewithmakey/host" class="key">Host a local build space</NuxtLink>
        </div>
      </div>

      <div class="bd-details">
        <div class="bd-block">
          <h3 class="label bd-sublabel">Saturdays</h3>
          <ul class="bd-dates">
            <li v-for="d in BUILD_DAYS" :key="d.iso">
              <time :datetime="d.iso">{{ d.label }}</time>
            </li>
          </ul>
        </div>

        <div class="bd-block">
          <h3 class="label bd-sublabel">Locations &amp; venue</h3>
          <ul class="bd-locs">
            <li v-for="loc in BUILD_DAY_LOCATIONS" :key="loc.city">
              <strong>{{ loc.city }}</strong> — {{ loc.note }}
            </li>
          </ul>
          <p class="bd-venue">Venue: <strong>{{ BUILD_DAY_VENUE_STATUS }}</strong></p>
        </div>

        <div class="bd-block">
          <h3 class="label bd-sublabel">Expected facilities</h3>
          <ul class="bd-facilities">
            <li v-for="f in BUILD_DAY_FACILITIES" :key="f">{{ f }}</li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.build-grid {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 2.5rem clamp(2rem, 5vw, 5rem);
  align-items: start;
}

.bd-eyebrow {
  color: var(--on-blue-label);
}

#build-days-title {
  margin-top: 0.75rem;
}

.bd-copy {
  margin-top: 1.1rem;
  color: var(--on-blue);
}

.bd-actions {
  margin-top: 1.75rem;
}

.bd-details {
  display: grid;
  gap: 1.5rem;
  border-top: 2px solid var(--field-yellow);
  padding-top: 1.5rem;
}

.bd-block {
  padding-bottom: 1.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.22);
}

.bd-block:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.bd-sublabel {
  color: var(--field-yellow);
}

.bd-dates,
.bd-locs,
.bd-facilities {
  margin: 0.65rem 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.35rem;
  font-size: 1.05rem;
  color: var(--on-blue);
}

.bd-dates {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.bd-venue {
  margin-top: 0.75rem;
  font-size: 0.95rem;
  color: var(--on-blue-label);
}

@media (max-width: 900px) {
  .build-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .bd-dates {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
